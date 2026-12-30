import {
  createDefaultFamily,
  createDefaultNotifications,
  createDefaultProfile,
  createDefaultReferral,
  createSeedState,
} from '../data/seed';
import type {AppState} from '../types';
import {parseBackupJson} from './finance';

const STORAGE_KEY = 'rune-app-state-v1';
const LEGACY_KEY = 'tally-app-state-v1';
const THEME_KEY = 'rune-theme';
const FONT_SCALE_KEY = 'rune-font-scale';
const THEME_DEFAULT_MIGRATION_KEY = 'rune-theme-default-v2';
const SEED_PURGE_MIGRATION_KEY = 'rune-purge-seed-v1';

export const LEGACY_ACCOUNT_IDS = new Set([
  'acc-everyday',
  'acc-travel',
  'acc-savings',
  'acc-cash',
]);

export const LEGACY_TX_IDS = new Set([
  'tx-1', 'tx-2', 'tx-3', 'tx-4', 'tx-5', 'tx-6',
  'tx-7', 'tx-8', 'tx-9', 'tx-10', 'tx-11', 'tx-12',
  'tx-m1-in', 'tx-m1-ex1', 'tx-m1-ex2',
  'tx-m2-in', 'tx-m2-ex1', 'tx-m2-ex2',
  'tx-m3-in', 'tx-m3-ex1',
  'tx-m4-in', 'tx-m4-ex1',
  'tx-m5-in', 'tx-m5-ex1',
]);

export const LEGACY_SUB_IDS = new Set([
  'sub-netflix',
  'sub-spotify',
  'sub-icloud',
  'sub-figma',
  'sub-openai',
  'sub-prime',
  'sub-notion',
]);

export const FONT_SCALE_PX: Record<'sm' | 'md' | 'lg' | 'xl', string> = {
  sm: '14.5px',
  md: '16px',
  lg: '17.5px',
  xl: '19px',
};

/** Remove legacy hardcoded demo cards, transactions, subscriptions & Lin Household */
export function purgeLegacySeedData(state: AppState): AppState {
  const cleanAccounts = state.accounts.filter((a) => !LEGACY_ACCOUNT_IDS.has(a.id));
  const cleanTransactions = state.transactions.filter(
    (t) =>
      !LEGACY_TX_IDS.has(t.id) &&
      !LEGACY_ACCOUNT_IDS.has(t.accountId),
  );
  const cleanSubscriptions = state.subscriptions.filter(
    (s) => !LEGACY_SUB_IDS.has(s.id),
  );

  const familyName = state.family?.name?.trim() || 'Family';
  const cleanFamily =
    familyName.toLowerCase() === 'lin household' ||
    state.family?.members?.some((m) => m.id === 'mem-maya' || m.id === 'mem-sam')
      ? createDefaultFamily()
      : state.family ?? createDefaultFamily();

  const cleanReferral =
    state.referral?.code === 'MAYA-RUNE'
      ? createDefaultReferral()
      : state.referral ?? createDefaultReferral();

  const cleanProfile =
    state.profile?.email?.toLowerCase() === 'maya@example.com'
      ? {...createDefaultProfile(), signedIn: state.profile.signedIn, onboardingComplete: state.profile.onboardingComplete}
      : state.profile ?? createDefaultProfile();

  return {
    ...state,
    accounts: cleanAccounts,
    transactions: cleanTransactions,
    subscriptions: cleanSubscriptions,
    family: cleanFamily,
    referral: cleanReferral,
    profile: cleanProfile,
    settings: {
      ...state.settings,
      userName:
        state.settings.userName === 'Maya Lin' ? cleanProfile.name || 'You' : state.settings.userName,
    },
  };
}

function hydrateState(parsed: AppState): AppState {
  const defaults = createDefaultProfile();
  let resolvedTheme: 'light' | 'dark' = parsed.settings.theme ?? 'light';
  let needsPurge = false;
  try {
    if (!window.localStorage.getItem(THEME_DEFAULT_MIGRATION_KEY)) {
      resolvedTheme = 'light';
      window.localStorage.setItem(THEME_DEFAULT_MIGRATION_KEY, '1');
      window.localStorage.setItem(THEME_KEY, 'light');
    }
    if (!window.localStorage.getItem(SEED_PURGE_MIGRATION_KEY)) {
      needsPurge = true;
      window.localStorage.setItem(SEED_PURGE_MIGRATION_KEY, '1');
    }
  } catch {
    // Ignore storage errors
  }

  let hydrated: AppState = {
    ...parsed,
    settings: {
      ...parsed.settings,
      theme: resolvedTheme,
      fontScale: parsed.settings.fontScale ?? 'md',
      swipeGlow: 'frost',
      activeWorkspace: parsed.settings.activeWorkspace ?? 'personal',
      notifications: parsed.settings.notifications ?? createDefaultNotifications(),
    },
    profile: parsed.profile ? {...defaults, ...parsed.profile} : defaults,
    family: parsed.family
      ? {
          ...createDefaultFamily(),
          ...parsed.family,
          goals: Array.isArray(parsed.family.goals) ? parsed.family.goals : [],
          privacyDefault: 'shared',
        }
      : createDefaultFamily(),
    referral: parsed.referral ?? createDefaultReferral(),
    feedbackLog: Array.isArray(parsed.feedbackLog) ? parsed.feedbackLog : [],
  };

  // Always strip legacy demo accounts/txs if any remain
  const hasLegacyIds =
    hydrated.accounts.some((a) => LEGACY_ACCOUNT_IDS.has(a.id)) ||
    hydrated.transactions.some((t) => LEGACY_TX_IDS.has(t.id) || LEGACY_ACCOUNT_IDS.has(t.accountId)) ||
    hydrated.subscriptions.some((s) => LEGACY_SUB_IDS.has(s.id)) ||
    hydrated.family.name.toLowerCase() === 'lin household';

  if (needsPurge || hasLegacyIds) {
    hydrated = purgeLegacySeedData(hydrated);
    saveAppState(hydrated);
  }

  return hydrated;
}

export function loadAppState(): AppState {
  if (typeof window === 'undefined') {
    return createSeedState();
  }
  try {
    const raw =
      window.localStorage.getItem(STORAGE_KEY) || window.localStorage.getItem(LEGACY_KEY);
    if (!raw) {
      return createSeedState();
    }
    const parsed = parseBackupJson(raw);
    if (!parsed) {
      return createSeedState();
    }
    return hydrateState(parsed);
  } catch {
    return createSeedState();
  }
}

export function saveAppState(state: AppState): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    window.localStorage.setItem(THEME_KEY, state.settings.theme);
    window.localStorage.setItem(FONT_SCALE_KEY, state.settings.fontScale ?? 'md');
  } catch {
    // Ignore storage quota errors gracefully
  }
}

export function clearAppState(): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.removeItem(STORAGE_KEY);
    window.localStorage.removeItem(LEGACY_KEY);
  } catch {
    // Ignore
  }
}

export function downloadTextFile(filename: string, content: string, mimeType: string): void {
  const blob = new Blob([content], {type: mimeType});
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}
