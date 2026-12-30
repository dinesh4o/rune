export const CURRENT_APP_VERSION = '1.2.4';
export const CURRENT_NATIVE_VERSION = '1.2.4';
export const VERSION_ENDPOINT = 'https://rune-expense-tracker.vercel.app/version.json';
export const DEFAULT_RELEASE_URL = 'https://github.com/dinesh4o/rune/releases/latest';

export interface OtaConfig {
  version: string;
  nativeVersion?: string;
  apkUrl?: string;
  notes?: string;
  releaseUrl?: string;
  enabled?: boolean;
  forceUpdate?: boolean;
  updatedAt?: string;
  updatedBy?: string;
}

/** Direct binary APK URL so the in-app Update Wall downloads without opening GitHub web pages. */
export function resolveDirectApkUrl(cfg?: OtaConfig | null): string {
  if (cfg?.apkUrl && cfg.apkUrl.startsWith('https://') && cfg.apkUrl.endsWith('.apk')) {
    return cfg.apkUrl;
  }
  const ver = (cfg?.nativeVersion || cfg?.version || CURRENT_NATIVE_VERSION).replace(/^v/i, '').trim();
  return `https://github.com/dinesh4o/rune/releases/download/v${ver}/rune-v${ver}-android.apk`;
}

/** Compare semver strings like "1.2.0" vs "1.1.1". Returns >0 if a > b, <0 if a < b, 0 if equal. */
export function compareVersions(a?: string, b?: string): number {
  const pa = String(a ?? '0.0.0').replace(/^v/i, '').split('.').map((n) => parseInt(n, 10) || 0);
  const pb = String(b ?? '0.0.0').replace(/^v/i, '').split('.').map((n) => parseInt(n, 10) || 0);
  const len = Math.max(pa.length, pb.length, 3);
  for (let i = 0; i < len; i += 1) {
    const diff = (pa[i] ?? 0) - (pb[i] ?? 0);
    if (diff !== 0) return diff;
  }
  return 0;
}

export function isNativeCapacitorApp(): boolean {
  if (typeof window === 'undefined') return false;
  const win = window as Window & {
    Capacitor?: {isNativePlatform?: () => boolean};
    RuneNative?: {getNativeVersion?: () => string; openAuthUrl?: (url: string) => void};
  };
  return Boolean(win.Capacitor?.isNativePlatform?.() || win.RuneNative?.getNativeVersion || win.RuneNative?.openAuthUrl);
}

/**
 * Returns the TRUE installed Android APK versionName from native code.
 * Any older APK installed before `getNativeVersion()` was added returns '0.0.0'
 * so the OTA UpdateBanner reliably prompts those APKs to install the latest release.
 */
export function getInstalledNativeVersion(): string {
  if (typeof window === 'undefined') return CURRENT_NATIVE_VERSION;
  const win = window as Window & {
    RuneNative?: {getNativeVersion?: () => string};
  };
  if (typeof win.RuneNative?.getNativeVersion === 'function') {
    try {
      const v = win.RuneNative.getNativeVersion();
      if (v && v.trim()) return v.trim();
    } catch {
      // Fall through to '0.0.0'
    }
  }
  return isNativeCapacitorApp() ? '0.0.0' : CURRENT_NATIVE_VERSION;
}

/** Force-clear Service Worker caches & reload the latest live Vercel bundle */
export async function forceRefreshOtaBundle(): Promise<void> {
  if (typeof window === 'undefined') return;
  try {
    if ('caches' in window) {
      const keys = await window.caches.keys();
      await Promise.all(keys.map((k) => window.caches.delete(k)));
    }
    if ('serviceWorker' in navigator) {
      const regs = await navigator.serviceWorker.getRegistrations();
      await Promise.all(regs.map((r) => r.unregister()));
    }
  } catch {
    // Proceed to hard reload anyway
  }
  const url = new URL(window.location.href);
  url.searchParams.set('_ota', String(Date.now()));
  window.location.replace(url.toString());
}
