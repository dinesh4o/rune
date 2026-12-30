import React, {useEffect, useState} from 'react';
import {AnimatePresence, motion} from 'framer-motion';
import {CheckCircle2, Download, Loader2, RefreshCw, ShieldAlert, X} from 'lucide-react';
import {supabase} from '../lib/supabase';
import {
  CURRENT_APP_VERSION,
  DEFAULT_RELEASE_URL,
  VERSION_ENDPOINT,
  compareVersions,
  forceRefreshOtaBundle,
  getInstalledNativeVersion,
  isNativeCapacitorApp,
  resolveDirectApkUrl,
  type OtaConfig,
} from '../utils/version';

interface ApkProgressDetail {
  status: 'downloading' | 'permission' | 'installing' | 'error';
  percent: number;
  downloadedBytes: number;
  totalBytes: number;
  message: string;
}

type ApkWallState = 'idle' | 'downloading' | 'permission' | 'installing' | 'error';

type RuneUpdaterWindow = Window & {
  RuneNative?: {
    openAuthUrl?: (url: string) => void;
    downloadAndInstallApk?: (apkUrl: string) => void;
    installPendingApk?: () => void;
  };
};

function formatMb(bytes: number): string {
  if (!bytes || bytes <= 0) return '0 MB';
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

/**
 * Live OTA Update System:
 * - Android APK with a newer `nativeVersion` displays a calm full-screen In-App Update Wall
 *   that downloads & installs the APK directly inside Rune (NO GitHub web page!).
 * - Web/PWA shows a lightweight floating pill banner.
 */
export const UpdateBanner: React.FC = () => {
  const [updateKind, setUpdateKind] = useState<'none' | 'web' | 'native'>('none');
  const [remote, setRemote] = useState<OtaConfig | null>(null);
  const [dismissed, setDismissed] = useState(false);

  // In-app APK download/install state
  const [apkState, setApkState] = useState<ApkWallState>('idle');
  const [apkPercent, setApkPercent] = useState(0);
  const [apkBytes, setApkBytes] = useState<{done: number; total: number}>({done: 0, total: 0});
  const [apkMessage, setApkMessage] = useState('');

  useEffect(() => {
    const onProgress = (evt: Event) => {
      const d = (evt as CustomEvent<ApkProgressDetail>).detail;
      if (!d) return;
      setApkState(d.status);
      if (d.percent >= 0) setApkPercent(d.percent);
      setApkBytes({done: d.downloadedBytes || 0, total: d.totalBytes || 0});
      setApkMessage(d.message || '');
    };
    window.addEventListener('rune:apk-progress', onProgress);
    return () => window.removeEventListener('rune:apk-progress', onProgress);
  }, []);

  useEffect(() => {
    let active = true;

    const evaluateConfig = (data: OtaConfig | null) => {
      if (!active || !data) return;
      if (data.enabled === false) {
        setUpdateKind('none');
        return;
      }

      const isNative = isNativeCapacitorApp();
      const installedNative = isNative ? getInstalledNativeVersion() : '';
      if (isNative && data.nativeVersion && compareVersions(data.nativeVersion, installedNative) > 0) {
        setRemote(data);
        setUpdateKind('native');
        if (data.forceUpdate) setDismissed(false);
        return;
      }

      if (data.version && compareVersions(data.version, CURRENT_APP_VERSION) > 0) {
        setRemote(data);
        setUpdateKind('web');
        if (data.forceUpdate) setDismissed(false);
      }
    };

    const checkUpdates = async () => {
      if (supabase) {
        try {
          const {data: sessionData} = await supabase.auth.getSession();
          if (sessionData.session) {
            const {data} = await supabase
              .from('app_config')
              .select('value')
              .eq('key', 'ota_config')
              .maybeSingle();
            if (data?.value && typeof data.value === 'object') {
              const cfg = data.value as OtaConfig;
              if (cfg.enabled === false || cfg.version || cfg.nativeVersion) {
                evaluateConfig(cfg);
                if (cfg.enabled === false) return;
              }
            }
          }
        } catch {
          // Schema not applied or offline — fall through to /version.json
        }
      }

      try {
        const res = await fetch(`${VERSION_ENDPOINT}?t=${Date.now()}`, {cache: 'no-store'});
        if (!res.ok) return;
        const json = (await res.json()) as OtaConfig;
        evaluateConfig(json);
      } catch {
        // Offline — silently ignore
      }
    };

    void checkUpdates();
    const interval = window.setInterval(checkUpdates, 15 * 60 * 1000);

    if ('serviceWorker' in navigator) {
      navigator.serviceWorker
        .getRegistration()
        .then((reg) => {
          if (!reg) return;
          reg.addEventListener('updatefound', () => {
            const worker = reg.installing;
            if (!worker) return;
            worker.addEventListener('statechange', () => {
              if (worker.state === 'installed' && navigator.serviceWorker.controller && active) {
                setUpdateKind((cur) => (cur === 'native' ? cur : 'web'));
              }
            });
          });
        })
        .catch(() => {});
    }

    return () => {
      active = false;
      window.clearInterval(interval);
    };
  }, []);

  const isForced = Boolean(remote?.forceUpdate);

  const handleStartApkUpdate = () => {
    const directApk = resolveDirectApkUrl(remote);
    const win = window as RuneUpdaterWindow;

    // Native in-app updater (v1.2.3+ APK): downloads & launches system installer right inside Rune!
    if (typeof win.RuneNative?.downloadAndInstallApk === 'function') {
      setApkState('downloading');
      setApkPercent(0);
      setApkBytes({done: 0, total: 0});
      setApkMessage('Connecting…');
      win.RuneNative.downloadAndInstallApk(directApk);
      return;
    }

    // Legacy APK fallback (before v1.2.3 bridge): download the direct .apk binary instead of GitHub HTML
    if (typeof win.RuneNative?.openAuthUrl === 'function') {
      win.RuneNative.openAuthUrl(directApk);
      return;
    }
    window.location.href = directApk || remote?.releaseUrl || DEFAULT_RELEASE_URL;
  };

  const handleRetryInstall = () => {
    const win = window as RuneUpdaterWindow;
    if (typeof win.RuneNative?.installPendingApk === 'function') {
      win.RuneNative.installPendingApk();
      return;
    }
    handleStartApkUpdate();
  };

  const showNativeWall = updateKind === 'native' && (!dismissed || isForced);
  const showWebPill = updateKind === 'web' && (!dismissed || isForced);

  return (
    <>
      {/* ── Full-screen In-App APK Update Wall (never leaves Rune to GitHub!) ── */}
      <AnimatePresence>
        {showNativeWall && (
          <motion.div
            key="apk-update-wall"
            initial={{opacity: 0}}
            animate={{opacity: 1}}
            exit={{opacity: 0}}
            transition={{duration: 0.22}}
            className="fixed inset-0 z-[90] bg-[#F7F7F5] dark:bg-[#07070A] text-[#111113] dark:text-white flex flex-col justify-between px-6 pt-[max(2rem,env(safe-area-inset-top))] pb-[max(2rem,env(safe-area-inset-bottom))]"
            role="dialog"
            aria-modal="true"
            aria-label="Rune app update"
          >
            {/* Subtle top amber ambient wash */}
            <div
              aria-hidden="true"
              className="pointer-events-none fixed top-[-30px] left-1/2 -translate-x-1/2 w-[120vw] max-w-[520px] h-[200px]"
              style={{
                background:
                  'radial-gradient(ellipse 64% 72% at 50% 8%, rgba(255, 184, 0, 0.24) 0%, transparent 74%)',
              }}
            />

            <div className="relative z-10 flex items-center justify-end min-h-10">
              {!isForced && apkState === 'idle' && (
                <button
                  type="button"
                  onClick={() => setDismissed(true)}
                  aria-label="Later"
                  className="h-9 px-4 rounded-full bg-black/[0.06] dark:bg-white/[0.1] text-xs font-semibold cursor-pointer"
                >
                  Later
                </button>
              )}
            </div>

            <div className="relative z-10 max-w-[360px] w-full mx-auto flex flex-col items-center text-center">
              <div className="w-[82px] h-[82px] rounded-[24px] overflow-hidden shadow-[0_18px_44px_rgba(255,184,0,0.28)] mb-6">
                <img
                  src="/logo/rune-app-icon.png"
                  alt="rune"
                  className="w-full h-full object-contain"
                  draggable={false}
                />
              </div>

              <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-[#FFF6D6] dark:bg-[#2A220A] text-[#B45309] dark:text-[#FFB800] text-[11px] font-bold mb-3">
                {apkState === 'permission' ? (
                  <ShieldAlert className="w-3.5 h-3.5" />
                ) : apkState === 'installing' ? (
                  <CheckCircle2 className="w-3.5 h-3.5" />
                ) : (
                  <Download className="w-3.5 h-3.5" />
                )}
                Version {remote?.nativeVersion ?? ''}
              </span>

              <h1 className="font-display text-[30px] font-bold tracking-[-0.035em] leading-tight">
                {apkState === 'downloading'
                  ? 'Updating Rune…'
                  : apkState === 'permission'
                  ? 'One quick toggle'
                  : apkState === 'installing'
                  ? 'Ready to install'
                  : 'Update available'}
              </h1>

              <p className="mt-2.5 text-[14px] text-[#71717A] dark:text-white/55 leading-relaxed max-w-[32ch]">
                {apkState === 'permission'
                  ? apkMessage || 'Enable Allow from this source for Rune, then return to finish.'
                  : apkState === 'downloading'
                  ? apkBytes.total > 0
                    ? `${formatMb(apkBytes.done)} of ${formatMb(apkBytes.total)}`
                    : apkBytes.done > 0
                    ? `${formatMb(apkBytes.done)} downloaded`
                    : apkMessage || 'Downloading inside Rune…'
                  : remote?.notes || 'Performance, gestures, and stability improvements.'}
              </p>

              {/* Live progress bar */}
              {(apkState === 'downloading' || apkState === 'installing') && (
                <div className="w-full mt-7">
                  <div className="w-full h-2.5 rounded-full bg-black/[0.08] dark:bg-white/[0.1] overflow-hidden">
                    <motion.div
                      initial={false}
                      animate={{width: `${Math.max(4, apkState === 'installing' ? 100 : apkPercent)}%`}}
                      transition={{duration: 0.25, ease: 'easeOut'}}
                      className="h-full rounded-full bg-[#FFB800]"
                    />
                  </div>
                  <p className="mt-2 text-[12px] font-semibold text-[#71717A] dark:text-white/55 tabular-nums">
                    {apkState === 'installing' ? 'Opening Android installer…' : `${apkPercent}%`}
                  </p>
                </div>
              )}

              {apkState === 'error' && apkMessage && (
                <p className="mt-4 text-[12px] font-semibold text-rose-500 max-w-[32ch]" role="alert">
                  {apkMessage}
                </p>
              )}
            </div>

            <div className="relative z-10 max-w-[360px] w-full mx-auto flex flex-col gap-2.5">
              {apkState === 'permission' ? (
                <button
                  type="button"
                  onClick={handleRetryInstall}
                  className="w-full h-[54px] rounded-full bg-[#FFB800] hover:bg-[#FFC426] text-[#0A0A0C] text-[15px] font-bold inline-flex items-center justify-center gap-2 cursor-pointer active:scale-[0.98] transition-transform"
                >
                  <CheckCircle2 className="w-4 h-4" />
                  Install update now
                </button>
              ) : (
                <button
                  type="button"
                  disabled={apkState === 'downloading'}
                  onClick={handleStartApkUpdate}
                  className="w-full h-[54px] rounded-full bg-[#111113] text-white dark:bg-[#FFB800] dark:text-[#0A0A0C] text-[15px] font-bold inline-flex items-center justify-center gap-2 cursor-pointer disabled:opacity-65 active:scale-[0.98] transition-transform"
                >
                  {apkState === 'downloading' ? (
                    <>
                      <Loader2 className="w-4 h-4 animate-spin" />
                      Downloading {apkPercent > 0 ? `${apkPercent}%` : '…'}
                    </>
                  ) : (
                    <>
                      <Download className="w-4 h-4" />
                      {apkState === 'error'
                        ? 'Retry update'
                        : apkState === 'installing'
                        ? 'Open installer again'
                        : 'Update now'}
                    </>
                  )}
                </button>
              )}
              <p className="text-[11px] text-center text-[#71717A] dark:text-white/40">
                Downloads directly inside Rune · All data stays safe
              </p>
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* ── Lightweight floating pill for Web/PWA updates ── */}
      <AnimatePresence>
        {showWebPill && (
          <motion.div
            key="web-update-pill"
            initial={{y: -60, opacity: 0}}
            animate={{y: 0, opacity: 1}}
            exit={{y: -60, opacity: 0}}
            transition={{type: 'spring', stiffness: 380, damping: 32}}
            className="fixed top-[max(0.75rem,env(safe-area-inset-top))] left-1/2 -translate-x-1/2 z-[60] max-w-[92vw]"
          >
            <div className="rounded-full bg-[#111113] dark:bg-white text-white dark:text-[#0A0A0C] pl-4 pr-2 py-2 shadow-[0_14px_40px_rgba(0,0,0,0.28)] flex items-center gap-3 text-[12px] font-semibold">
              <span className="truncate">
                {remote?.version ? `Update v${remote.version} ready` : 'New update ready'}
              </span>
              <button
                type="button"
                onClick={() => void forceRefreshOtaBundle()}
                className="h-7 px-3 rounded-full bg-[#FFB800] text-[#0A0A0C] text-[11px] font-bold inline-flex items-center gap-1 cursor-pointer shrink-0"
              >
                <RefreshCw className="w-3 h-3" />
                Update
              </button>
              {!isForced && (
                <button
                  type="button"
                  onClick={() => setDismissed(true)}
                  aria-label="Dismiss update"
                  className="w-6 h-6 rounded-full hover:bg-white/15 dark:hover:bg-black/10 inline-flex items-center justify-center cursor-pointer shrink-0"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              )}
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </>
  );
};
