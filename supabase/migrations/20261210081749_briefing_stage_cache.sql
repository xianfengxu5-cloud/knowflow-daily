create table public.briefing_stage_cache (
  scope text primary key,
  owner uuid not null,
  expires_at timestamptz not null,
  result jsonb
);

create table public.briefing_ip_usage (
  ip_key text primary key,
  starts timestamptz[] not null,
  expires_at timestamptz not null
);

create index briefing_stage_expiry on public.briefing_stage_cache (expires_at);
create index briefing_ip_expiry on public.briefing_ip_usage (expires_at);

alter table public.briefing_stage_cache enable row level security;
alter table public.briefing_ip_usage enable row level security;
revoke all on public.briefing_stage_cache, public.briefing_ip_usage from public, anon, authenticated;
grant select, insert, update, delete on public.briefing_stage_cache, public.briefing_ip_usage to service_role;

create function public.claim_briefing_stage(p_scope text, p_owner uuid, p_ip_key text)
returns jsonb
language plpgsql
security invoker
set search_path = ''
as $function$
declare
  current_work public.briefing_stage_cache%rowtype;
  recent timestamptz[];
  checked_at timestamptz;
begin
  perform pg_catalog.pg_advisory_xact_lock(1, pg_catalog.hashtext(p_scope));
  checked_at := clock_timestamp();

  select * into current_work from public.briefing_stage_cache
    where scope = p_scope for update;
  if found and current_work.expires_at > checked_at then
    if current_work.result is null then
      return jsonb_build_object('state', 'pending');
    end if;
    return jsonb_build_object('state', 'cached', 'result', current_work.result);
  end if;

  if p_ip_key is not null then
    perform pg_catalog.pg_advisory_xact_lock(2, pg_catalog.hashtext(p_ip_key));
    checked_at := clock_timestamp();
    select array(
      select started_at from unnest(usage.starts) as started_at
      where started_at > checked_at - interval '60 seconds'
    ) into recent from public.briefing_ip_usage as usage
      where usage.ip_key = p_ip_key for update;
    if cardinality(recent) >= 5 then
      return jsonb_build_object('state', 'limited');
    end if;
    insert into public.briefing_ip_usage (ip_key, starts, expires_at)
      values (p_ip_key, array_append(coalesce(recent, array[]::timestamptz[]), checked_at),
        checked_at + interval '60 seconds')
      on conflict (ip_key) do update set starts = excluded.starts, expires_at = excluded.expires_at;

    delete from public.briefing_ip_usage where ip_key in (
      select ip_key from public.briefing_ip_usage where expires_at <= checked_at
      order by expires_at limit 32 for update skip locked
    );
    delete from public.briefing_stage_cache where scope in (
      select scope from public.briefing_stage_cache where expires_at <= checked_at
      order by expires_at limit 32 for update skip locked
    );
  end if;

  insert into public.briefing_stage_cache (scope, owner, expires_at, result)
    values (p_scope, p_owner, checked_at + interval '90 seconds', null)
    on conflict (scope) do update set owner = excluded.owner, expires_at = excluded.expires_at, result = null;
  return jsonb_build_object('state', 'claimed');
end;
$function$;

revoke execute on function public.claim_briefing_stage(text, uuid, text) from public, anon, authenticated;
grant execute on function public.claim_briefing_stage(text, uuid, text) to service_role;
