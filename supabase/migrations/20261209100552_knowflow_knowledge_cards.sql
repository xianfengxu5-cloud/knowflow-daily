create table public.hot_topics (
  id text primary key,
  title text not null,
  video_url text not null,
  curated_at date not null
);

create table public.knowledge_cards (
  topic_id text primary key references public.hot_topics (id),
  card jsonb not null check (jsonb_typeof(card) = 'object'),
  created_at timestamptz not null default now()
);

create table public.evidence_sources (
  topic_id text not null references public.knowledge_cards (topic_id),
  source_id integer not null check (source_id > 0),
  title text not null,
  url text not null,
  snippet text not null,
  body text,
  primary key (topic_id, source_id),
  unique (topic_id, url)
);

alter table public.hot_topics enable row level security;
alter table public.knowledge_cards enable row level security;
alter table public.evidence_sources enable row level security;

revoke all on public.hot_topics, public.knowledge_cards, public.evidence_sources
  from public, anon, authenticated;
grant select on public.knowledge_cards to anon, authenticated;
grant select, insert on public.knowledge_cards to service_role;
grant insert on public.evidence_sources to service_role;

create policy "Read published cards" on public.knowledge_cards
  for select to anon, authenticated using (true);

insert into public.hot_topics (id, title, video_url, curated_at)
values ('bayern-slavia', '拜仁主场 3:5 不敌布拉格斯拉维亚',
  'https://v.douyin.com/8Y9X4aXk53I/', date '2026-12-09');

create function public.save_knowledge_card(p_topic_id text, p_card jsonb, p_evidence jsonb)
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
  on conflict (topic_id) do nothing
  returning stored.card, stored.created_at into saved_card, saved_at;

  if found then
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
