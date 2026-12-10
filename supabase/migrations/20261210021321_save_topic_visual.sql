create function public.save_topic_visual(
  p_topic_id text, p_created_at timestamptz, p_visual jsonb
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
  update public.knowledge_cards as stored
  set card = jsonb_set(stored.card, '{visual}', coalesce(p_visual, 'null'::jsonb))
  where stored.topic_id = p_topic_id
    and stored.created_at = p_created_at
    and not (stored.card ? 'visual')
  returning stored.card, stored.created_at into saved_card, saved_at;

  if not found then
    select stored.card, stored.created_at into strict saved_card, saved_at
    from public.knowledge_cards as stored
    where stored.topic_id = p_topic_id;
  end if;

  return jsonb_build_object('card', saved_card, 'created_at', saved_at);
end;
$function$;

revoke execute on function public.save_topic_visual(text, timestamptz, jsonb)
  from public, anon, authenticated;
grant execute on function public.save_topic_visual(text, timestamptz, jsonb)
  to service_role;

create or replace function public.save_topic_follow_up(
  p_topic_id text,
  p_created_at timestamptz,
  p_previous_check text,
  p_card jsonb,
  p_evidence jsonb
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
  update public.knowledge_cards as stored
  set card = stored.card || (p_card - 'visual')
  where stored.topic_id = p_topic_id
    and stored.topic_id ~ '^baidu-[a-f0-9]{20}$'
    and stored.created_at = p_created_at
    and (stored.card->>'followUpCheckedAt') is not distinct from p_previous_check
  returning stored.card, stored.created_at into saved_card, saved_at;

  if found then
    insert into public.evidence_sources (topic_id, source_id, title, url, snippet, body)
    select p_topic_id, evidence.id, evidence.title, evidence.url, '', evidence.body
    from jsonb_to_recordset(p_evidence) as evidence(id integer, title text, url text, body text);
  else
    select stored.card, stored.created_at into strict saved_card, saved_at
    from public.knowledge_cards as stored
    where stored.topic_id = p_topic_id;
  end if;

  return jsonb_build_object('card', saved_card, 'created_at', saved_at);
end;
$function$;

revoke execute on function public.save_topic_follow_up(text, timestamptz, text, jsonb, jsonb)
  from public, anon, authenticated;
grant execute on function public.save_topic_follow_up(text, timestamptz, text, jsonb, jsonb)
  to service_role;
