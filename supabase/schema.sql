-- Rune Expense Tracker — Supabase Postgres Schema
-- Paste this into Supabase Dashboard -> SQL Editor -> Run.
-- Safe to run multiple times (uses IF NOT EXISTS / CREATE OR REPLACE / DROP POLICY IF EXISTS).

create extension if not exists pgcrypto;

-- ─────────────────────────────────────────────────────────────────────────────
-- Utility trigger: maintain updated_at
-- ─────────────────────────────────────────────────────────────────────────────
create or replace function public.set_updated_at()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

-- ─────────────────────────────────────────────────────────────────────────────
-- Profiles
-- ─────────────────────────────────────────────────────────────────────────────
create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  name text not null default 'Rune User',
  email text not null default '',
  role text not null default 'Member',
  plan text not null default 'free' check (plan in ('free', 'pro', 'family')),
  email_verified boolean not null default false,
  onboarding_complete boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

drop trigger if exists trg_profiles_updated_at on public.profiles;
create trigger trg_profiles_updated_at
  before update on public.profiles
  for each row execute function public.set_updated_at();

-- ─────────────────────────────────────────────────────────────────────────────
-- User settings
-- ─────────────────────────────────────────────────────────────────────────────
create table if not exists public.user_settings (
  user_id uuid primary key references auth.users(id) on delete cascade,
  currency text not null default 'INR' check (currency in ('USD', 'EUR', 'GBP', 'INR', 'JPY', 'CAD', 'AUD')),
  hide_balances boolean not null default false,
  theme text not null default 'light' check (theme in ('light', 'dark')),
  font_scale text not null default 'md' check (font_scale in ('sm', 'md', 'lg', 'xl')),
  swipe_glow text not null default 'frost',
  user_name text not null default 'Rune User',
  monthly_budget numeric(14,2) not null default 25000,
  week_starts_on text not null default 'monday' check (week_starts_on in ('monday', 'sunday')),
  active_workspace text not null default 'personal' check (active_workspace in ('personal', 'family')),
  notifications jsonb not null default '{"renewalReminders":true,"budgetAlerts":true,"familyActivity":true,"weeklySummary":false,"reminderLeadDays":3}'::jsonb,
  updated_at timestamptz not null default now()
);

drop trigger if exists trg_user_settings_updated_at on public.user_settings;
create trigger trg_user_settings_updated_at
  before update on public.user_settings
  for each row execute function public.set_updated_at();

-- Auto-create profile & default settings on auth signup (runs only for NEW.id)
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  display_name text;
begin
  display_name := coalesce(
    nullif(trim(new.raw_user_meta_data ->> 'full_name'), ''),
    nullif(trim(new.raw_user_meta_data ->> 'name'), ''),
    nullif(split_part(coalesce(new.email, ''), '@', 1), ''),
    'Rune User'
  );

  insert into public.profiles (id, name, email, email_verified, onboarding_complete)
  values (
    new.id,
    display_name,
    coalesce(new.email, ''),
    (new.email_confirmed_at is not null),
    false
  )
  on conflict (id) do nothing;

  insert into public.user_settings (user_id, user_name, theme)
  values (new.id, display_name, 'light')
  on conflict (user_id) do nothing;

  return new;
end;
$$;

revoke execute on function public.handle_new_user() from public, anon, authenticated;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

-- Backfill profiles & user_settings for any existing auth users created before schema setup
insert into public.profiles (id, name, email, email_verified, onboarding_complete)
select
  u.id,
  coalesce(
    nullif(trim(u.raw_user_meta_data ->> 'full_name'), ''),
    nullif(trim(u.raw_user_meta_data ->> 'name'), ''),
    nullif(split_part(coalesce(u.email, ''), '@', 1), ''),
    'Rune User'
  ),
  coalesce(u.email, ''),
  (u.email_confirmed_at is not null),
  coalesce((u.raw_user_meta_data ->> 'onboarding_complete')::boolean, false)
from auth.users u
on conflict (id) do nothing;

insert into public.user_settings (user_id, user_name, theme)
select
  u.id,
  coalesce(
    nullif(trim(u.raw_user_meta_data ->> 'full_name'), ''),
    nullif(trim(u.raw_user_meta_data ->> 'name'), ''),
    nullif(split_part(coalesce(u.email, ''), '@', 1), ''),
    'Rune User'
  ),
  'light'
from auth.users u
on conflict (user_id) do nothing;

-- ─────────────────────────────────────────────────────────────────────────────
-- Families (equal access among members — no role gating or privacy silos)
-- ─────────────────────────────────────────────────────────────────────────────
create table if not exists public.families (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references auth.users(id) on delete cascade,
  name text not null default 'Family',
  invite_code text not null unique,
  monthly_budget numeric(14,2) not null default 60000,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists idx_families_owner_id on public.families(owner_id);

drop trigger if exists trg_families_updated_at on public.families;
create trigger trg_families_updated_at
  before update on public.families
  for each row execute function public.set_updated_at();

create table if not exists public.family_members (
  family_id uuid not null references public.families(id) on delete cascade,
  id text not null,
  user_id uuid references auth.users(id) on delete set null,
  name text not null,
  email text not null default '',
  monthly_contribution numeric(14,2) not null default 0,
  monthly_spend numeric(14,2) not null default 0,
  created_at timestamptz not null default now(),
  primary key (family_id, id)
);

create index if not exists idx_family_members_user_id on public.family_members(user_id);
create index if not exists idx_family_members_family_id on public.family_members(family_id);

-- Helper function to avoid infinite recursion when evaluating family RLS policies
create or replace function public.is_family_member(target_family_id uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1
    from public.families f
    where f.id = target_family_id
      and f.owner_id = (select auth.uid())
  )
  or exists (
    select 1
    from public.family_members fm
    where fm.family_id = target_family_id
      and fm.user_id = (select auth.uid())
  );
$$;

revoke execute on function public.is_family_member(uuid) from public, anon;
grant execute on function public.is_family_member(uuid) to authenticated;

create table if not exists public.family_invites (
  family_id uuid not null references public.families(id) on delete cascade,
  id text not null,
  email text not null,
  sent_at date not null default current_date,
  status text not null default 'pending' check (status in ('pending', 'accepted')),
  created_by uuid references auth.users(id) on delete set null,
  created_at timestamptz not null default now(),
  primary key (family_id, id)
);

create index if not exists idx_family_invites_family_id on public.family_invites(family_id);
create index if not exists idx_family_invites_created_by on public.family_invites(created_by);

create table if not exists public.savings_goals (
  family_id uuid not null references public.families(id) on delete cascade,
  id text not null,
  name text not null,
  target numeric(14,2) not null default 0,
  saved numeric(14,2) not null default 0,
  target_date date not null default current_date,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  primary key (family_id, id)
);

create index if not exists idx_savings_goals_family_id on public.savings_goals(family_id);

drop trigger if exists trg_savings_goals_updated_at on public.savings_goals;
create trigger trg_savings_goals_updated_at
  before update on public.savings_goals
  for each row execute function public.set_updated_at();

-- ─────────────────────────────────────────────────────────────────────────────
-- Accounts & cards (composite PK prevents cross-user ID collisions)
-- ─────────────────────────────────────────────────────────────────────────────
create table if not exists public.accounts (
  user_id uuid not null references auth.users(id) on delete cascade,
  id text not null,
  family_id uuid references public.families(id) on delete set null,
  name text not null,
  kind text not null check (kind in ('Debit', 'Credit', 'Savings', 'Cash')),
  last4 text not null default '0000',
  network text not null check (network in ('Visa', 'Mastercard', 'Cash')),
  opening_balance numeric(14,2) not null default 0,
  theme text not null default 'slate' check (theme in ('slate', 'sky', 'peach', 'sage', 'ink')),
  frozen boolean not null default false,
  monthly_limit numeric(14,2),
  workspace text not null default 'personal' check (workspace in ('personal', 'family')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  primary key (user_id, id)
);

create index if not exists idx_accounts_user_id on public.accounts(user_id);
create index if not exists idx_accounts_family_id on public.accounts(family_id);

drop trigger if exists trg_accounts_updated_at on public.accounts;
create trigger trg_accounts_updated_at
  before update on public.accounts
  for each row execute function public.set_updated_at();

-- ─────────────────────────────────────────────────────────────────────────────
-- Transactions
-- ─────────────────────────────────────────────────────────────────────────────
create table if not exists public.transactions (
  user_id uuid not null references auth.users(id) on delete cascade,
  id text not null,
  family_id uuid references public.families(id) on delete set null,
  title text not null,
  amount numeric(14,2) not null,
  type text not null check (type in ('expense', 'income')),
  category text not null,
  account_id text not null,
  date date not null,
  time text,
  note text,
  subscription_id text,
  split boolean not null default false,
  workspace text not null default 'personal' check (workspace in ('personal', 'family')),
  member_id text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  primary key (user_id, id)
);

create index if not exists idx_transactions_user_date on public.transactions(user_id, date desc);
create index if not exists idx_transactions_family_id on public.transactions(family_id);
create index if not exists idx_transactions_account_id on public.transactions(user_id, account_id);

drop trigger if exists trg_transactions_updated_at on public.transactions;
create trigger trg_transactions_updated_at
  before update on public.transactions
  for each row execute function public.set_updated_at();

-- ─────────────────────────────────────────────────────────────────────────────
-- Subscriptions
-- ─────────────────────────────────────────────────────────────────────────────
create table if not exists public.subscriptions (
  user_id uuid not null references auth.users(id) on delete cascade,
  id text not null,
  family_id uuid references public.families(id) on delete set null,
  name text not null,
  amount numeric(14,2) not null,
  cycle text not null check (cycle in ('weekly', 'monthly', 'yearly')),
  category text not null,
  account_id text not null,
  next_billing_date date not null,
  status text not null default 'active' check (status in ('active', 'paused')),
  note text,
  reminder_days integer,
  brand_initial text,
  brand_tone text,
  custom_logo_url text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  primary key (user_id, id)
);

create index if not exists idx_subscriptions_user_id on public.subscriptions(user_id);
create index if not exists idx_subscriptions_family_id on public.subscriptions(family_id);

drop trigger if exists trg_subscriptions_updated_at on public.subscriptions;
create trigger trg_subscriptions_updated_at
  before update on public.subscriptions
  for each row execute function public.set_updated_at();

-- ─────────────────────────────────────────────────────────────────────────────
-- Category budgets
-- ─────────────────────────────────────────────────────────────────────────────
create table if not exists public.category_budgets (
  user_id uuid not null references auth.users(id) on delete cascade,
  category text not null,
  limit_amount numeric(14,2) not null default 0,
  updated_at timestamptz not null default now(),
  primary key (user_id, category)
);

drop trigger if exists trg_category_budgets_updated_at on public.category_budgets;
create trigger trg_category_budgets_updated_at
  before update on public.category_budgets
  for each row execute function public.set_updated_at();

-- ─────────────────────────────────────────────────────────────────────────────
-- Referrals & feedback
-- ─────────────────────────────────────────────────────────────────────────────
create table if not exists public.referrals (
  user_id uuid not null references auth.users(id) on delete cascade,
  id text not null,
  code text not null default '',
  email text not null,
  sent_at date not null default current_date,
  status text not null default 'invited' check (status in ('invited', 'joined')),
  created_at timestamptz not null default now(),
  primary key (user_id, id)
);

create index if not exists idx_referrals_user_id on public.referrals(user_id);

create table if not exists public.feedback_log (
  user_id uuid not null references auth.users(id) on delete cascade,
  id text not null,
  kind text not null check (kind in ('feedback', 'issue', 'feature')),
  message text not null,
  created_at timestamptz not null default now(),
  primary key (user_id, id)
);

create index if not exists idx_feedback_log_user_id on public.feedback_log(user_id);

-- ─────────────────────────────────────────────────────────────────────────────
-- Explicit Grants (authenticated only — NO anon access to user financial data)
-- ─────────────────────────────────────────────────────────────────────────────
revoke all on table
  public.profiles,
  public.user_settings,
  public.families,
  public.family_members,
  public.family_invites,
  public.savings_goals,
  public.accounts,
  public.transactions,
  public.subscriptions,
  public.category_budgets,
  public.referrals,
  public.feedback_log
from public, anon;

grant select, insert, update, delete on table
  public.profiles,
  public.user_settings,
  public.families,
  public.family_members,
  public.family_invites,
  public.savings_goals,
  public.accounts,
  public.transactions,
  public.subscriptions,
  public.category_budgets,
  public.referrals,
  public.feedback_log
to authenticated;

-- ─────────────────────────────────────────────────────────────────────────────
-- Row Level Security (enable on EVERY table)
-- ─────────────────────────────────────────────────────────────────────────────
alter table public.profiles enable row level security;
alter table public.user_settings enable row level security;
alter table public.families enable row level security;
alter table public.family_members enable row level security;
alter table public.family_invites enable row level security;
alter table public.savings_goals enable row level security;
alter table public.accounts enable row level security;
alter table public.transactions enable row level security;
alter table public.subscriptions enable row level security;
alter table public.category_budgets enable row level security;
alter table public.referrals enable row level security;
alter table public.feedback_log enable row level security;

-- profiles
drop policy if exists "profiles_select_own" on public.profiles;
create policy "profiles_select_own" on public.profiles
  for select to authenticated using ((select auth.uid()) = id);
drop policy if exists "profiles_insert_own" on public.profiles;
create policy "profiles_insert_own" on public.profiles
  for insert to authenticated with check ((select auth.uid()) = id);
drop policy if exists "profiles_update_own" on public.profiles;
create policy "profiles_update_own" on public.profiles
  for update to authenticated using ((select auth.uid()) = id) with check ((select auth.uid()) = id);
drop policy if exists "profiles_delete_own" on public.profiles;
create policy "profiles_delete_own" on public.profiles
  for delete to authenticated using ((select auth.uid()) = id);

-- user_settings
drop policy if exists "user_settings_all_own" on public.user_settings;
create policy "user_settings_all_own" on public.user_settings
  for all to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

-- families (any member has full equal access)
drop policy if exists "families_select_member" on public.families;
create policy "families_select_member" on public.families
  for select to authenticated using (public.is_family_member(id));
drop policy if exists "families_insert_owner" on public.families;
create policy "families_insert_owner" on public.families
  for insert to authenticated with check ((select auth.uid()) = owner_id);
drop policy if exists "families_update_member" on public.families;
create policy "families_update_member" on public.families
  for update to authenticated
  using (public.is_family_member(id))
  with check (public.is_family_member(id));
drop policy if exists "families_delete_owner" on public.families;
create policy "families_delete_owner" on public.families
  for delete to authenticated using ((select auth.uid()) = owner_id);

-- family_members
drop policy if exists "family_members_all_member" on public.family_members;
create policy "family_members_all_member" on public.family_members
  for all to authenticated
  using (public.is_family_member(family_id))
  with check (public.is_family_member(family_id));

-- family_invites
drop policy if exists "family_invites_all_member" on public.family_invites;
create policy "family_invites_all_member" on public.family_invites
  for all to authenticated
  using (public.is_family_member(family_id))
  with check (public.is_family_member(family_id));

-- savings_goals
drop policy if exists "savings_goals_all_member" on public.savings_goals;
create policy "savings_goals_all_member" on public.savings_goals
  for all to authenticated
  using (public.is_family_member(family_id))
  with check (public.is_family_member(family_id));

-- accounts (owner OR member of linked family)
drop policy if exists "accounts_select_own_or_family" on public.accounts;
create policy "accounts_select_own_or_family" on public.accounts
  for select to authenticated
  using ((select auth.uid()) = user_id or (family_id is not null and public.is_family_member(family_id)));
drop policy if exists "accounts_insert_own" on public.accounts;
create policy "accounts_insert_own" on public.accounts
  for insert to authenticated with check ((select auth.uid()) = user_id);
drop policy if exists "accounts_update_own_or_family" on public.accounts;
create policy "accounts_update_own_or_family" on public.accounts
  for update to authenticated
  using ((select auth.uid()) = user_id or (family_id is not null and public.is_family_member(family_id)))
  with check ((select auth.uid()) = user_id or (family_id is not null and public.is_family_member(family_id)));
drop policy if exists "accounts_delete_own" on public.accounts;
create policy "accounts_delete_own" on public.accounts
  for delete to authenticated using ((select auth.uid()) = user_id);

-- transactions (owner OR member of linked family)
drop policy if exists "transactions_select_own_or_family" on public.transactions;
create policy "transactions_select_own_or_family" on public.transactions
  for select to authenticated
  using ((select auth.uid()) = user_id or (family_id is not null and public.is_family_member(family_id)));
drop policy if exists "transactions_insert_own" on public.transactions;
create policy "transactions_insert_own" on public.transactions
  for insert to authenticated with check ((select auth.uid()) = user_id);
drop policy if exists "transactions_update_own_or_family" on public.transactions;
create policy "transactions_update_own_or_family" on public.transactions
  for update to authenticated
  using ((select auth.uid()) = user_id or (family_id is not null and public.is_family_member(family_id)))
  with check ((select auth.uid()) = user_id or (family_id is not null and public.is_family_member(family_id)));
drop policy if exists "transactions_delete_own" on public.transactions;
create policy "transactions_delete_own" on public.transactions
  for delete to authenticated using ((select auth.uid()) = user_id);

-- subscriptions (owner OR member of linked family)
drop policy if exists "subscriptions_select_own_or_family" on public.subscriptions;
create policy "subscriptions_select_own_or_family" on public.subscriptions
  for select to authenticated
  using ((select auth.uid()) = user_id or (family_id is not null and public.is_family_member(family_id)));
drop policy if exists "subscriptions_insert_own" on public.subscriptions;
create policy "subscriptions_insert_own" on public.subscriptions
  for insert to authenticated with check ((select auth.uid()) = user_id);
drop policy if exists "subscriptions_update_own_or_family" on public.subscriptions;
create policy "subscriptions_update_own_or_family" on public.subscriptions
  for update to authenticated
  using ((select auth.uid()) = user_id or (family_id is not null and public.is_family_member(family_id)))
  with check ((select auth.uid()) = user_id or (family_id is not null and public.is_family_member(family_id)));
drop policy if exists "subscriptions_delete_own" on public.subscriptions;
create policy "subscriptions_delete_own" on public.subscriptions
  for delete to authenticated using ((select auth.uid()) = user_id);

-- category_budgets
drop policy if exists "category_budgets_all_own" on public.category_budgets;
create policy "category_budgets_all_own" on public.category_budgets
  for all to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

-- referrals
drop policy if exists "referrals_all_own" on public.referrals;
create policy "referrals_all_own" on public.referrals
  for all to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

-- feedback_log
drop policy if exists "feedback_log_all_own" on public.feedback_log;
create policy "feedback_log_all_own" on public.feedback_log
  for all to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);
