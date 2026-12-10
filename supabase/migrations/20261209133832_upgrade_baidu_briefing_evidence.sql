grant update on public.knowledge_cards to service_role;
grant select (topic_id), delete on public.evidence_sources to service_role;

create or replace function public.save_knowledge_card(
  p_topic_id text, p_card jsonb, p_evidence jsonb
)
returns jsonb
language plpgsql
security invoker
set search_path = ''
as $function$
declare
  saved_card jsonb;
  saved_at timestamptz;
begin
  insert into public.knowledge_cards as stored (topic_id, card)
  values (p_topic_id, p_card)
  on conflict (topic_id) do update
    set card = excluded.card, created_at = now()
    where p_topic_id ~ '^baidu-[a-f0-9]{20}$'
      and jsonb_typeof(excluded.card->'researchVersion') = 'number'
      and coalesce(stored.card->'researchVersion', '0'::jsonb) < excluded.card->'researchVersion'
  returning stored.card, stored.created_at into saved_card, saved_at;

  if found then
    delete from public.evidence_sources where topic_id = p_topic_id;

    insert into public.evidence_sources (topic_id, source_id, title, url, snippet, body)
    select p_topic_id, evidence.id, evidence.title, evidence.url, evidence.snippet, evidence.body
    from jsonb_to_recordset(p_evidence) as evidence(id integer, title text, url text, snippet text, body text);

    if not found then
      raise exception 'A card must have evidence sources';
    end if;
  else
    select stored.card, stored.created_at into strict saved_card, saved_at
    from public.knowledge_cards as stored
    where stored.topic_id = p_topic_id;
  end if;

  return jsonb_build_object('card', saved_card, 'created_at', saved_at);
end;
$function$;

revoke execute on function public.save_knowledge_card(text, jsonb, jsonb)
  from public, anon, authenticated;
grant execute on function public.save_knowledge_card(text, jsonb, jsonb) to service_role;
