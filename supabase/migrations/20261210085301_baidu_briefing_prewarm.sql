create table public.baidu_briefing_prewarm (
  run_day date not null,
  topic_id text not null references public.hot_topics(id),
  snapshot_at timestamptz not null,
  started_at timestamptz not null default now(),
  finished_at timestamptz,
  primary key (run_day, topic_id)
);

alter table public.baidu_briefing_prewarm enable row level security;
revoke all on public.baidu_briefing_prewarm from public, anon, authenticated;
grant select, insert, update on public.baidu_briefing_prewarm to service_role;

create function public.reserve_baidu_prewarm(p_snapshot_at timestamptz)
returns text[]
language plpgsql
security invoker
set search_path = ''
as $function$
declare
  today date := (now() at time zone 'Asia/Shanghai')::date;
  remaining integer;
  selected text[];
begin
  perform pg_catalog.pg_advisory_xact_lock(3, 1);
  select 6 - count(*) into remaining from public.baidu_briefing_prewarm where run_day = today;
  if remaining <= 0 or exists (
    select from public.baidu_briefing_prewarm where run_day = today and snapshot_at = p_snapshot_at
  ) then
    return array[]::text[];
  end if;

  with reserved as (
    insert into public.baidu_briefing_prewarm (run_day, topic_id, snapshot_at)
    select today, entry.item->>'topicId', snapshot.captured_at
      from public.baidu_board_snapshot as snapshot
      cross join lateral jsonb_array_elements(snapshot.trends) with ordinality as entry(item, position)
      where snapshot.id and snapshot.captured_at = p_snapshot_at
        and snapshot.captured_at >= now() - interval '7 minutes'
        and not exists (select from public.knowledge_cards as card where card.topic_id = entry.item->>'topicId')
        and not exists (select from public.baidu_briefing_prewarm as job
          where job.run_day = today and job.topic_id = entry.item->>'topicId')
      order by entry.position
      limit least(2, remaining)
    returning topic_id
  )
  select coalesce(array_agg(topic_id), array[]::text[]) into selected from reserved;
  return selected;
end;
$function$;

create function public.read_baidu_board_with_briefings()
returns jsonb
language sql
stable
security invoker
set search_path = ''
as $function$
  select jsonb_build_object('captured_at', snapshot.captured_at, 'trends', (
    select jsonb_agg(entry.item || case
      when exists (select from public.knowledge_cards as card where card.topic_id = entry.item->>'topicId')
        then '{"briefingStatus":"ready"}'::jsonb
      when exists (select from public.baidu_briefing_prewarm as job
        where job.run_day = (now() at time zone 'Asia/Shanghai')::date
          and job.topic_id = entry.item->>'topicId' and job.finished_at is null
          and job.started_at > now() - interval '4 minutes')
        then '{"briefingStatus":"preparing"}'::jsonb
      else '{}'::jsonb end order by entry.position)
    from jsonb_array_elements(snapshot.trends) with ordinality as entry(item, position)
  ))
  from public.baidu_board_snapshot as snapshot where snapshot.id;
$function$;

revoke execute on function public.reserve_baidu_prewarm(timestamptz), public.read_baidu_board_with_briefings() from public, anon, authenticated;
grant execute on function public.reserve_baidu_prewarm(timestamptz), public.read_baidu_board_with_briefings() to service_role;
