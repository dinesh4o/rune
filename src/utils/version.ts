export const CURRENT_APP_VERSION = '1.2.0';
export const CURRENT_NATIVE_VERSION = '1.2.0';
export const VERSION_ENDPOINT = 'https://rune-expense-tracker.vercel.app/version.json';
export const DEFAULT_RELEASE_URL = 'https://github.com/dinesh4o/rune/releases/latest';

export interface OtaConfig {
  version: string;
  nativeVersion?: string;
  notes?: string;
  releaseUrl?: string;
  enabled?: boolean;
  forceUpdate?: boolean;
  updatedAt?: string;
  updatedBy?: string;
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
  const cap = (window as Window & {Capacitor?: {isNativePlatform?: () => boolean}}).Capacitor;
  return Boolean(cap?.isNativePlatform?.());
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
