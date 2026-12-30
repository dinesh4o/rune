import React, {useEffect, useState} from 'react';
import {AnimatePresence, motion} from 'framer-motion';
import {Download, RefreshCw, X} from 'lucide-react';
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

type RuneUpdaterWindow = Window & {
  RuneNative?: {
    openAuthUrl?: (url: string) => void;
  };
};

/**
 * Live OTA Update System (Play-Protect safe):
 * - Web/UI/feature updates happen automatically over the air without touching the APK.
 * - Rare native APK updates display a clean full-screen Update Wall that launches the
 *   verified release download in Chrome Custom Tabs (no REQUEST_INSTALL_PACKAGES permission
 *   or dynamic in-app APK dropper code that triggers Play Protect warnings).
 */
export const UpdateBanner: React.FC = () => {
  const [updateKind, setUpdateKind] = useState<'none' | 'web' | 'native'>('none');
  const [remote, setRemote] = useState<OtaConfig | null>(null);
  const [dismissed, setDismissed] = useState(false);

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

  const handleOpenApkDownload = () => {
    const directApk = resolveDirectApkUrl(remote);
    const win = window as RuneUpdaterWindow;
    if (typeof win.RuneNative?.openAuthUrl === 'function') {
      win.RuneNative.openAuthUrl(directApk);
      return;
    }
    window.open(directApk || remote?.releaseUrl || DEFAULT_RELEASE_URL, '_blank', 'noopener,noreferrer');
  };

  const showNativeWall = updateKind === 'native' && (!dismissed || isForced);
  const showWebPill = updateKind === 'web' && (!dismissed || isForced);

  return (
    <>
      {/* ── Clean Update Wall (Play-Protect safe: opens verified download in Custom Tab) ── */}
      <AnimatePresence>
        {showNativeWall && (
          <motion.div
            key="apk-update-wall"
            initial={{opacity: 0}}
            animate={{opacity: 1}}
            exit={{opacity: 0}}
            transition={{duration: 0.2}}
            className="fixed inset-0 z-[90] bg-[#F7F7F5] dark:bg-[#07070A] text-[#111113] dark:text-white flex flex-col justify-between px-6 pt-[max(2rem,env(safe-area-inset-top))] pb-[max(2rem,env(safe-area-inset-bottom))]"
            role="dialog"
            aria-modal="true"
            aria-label="Rune app update"
          >
            <div
              aria-hidden="true"
              className="pointer-events-none fixed top-[-30px] left-1/2 -translate-x-1/2 w-[120vw] max-w-[520px] h-[200px]"
              style={{
                background:
                  'radial-gradient(ellipse 64% 72% at 50% 8%, rgba(255, 184, 0, 0.24) 0%, transparent 74%)',
              }}
            />

            <div className="relative z-10 flex items-center justify-end min-h-10">
              {!isForced && (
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
                <Download className="w-3.5 h-3.5" />
                Version {remote?.nativeVersion ?? ''}
              </span>

              <h1 className="font-display text-[30px] font-bold tracking-[-0.035em] leading-tight">
                Update available
              </h1>

              <p className="mt-2.5 text-[14px] text-[#71717A] dark:text-white/55 leading-relaxed max-w-[32ch]">
                {remote?.notes || 'Performance, security, and stability improvements.'}
              </p>
            </div>

            <div className="relative z-10 max-w-[360px] w-full mx-auto flex flex-col gap-2.5">
              <button
                type="button"
                onClick={handleOpenApkDownload}
                className="w-full h-[54px] rounded-full bg-[#111113] text-white dark:bg-[#FFB800] dark:text-[#0A0A0C] text-[15px] font-bold inline-flex items-center justify-center gap-2 cursor-pointer active:scale-[0.98] transition-transform"
              >
                <Download className="w-4 h-4" />
                Download update
              </button>
              <p className="text-[11px] text-center text-[#71717A] dark:text-white/40">
                Verified signed release · All data stays safe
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
