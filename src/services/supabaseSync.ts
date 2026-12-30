import type {Session, User} from '@supabase/supabase-js';
import {isSupabaseConfigured, supabase} from '../lib/supabase';
import type {
  Account,
  AppSettings,
  AppState,
  CategoryBudget,
  FeedbackEntry,
  PlanTier,
  Subscription,
  Transaction,
  UserProfile,
} from '../types';

export interface AuthResult {
  ok: boolean;
  user?: User | null;
  session?: Session | null;
  needsEmailConfirmation?: boolean;
  error?: string;
}

const DEFAULT_PUBLIC_SITE_URL = 'https://rune-expense-tracker.vercel.app';

function getPublicSiteUrl(): string {
  const configured = (import.meta.env.VITE_PUBLIC_SITE_URL as string | undefined)?.trim();
  if (configured) return configured.replace(/\/+$/, '');
  return DEFAULT_PUBLIC_SITE_URL;
}

function getEmailRedirectUrl(): string {
  return `${getPublicSiteUrl()}/`;
}

function getOAuthRedirectUrl(): string {
  if (typeof window === 'undefined') return `${getPublicSiteUrl()}/`;
  const cap = (window as Window & {Capacitor?: {isNativePlatform?: () => boolean}}).Capacitor;
  if (cap?.isNativePlatform?.()) {
    return 'app.rune.tracker://auth/callback';
  }
  return `${window.location.origin}/`;
}

function isMissingTableError(error: {code?: string; message?: string} | null): boolean {
  if (!error) return false;
  return (
    error.code === '42P01' ||
    error.code === 'PGRST205' ||
    Boolean(error.message?.toLowerCase().includes('does not exist')) ||
    Boolean(error.message?.toLowerCase().includes('schema cache'))
  );
}

export async function signInWithEmail(email: string, password: string): Promise<AuthResult> {
  if (!supabase || !isSupabaseConfigured) {
    return {ok: false, error: 'Supabase is not configured. Check your .env file.'};
  }
  const {data, error} = await supabase.auth.signInWithPassword({email, password});
  if (error) {
    return {ok: false, error: error.message};
  }
  return {ok: true, user: data.user, session: data.session};
}

const ONBOARDED_KEY = 'rune-onboarded-users-v1';

function readOnboardedSet(): Record<string, true> {
  if (typeof window === 'undefined') return {};
  try {
    const raw = window.localStorage.getItem(ONBOARDED_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw);
    return parsed && typeof parsed === 'object' ? parsed : {};
  } catch {
    return {};
  }
}

export function hasLocalOnboardingCompleted(...identifiers: Array<string | null | undefined>): boolean {
  const map = readOnboardedSet();
  return identifiers.some((raw) => {
    const key = raw?.trim().toLowerCase();
    return Boolean(key && map[key]);
  });
}

export function markLocalOnboardingCompleted(...identifiers: Array<string | null | undefined>): void {
  if (typeof window === 'undefined') return;
  try {
    const map = readOnboardedSet();
    let changed = false;
    for (const raw of identifiers) {
      const key = raw?.trim().toLowerCase();
      if (key && !map[key]) {
        map[key] = true;
        changed = true;
      }
    }
    if (changed) {
      window.localStorage.setItem(ONBOARDED_KEY, JSON.stringify(map));
    }
  } catch {
    // Ignore storage errors
  }
}

export async function markCloudOnboardingComplete(userId: string | null): Promise<void> {
  if (!supabase) return;
  try {
    await supabase.auth.updateUser({data: {onboarding_complete: true}});
  } catch {
    // Ignore offline error
  }
  if (!userId) return;
  try {
    await supabase.from('profiles').update({onboarding_complete: true}).eq('id', userId);
  } catch {
    // Ignore if schema.sql is not applied yet
  }
}

export async function signUpWithEmail(
  name: string,
  email: string,
  password: string,
): Promise<AuthResult> {
  if (!supabase || !isSupabaseConfigured) {
    return {ok: false, error: 'Supabase is not configured. Check your .env file.'};
  }
  const {data, error} = await supabase.auth.signUp({
    email,
    password,
    options: {
      data: {full_name: name, name, onboarding_complete: false},
      emailRedirectTo: getEmailRedirectUrl(),
    },
  });
  if (error) {
    return {ok: false, error: error.message};
  }
  return {
    ok: true,
    user: data.user,
    session: data.session,
    needsEmailConfirmation: !data.session,
  };
}

export async function signInWithGoogle(): Promise<AuthResult> {
  if (!supabase || !isSupabaseConfigured) {
    return {ok: false, error: 'Supabase is not configured. Check your .env file.'};
  }
  const {error} = await supabase.auth.signInWithOAuth({
    provider: 'google',
    options: {
      redirectTo: getOAuthRedirectUrl(),
      queryParams: {
        access_type: 'offline',
        prompt: 'select_account',
      },
    },
  });
  if (error) {
    const msg = error.message.toLowerCase();
    if (msg.includes('provider') && (msg.includes('enabled') || msg.includes('supported'))) {
      return {
        ok: false,
        error: 'Enable Google in Supabase Dashboard → Authentication → Providers → Google.',
      };
    }
    return {ok: false, error: error.message};
  }
  return {ok: true};
}

export async function sendPasswordReset(email: string): Promise<AuthResult> {
  if (!supabase || !isSupabaseConfigured) {
    return {ok: false, error: 'Supabase is not configured. Check your .env file.'};
  }
  const {error} = await supabase.auth.resetPasswordForEmail(email, {
    redirectTo: getEmailRedirectUrl(),
  });
  if (error) {
    return {ok: false, error: error.message};
  }
  return {ok: true};
}

export async function signOutSupabase(): Promise<void> {
  if (!supabase) return;
  try {
    await supabase.auth.signOut();
  } catch {
    // Allow local sign-out to complete even when offline
  }
}

export function deriveProfileFromUser(user: User, fallback?: Partial<UserProfile>): UserProfile {
  const metaName =
    (typeof user.user_metadata?.full_name === 'string' && user.user_metadata.full_name.trim()) ||
    (typeof user.user_metadata?.name === 'string' && user.user_metadata.name.trim()) ||
    '';
  const email = user.email ?? fallback?.email ?? '';
  const emailName = email
    ? email
        .split('@')[0]
        .replace(/[._-]+/g, ' ')
        .split(' ')
        .filter(Boolean)
        .map((p) => p[0].toUpperCase() + p.slice(1))
        .join(' ')
    : 'You';

  const sameEmailAsFallback =
    Boolean(email) &&
    Boolean(fallback?.email) &&
    email.trim().toLowerCase() === fallback!.email!.trim().toLowerCase();

  let onboardingComplete = false;
  if (user.user_metadata?.onboarding_complete === true) {
    onboardingComplete = true;
  } else if (user.user_metadata?.onboarding_complete === false) {
    // Only consider done if this exact user finished it locally
    onboardingComplete = hasLocalOnboardingCompleted(user.id, email);
  } else if (hasLocalOnboardingCompleted(user.id, email)) {
    onboardingComplete = true;
  } else if (sameEmailAsFallback && fallback?.onboardingComplete === true) {
    onboardingComplete = true;
  }

  return {
    name: metaName || (sameEmailAsFallback ? fallback?.name : '') || emailName || 'You',
    email,
    role: sameEmailAsFallback ? fallback?.role ?? 'Member' : 'Member',
    signedIn: true,
    emailVerified: Boolean(user.email_confirmed_at ?? fallback?.emailVerified ?? true),
    onboardingComplete,
    plan: sameEmailAsFallback ? fallback?.plan ?? 'free' : 'free',
  };
}

export async function fetchCloudState(userId: string): Promise<{
  schemaReady: boolean;
  patch: Partial<AppState> | null;
}> {
  if (!supabase) return {schemaReady: false, patch: null};

  try {
    const [
      profileRes,
      settingsRes,
      accountsRes,
      txRes,
      subsRes,
      budgetsRes,
      feedbackRes,
    ] = await Promise.all([
      supabase.from('profiles').select('*').eq('id', userId).maybeSingle(),
      supabase.from('user_settings').select('*').eq('user_id', userId).maybeSingle(),
      supabase.from('accounts').select('*').eq('user_id', userId),
      supabase.from('transactions').select('*').eq('user_id', userId).order('date', {ascending: false}),
      supabase.from('subscriptions').select('*').eq('user_id', userId),
      supabase.from('category_budgets').select('*').eq('user_id', userId),
      supabase.from('feedback_log').select('*').eq('user_id', userId).order('created_at', {ascending: false}),
    ]);

    if (
      isMissingTableError(profileRes.error) ||
      isMissingTableError(settingsRes.error) ||
      isMissingTableError(txRes.error)
    ) {
      return {schemaReady: false, patch: null};
    }

    const patch: Partial<AppState> = {};

    if (profileRes.data) {
      patch.profile = {
        name: profileRes.data.name,
        email: profileRes.data.email,
        role: profileRes.data.role ?? 'Member',
        signedIn: true,
        emailVerified: Boolean(profileRes.data.email_verified),
        onboardingComplete: Boolean(profileRes.data.onboarding_complete),
        plan: (profileRes.data.plan as PlanTier) ?? 'free',
      };
    }

    if (settingsRes.data) {
      patch.settings = {
        currency: settingsRes.data.currency,
        hideBalances: Boolean(settingsRes.data.hide_balances),
        theme: settingsRes.data.theme === 'dark' ? 'dark' : 'light',
        swipeGlow: 'frost',
        userName: settingsRes.data.user_name,
        monthlyBudget: Number(settingsRes.data.monthly_budget ?? 25000),
        weekStartsOn: settingsRes.data.week_starts_on === 'sunday' ? 'sunday' : 'monday',
        activeWorkspace: settingsRes.data.active_workspace === 'family' ? 'family' : 'personal',
        notifications: settingsRes.data.notifications,
      } as AppSettings;
    }

    if (accountsRes.data && accountsRes.data.length > 0) {
      patch.accounts = accountsRes.data.map(
        (row): Account => ({
          id: row.id,
          name: row.name,
          kind: row.kind,
          last4: row.last4,
          network: row.network,
          openingBalance: Number(row.opening_balance),
          theme: row.theme,
          frozen: Boolean(row.frozen),
          monthlyLimit: row.monthly_limit != null ? Number(row.monthly_limit) : undefined,
          workspace: row.workspace,
        }),
      );
    }

    if (txRes.data) {
      patch.transactions = txRes.data.map(
        (row): Transaction => ({
          id: row.id,
          title: row.title,
          amount: Number(row.amount),
          type: row.type,
          category: row.category,
          accountId: row.account_id,
          date: row.date,
          time: row.time ?? undefined,
          note: row.note ?? undefined,
          subscriptionId: row.subscription_id ?? undefined,
          split: row.split ? true : undefined,
          workspace: row.workspace,
          memberId: row.member_id ?? undefined,
        }),
      );
    }

    if (subsRes.data) {
      patch.subscriptions = subsRes.data.map(
        (row): Subscription => ({
          id: row.id,
          name: row.name,
          amount: Number(row.amount),
          cycle: row.cycle,
          category: row.category,
          accountId: row.account_id,
          nextBillingDate: row.next_billing_date,
          status: row.status,
          note: row.note ?? undefined,
          reminderDays: row.reminder_days ?? undefined,
          brandInitial: row.brand_initial ?? undefined,
          brandTone: row.brand_tone ?? undefined,
          customLogoUrl: row.custom_logo_url ?? undefined,
        }),
      );
    }

    if (budgetsRes.data) {
      patch.budgets = budgetsRes.data.map(
        (row): CategoryBudget => ({
          category: row.category,
          limit: Number(row.limit_amount),
        }),
      );
    }

    if (feedbackRes.data) {
      patch.feedbackLog = feedbackRes.data.map(
        (row): FeedbackEntry => ({
          id: row.id,
          kind: row.kind,
          message: row.message,
          createdAt: String(row.created_at).slice(0, 10),
        }),
      );
    }

    return {schemaReady: true, patch};
  } catch {
    return {schemaReady: false, patch: null};
  }
}

export async function pushCloudSnapshot(userId: string, state: AppState): Promise<{ok: boolean; schemaMissing?: boolean}> {
  if (!supabase) return {ok: false};

  try {
    const profileRes = await supabase.from('profiles').upsert({
      id: userId,
      name: state.profile.name,
      email: state.profile.email,
      role: state.profile.role,
      plan: state.profile.plan,
      email_verified: state.profile.emailVerified,
      onboarding_complete: state.profile.onboardingComplete,
    });

    if (isMissingTableError(profileRes.error)) {
      return {ok: false, schemaMissing: true};
    }

    const jobs: Array<PromiseLike<{error: {code?: string; message?: string} | null}>> = [
      supabase.from('user_settings').upsert({
        user_id: userId,
        currency: state.settings.currency,
        hide_balances: state.settings.hideBalances,
        theme: state.settings.theme,
        swipe_glow: 'frost',
        user_name: state.settings.userName,
        monthly_budget: state.settings.monthlyBudget,
        week_starts_on: state.settings.weekStartsOn,
        active_workspace: state.settings.activeWorkspace,
        notifications: state.settings.notifications,
      }),
    ];

    if (state.accounts.length > 0) {
      jobs.push(
        supabase.from('accounts').upsert(
          state.accounts.map((acc) => ({
            user_id: userId,
            id: acc.id,
            name: acc.name,
            kind: acc.kind,
            last4: acc.last4,
            network: acc.network,
            opening_balance: acc.openingBalance,
            theme: acc.theme,
            frozen: Boolean(acc.frozen),
            monthly_limit: acc.monthlyLimit ?? null,
            workspace: acc.workspace ?? 'personal',
          })),
          {onConflict: 'user_id,id'},
        ),
      );
    }

    if (state.transactions.length > 0) {
      jobs.push(
        supabase.from('transactions').upsert(
          state.transactions.map((tx) => ({
            user_id: userId,
            id: tx.id,
            title: tx.title,
            amount: tx.amount,
            type: tx.type,
            category: tx.category,
            account_id: tx.accountId,
            date: tx.date,
            time: tx.time ?? null,
            note: tx.note ?? null,
            subscription_id: tx.subscriptionId ?? null,
            split: Boolean(tx.split),
            workspace: tx.workspace ?? 'personal',
            member_id: tx.memberId ?? null,
          })),
          {onConflict: 'user_id,id'},
        ),
      );
    }

    if (state.subscriptions.length > 0) {
      jobs.push(
        supabase.from('subscriptions').upsert(
          state.subscriptions.map((sub) => ({
            user_id: userId,
            id: sub.id,
            name: sub.name,
            amount: sub.amount,
            cycle: sub.cycle,
            category: sub.category,
            account_id: sub.accountId,
            next_billing_date: sub.nextBillingDate,
            status: sub.status,
            note: sub.note ?? null,
            reminder_days: sub.reminderDays ?? null,
            brand_initial: sub.brandInitial ?? null,
            brand_tone: sub.brandTone ?? null,
            custom_logo_url: sub.customLogoUrl ?? null,
          })),
          {onConflict: 'user_id,id'},
        ),
      );
    }

    if (state.budgets.length > 0) {
      jobs.push(
        supabase.from('category_budgets').upsert(
          state.budgets.map((b) => ({
            user_id: userId,
            category: b.category,
            limit_amount: b.limit,
          })),
          {onConflict: 'user_id,category'},
        ),
      );
    }

    await Promise.all(jobs);
    return {ok: true};
  } catch {
    return {ok: false};
  }
}

export async function deleteCloudRow(
  table: 'transactions' | 'subscriptions' | 'accounts',
  userId: string,
  rowId: string,
): Promise<void> {
  if (!supabase) return;
  try {
    await supabase.from(table).delete().eq('user_id', userId).eq('id', rowId);
  } catch {
    // Offline fallback — deleted locally already
  }
}
