create table public.baidu_reading_editions (
  captured_at timestamptz primary key,
  trends jsonb not null check (jsonb_array_length(trends) = 10),
  lease_until timestamptz,
  published_at timestamptz
);

alter table public.baidu_reading_editions enable row level security;
revoke all on public.baidu_reading_editions from public, anon, authenticated;
grant select, insert, update, delete on public.baidu_reading_editions to service_role;

create function public.claim_baidu_reading_edition(p_captured_at timestamptz)
returns jsonb
language plpgsql
security invoker
set search_path = ''
as $function$
declare
  lease timestamptz := clock_timestamp() + interval '13 minutes';
  edition public.baidu_reading_editions%rowtype;
begin
  perform pg_catalog.pg_advisory_xact_lock(3, 2);
  if exists (select from public.baidu_reading_editions where published_at is not null and captured_at >= p_captured_at)
    or exists (select from public.baidu_reading_editions where lease_until > clock_timestamp())
  then
    return null;
  end if;

  insert into public.baidu_reading_editions (captured_at, trends)
    select captured_at, trends from public.baidu_board_snapshot
    where id and captured_at = p_captured_at
    on conflict (captured_at) do nothing;

  update public.baidu_reading_editions set lease_until = lease
    where captured_at = p_captured_at and published_at is null
    returning * into edition;
  if not found then return null; end if;

  delete from public.baidu_reading_editions
    where published_at is null and captured_at < p_captured_at - interval '1 day';

  return jsonb_build_object('lease', lease, 'topics', (
    select coalesce(jsonb_agg(entry.item->>'topicId' order by entry.position), '[]'::jsonb)
    from jsonb_array_elements(edition.trends) with ordinality as entry(item, position)
    where not exists (
      select from public.knowledge_cards as card where card.topic_id = entry.item->>'topicId'
    )
  ));
end;
$function$;

create function public.finish_baidu_reading_edition(p_captured_at timestamptz, p_lease timestamptz)
returns boolean
language plpgsql
security invoker
set search_path = ''
as $function$
declare
  published timestamptz;
begin
  perform pg_catalog.pg_advisory_xact_lock(3, 2);
  update public.baidu_reading_editions as edition
  set lease_until = null, published_at = case
    when not exists (
      select from jsonb_array_elements(edition.trends) as entry(item)
      where not exists (
        select from public.knowledge_cards as card where card.topic_id = entry.item->>'topicId'
      )
    ) then now()
    else null
  end
  where edition.captured_at = p_captured_at and edition.lease_until = p_lease
    and edition.lease_until > clock_timestamp()
  returning edition.published_at into published;

  if published is not null then
    delete from public.baidu_reading_editions
      where published_at is not null and captured_at < p_captured_at;
  end if;
  return published is not null;
end;
$function$;

create function public.read_published_baidu_edition()
returns jsonb
language sql
stable
security invoker
set search_path = ''
as $function$
  select jsonb_build_object('captured_at', edition.captured_at, 'trends', edition.trends)
  from public.baidu_reading_editions as edition
  where edition.published_at is not null
  order by edition.captured_at desc
  limit 1;
$function$;

revoke execute on function public.claim_baidu_reading_edition(timestamptz), public.finish_baidu_reading_edition(timestamptz, timestamptz), public.read_published_baidu_edition() from public, anon, authenticated;
grant execute on function public.claim_baidu_reading_edition(timestamptz), public.finish_baidu_reading_edition(timestamptz, timestamptz), public.read_published_baidu_edition() to service_role;
