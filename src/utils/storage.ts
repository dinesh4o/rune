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

export const FONT_SCALE_PX: Record<'sm' | 'md' | 'lg' | 'xl', string> = {
  sm: '14.5px',
  md: '16px',
  lg: '17.5px',
  xl: '19px',
};

function hydrateState(parsed: AppState): AppState {
  const defaults = createDefaultProfile();
  let resolvedTheme: 'light' | 'dark' = parsed.settings.theme ?? 'light';
  try {
    if (!window.localStorage.getItem(THEME_DEFAULT_MIGRATION_KEY)) {
      resolvedTheme = 'light';
      window.localStorage.setItem(THEME_DEFAULT_MIGRATION_KEY, '1');
      window.localStorage.setItem(THEME_KEY, 'light');
    }
  } catch {
    // Ignore storage errors
  }
  return {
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
          goals: Array.isArray(parsed.family.goals) ? parsed.family.goals : createDefaultFamily().goals,
          privacyDefault: parsed.family.privacyDefault ?? 'private',
        }
      : createDefaultFamily(),
    referral: parsed.referral ?? createDefaultReferral(),
    feedbackLog: Array.isArray(parsed.feedbackLog) ? parsed.feedbackLog : [],
  };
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
