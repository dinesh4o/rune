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
  type OtaConfig,
} from '../utils/version';

/**
 * Live OTA Update Banner:
 * - Reads /version.json from Vercel (works offline/signed-out)
 * - Reads founder-controlled Supabase `app_config` (`key = 'ota_config'`) when signed in,
 *   allowing instant OTA rollout, notes, or force-update prompts from the Founder Console
 * - Also listens for Service Worker updates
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
      // 1. Check live Supabase Founder OTA config (takes precedence if newer / disabled / forced)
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

      // 2. Check static Vercel /version.json manifest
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

    // 3. Listen for Service Worker updates
    if ('serviceWorker' in navigator) {
      navigator.serviceWorker.getRegistration().then((reg) => {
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
      }).catch(() => {});
    }

    return () => {
      active = false;
      window.clearInterval(interval);
    };
  }, []);

  const isForced = Boolean(remote?.forceUpdate);

  const handleApply = () => {
    if (updateKind === 'native') {
      const targetUrl = remote?.releaseUrl || DEFAULT_RELEASE_URL;
      const win = window as Window & {RuneNative?: {openAuthUrl?: (url: string) => void}};
      if (typeof win.RuneNative?.openAuthUrl === 'function') {
        win.RuneNative.openAuthUrl(targetUrl);
        return;
      }
      window.open(targetUrl, '_blank', 'noopener,noreferrer');
      return;
    }
    void forceRefreshOtaBundle();
  };

  return (
    <AnimatePresence>
      {updateKind !== 'none' && (!dismissed || isForced) && (
        <motion.div
          initial={{y: -60, opacity: 0}}
          animate={{y: 0, opacity: 1}}
          exit={{y: -60, opacity: 0}}
          transition={{type: 'spring', stiffness: 380, damping: 32}}
          className="fixed top-[max(0.75rem,env(safe-area-inset-top))] left-1/2 -translate-x-1/2 z-[60] max-w-[92vw]"
        >
          <div className="rounded-full bg-[#111113] dark:bg-white text-white dark:text-[#0A0A0C] pl-4 pr-2 py-2 shadow-[0_14px_40px_rgba(0,0,0,0.28)] flex items-center gap-3 text-[12px] font-semibold">
            <span className="truncate">
              {updateKind === 'native'
                ? `Rune v${remote?.nativeVersion ?? ''} APK ready`
                : remote?.version
                ? `Update v${remote.version} ready`
                : 'New update ready'}
            </span>
            <button
              type="button"
              onClick={handleApply}
              className="h-7 px-3 rounded-full bg-[#FFB800] text-[#0A0A0C] text-[11px] font-bold inline-flex items-center gap-1 cursor-pointer shrink-0"
            >
              {updateKind === 'native' ? (
                <>
                  <Download className="w-3 h-3" />
                  Get APK
                </>
              ) : (
                <>
                  <RefreshCw className="w-3 h-3" />
                  Update
                </>
              )}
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
  );
};
