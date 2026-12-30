-- Only the model gateway may record usage. Never store prompt or response text.
create table public.reepd_usage (
  id uuid primary key,
  user_id uuid not null references auth.users(id) on delete cascade,
  created_at timestamptz not null default now(),
  feature text not null check (feature in ('chat','code')),
  model text not null,
  input_tokens integer not null check (input_tokens >= 0),
  output_tokens integer not null check (output_tokens >= 0),
  check (input_tokens + output_tokens > 0)
);
create index reepd_usage_account_date on public.reepd_usage(user_id,created_at desc);
alter table public.reepd_usage enable row level security;
revoke all on public.reepd_usage from public, anon, authenticated;
grant select on public.reepd_usage to authenticated;
grant insert, select on public.reepd_usage to service_role;
create policy own_usage on public.reepd_usage for select to authenticated
  using ((select auth.uid()) = user_id);

create function public.reepd_totals()
returns table(input bigint, output bigint, requests bigint, chat bigint, code bigint)
language sql stable security invoker set search_path = '' as $$
  select coalesce(sum(input_tokens),0), coalesce(sum(output_tokens),0), count(*),
    coalesce(sum(input_tokens+output_tokens) filter(where feature='chat'),0),
    coalesce(sum(input_tokens+output_tokens) filter(where feature='code'),0)
  from public.reepd_usage where user_id = (select auth.uid())
$$;
revoke execute on function public.reepd_totals() from public, anon;
grant execute on function public.reepd_totals() to authenticated;
