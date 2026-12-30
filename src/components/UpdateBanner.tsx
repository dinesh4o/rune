import React, {useEffect, useState} from 'react';
import {AnimatePresence, motion} from 'framer-motion';
import {Download, RefreshCw, X} from 'lucide-react';

const CURRENT_APP_VERSION = '1.0.1';
const VERSION_ENDPOINT = 'https://rune-expense-tracker.vercel.app/version.json';

interface RemoteVersion {
  version: string;
  nativeVersion?: string;
  notes?: string;
  releaseUrl?: string;
}

/**
 * Lightweight OTA Update Banner:
 * - Detects new web bundle deploys (via /version.json + Service Worker updates)
 * - Detects newer native APK releases from version.json -> GitHub Releases
 */
export const UpdateBanner: React.FC = () => {
  const [updateKind, setUpdateKind] = useState<'none' | 'web' | 'native'>('none');
  const [remote, setRemote] = useState<RemoteVersion | null>(null);
  const [dismissed, setDismissed] = useState(false);

  useEffect(() => {
    let active = true;

    // 1. Check remote version manifest for OTA / APK updates
    const checkVersion = async () => {
      try {
        const res = await fetch(`${VERSION_ENDPOINT}?t=${Date.now()}`, {cache: 'no-store'});
        if (!res.ok) return;
        const data = (await res.json()) as RemoteVersion;
        if (!active || !data?.version) return;

        const cap = (window as Window & {Capacitor?: {isNativePlatform?: () => boolean}}).Capacitor;
        const isNative = Boolean(cap?.isNativePlatform?.());

        if (isNative && data.nativeVersion && data.nativeVersion !== CURRENT_APP_VERSION) {
          setRemote(data);
          setUpdateKind('native');
          return;
        }

        if (data.version !== CURRENT_APP_VERSION) {
          setRemote(data);
          setUpdateKind('web');
        }
      } catch {
        // Offline — silently ignore
      }
    };

    void checkVersion();
    const interval = window.setInterval(checkVersion, 30 * 60 * 1000);

    // 2. Listen for PWA Service Worker updates
    if ('serviceWorker' in navigator) {
      navigator.serviceWorker.getRegistration().then((reg) => {
        if (!reg) return;
        reg.addEventListener('updatefound', () => {
          const worker = reg.installing;
          if (!worker) return;
          worker.addEventListener('statechange', () => {
            if (worker.state === 'installed' && navigator.serviceWorker.controller && active) {
              setUpdateKind('web');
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

  const handleApply = () => {
    if (updateKind === 'native' && remote?.releaseUrl) {
      window.open(remote.releaseUrl, '_blank', 'noopener,noreferrer');
      return;
    }
    window.location.reload();
  };

  return (
    <AnimatePresence>
      {updateKind !== 'none' && !dismissed && (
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
            <button
              type="button"
              onClick={() => setDismissed(true)}
              aria-label="Dismiss update"
              className="w-6 h-6 rounded-full hover:bg-white/15 dark:hover:bg-black/10 inline-flex items-center justify-center cursor-pointer shrink-0"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
        </motion.div>
      )}
    </AnimatePresence>
  );
};
