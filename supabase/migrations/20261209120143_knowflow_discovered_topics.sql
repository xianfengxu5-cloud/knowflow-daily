alter table public.hot_topics
  alter column video_url drop not null,
  add column candidate jsonb check (candidate is null or jsonb_typeof(candidate) = 'object');

grant select on public.hot_topics to anon, authenticated;
grant select, insert on public.hot_topics to service_role;
create policy "Read selected topics" on public.hot_topics
  for select to anon, authenticated using (true);
