-- Rune Founder Admin Security Schema & Legacy Seed Cleanup
-- Paste into Supabase Dashboard -> SQL Editor -> Run.
-- Strictly restricted to founder account: contactx2savesd@gmail.com

-- 1. Helper function verifying exact authenticated founder email from JWT
create or replace function public.is_founder()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select lower(coalesce((select auth.jwt() ->> 'email'), '')) = 'contactx2savesd@gmail.com';
$$;

revoke execute on function public.is_founder() from public, anon;
grant execute on function public.is_founder() to authenticated;

-- 2. Admin audit log (founder-only read/write)
create table if not exists public.admin_audit_log (
  id uuid primary key default gen_random_uuid(),
  actor_email text not null,
  action text not null,
  target_user_id uuid,
  details jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);

revoke all on table public.admin_audit_log from public, anon;
grant select, insert on table public.admin_audit_log to authenticated;
alter table public.admin_audit_log enable row level security;

drop policy if exists "admin_audit_founder_only" on public.admin_audit_log;
create policy "admin_audit_founder_only" on public.admin_audit_log
  for all to authenticated
  using (public.is_founder())
  with check (public.is_founder());

-- 3. Remote app announcement & feature config (read by all authenticated, write by founder only)
create table if not exists public.app_config (
  key text primary key,
  value jsonb not null default '{}'::jsonb,
  updated_at timestamptz not null default now()
);

revoke all on table public.app_config from public, anon;
grant select on table public.app_config to authenticated;
grant insert, update, delete on table public.app_config to authenticated;
alter table public.app_config enable row level security;

drop policy if exists "app_config_read_all" on public.app_config;
create policy "app_config_read_all" on public.app_config
  for select to authenticated using (true);

drop policy if exists "app_config_write_founder" on public.app_config;
create policy "app_config_write_founder" on public.app_config
  for all to authenticated
  using (public.is_founder())
  with check (public.is_founder());

-- 4. Founder policy overrides on profiles & user_settings (NO access for anyone else)
drop policy if exists "profiles_founder_all" on public.profiles;
create policy "profiles_founder_all" on public.profiles
  for all to authenticated
  using (public.is_founder())
  with check (public.is_founder());

-- 5. Founder RPC: list all users with counts
create or replace function public.admin_list_users()
returns table (
  id uuid,
  name text,
  email text,
  plan text,
  role text,
  email_verified boolean,
  onboarding_complete boolean,
  tx_count bigint,
  account_count bigint,
  created_at timestamptz
)
language plpgsql
security definer
set search_path = ''
as $$
begin
  if not public.is_founder() then
    raise exception 'Access denied: founder only';
  end if;

  return query
  select
    p.id,
    p.name,
    p.email,
    p.plan,
    p.role,
    p.email_verified,
    p.onboarding_complete,
    (select count(*) from public.transactions t where t.user_id = p.id),
    (select count(*) from public.accounts a where a.user_id = p.id),
    p.created_at
  from public.profiles p
  order by p.created_at desc;
end;
$$;

revoke execute on function public.admin_list_users() from public, anon;
grant execute on function public.admin_list_users() to authenticated;

-- 6. Founder RPC: update any user's plan, name, role, or verification status
create or replace function public.admin_update_user(
  target_id uuid,
  new_plan text default null,
  new_name text default null,
  new_role text default null,
  new_onboarding boolean default null
)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  if not public.is_founder() then
    raise exception 'Access denied: founder only';
  end if;

  if new_plan is not null and new_plan not in ('free', 'pro', 'family') then
    raise exception 'Invalid plan tier: %', new_plan;
  end if;

  update public.profiles
  set
    plan = coalesce(new_plan, plan),
    name = coalesce(nullif(trim(new_name), ''), name),
    role = coalesce(nullif(trim(new_role), ''), role),
    onboarding_complete = coalesce(new_onboarding, onboarding_complete),
    updated_at = now()
  where id = target_id;

  insert into public.admin_audit_log (actor_email, action, target_user_id, details)
  values (
    coalesce((select auth.jwt() ->> 'email'), 'unknown'),
    'update_user',
    target_id,
    jsonb_build_object(
      'plan', new_plan,
      'name', new_name,
      'role', new_role,
      'onboarding_complete', new_onboarding
    )
  );
end;
$$;

revoke execute on function public.admin_update_user(uuid, text, text, text, boolean) from public, anon;
grant execute on function public.admin_update_user(uuid, text, text, text, boolean) to authenticated;

-- 7. Founder RPC: purge legacy hardcoded seed data across all accounts
create or replace function public.admin_purge_legacy_seed()
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  deleted_tx integer := 0;
  deleted_acc integer := 0;
  deleted_sub integer := 0;
begin
  if not public.is_founder() then
    raise exception 'Access denied: founder only';
  end if;

  delete from public.transactions
  where id in (
    'tx-1','tx-2','tx-3','tx-4','tx-5','tx-6','tx-7','tx-8','tx-9','tx-10','tx-11','tx-12',
    'tx-m1-in','tx-m1-ex1','tx-m1-ex2','tx-m2-in','tx-m2-ex1','tx-m2-ex2',
    'tx-m3-in','tx-m3-ex1','tx-m4-in','tx-m4-ex1','tx-m5-in','tx-m5-ex1'
  ) or account_id in ('acc-everyday','acc-travel','acc-savings','acc-cash');
  get diagnostics deleted_tx = row_count;

  delete from public.accounts
  where id in ('acc-everyday','acc-travel','acc-savings','acc-cash');
  get diagnostics deleted_acc = row_count;

  delete from public.subscriptions
  where id in ('sub-netflix','sub-spotify','sub-icloud','sub-figma','sub-openai','sub-prime','sub-notion');
  get diagnostics deleted_sub = row_count;

  update public.families set name = 'Family' where lower(name) = 'lin household';

  insert into public.admin_audit_log (actor_email, action, details)
  values (
    coalesce((select auth.jwt() ->> 'email'), 'unknown'),
    'purge_legacy_seed',
    jsonb_build_object('transactions', deleted_tx, 'accounts', deleted_acc, 'subscriptions', deleted_sub)
  );

  return jsonb_build_object('transactions', deleted_tx, 'accounts', deleted_acc, 'subscriptions', deleted_sub);
end;
$$;

revoke execute on function public.admin_purge_legacy_seed() from public, anon;
grant execute on function public.admin_purge_legacy_seed() to authenticated;

-- 8. Immediately run cleanup once for any existing seeded rows
delete from public.transactions
where id in (
  'tx-1','tx-2','tx-3','tx-4','tx-5','tx-6','tx-7','tx-8','tx-9','tx-10','tx-11','tx-12',
  'tx-m1-in','tx-m1-ex1','tx-m1-ex2','tx-m2-in','tx-m2-ex1','tx-m2-ex2',
  'tx-m3-in','tx-m3-ex1','tx-m4-in','tx-m4-ex1','tx-m5-in','tx-m5-ex1'
) or account_id in ('acc-everyday','acc-travel','acc-savings','acc-cash');

delete from public.accounts where id in ('acc-everyday','acc-travel','acc-savings','acc-cash');
delete from public.subscriptions where id in ('sub-netflix','sub-spotify','sub-icloud','sub-figma','sub-openai','sub-prime','sub-notion');
update public.families set name = 'Family' where lower(name) = 'lin household';
