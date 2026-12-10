create table public.baidu_board_snapshot (
  id boolean primary key default true check (id),
  captured_at timestamptz not null,
  trends jsonb not null check (jsonb_typeof(trends) = 'array' and jsonb_array_length(trends) = 10)
);

alter table public.baidu_board_snapshot enable row level security;
revoke all on public.baidu_board_snapshot from public, anon, authenticated;
grant select, insert, update on public.baidu_board_snapshot to service_role;

create function public.save_baidu_board_snapshot(p_captured_at timestamptz, p_trends jsonb)
returns void
language plpgsql
security invoker
set search_path = ''
as $function$
begin
  insert into public.hot_topics (id, title, curated_at)
    select trend."topicId", trend.title, (p_captured_at at time zone 'Asia/Shanghai')::date
    from jsonb_to_recordset(p_trends) as trend("topicId" text, title text)
    on conflict (id) do nothing;

  insert into public.baidu_board_snapshot as snapshot (id, captured_at, trends)
    values (true, p_captured_at, p_trends)
    on conflict (id) do update set captured_at = excluded.captured_at, trends = excluded.trends
    where snapshot.captured_at < excluded.captured_at;
end;
$function$;

revoke execute on function public.save_baidu_board_snapshot(timestamptz, jsonb) from public, anon, authenticated;
grant execute on function public.save_baidu_board_snapshot(timestamptz, jsonb) to service_role;
