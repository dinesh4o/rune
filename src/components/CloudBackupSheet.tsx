import React, {useRef, useState} from 'react';
import {Check, Download, FileSpreadsheet, Loader2, ShieldCheck, Upload} from 'lucide-react';
import type {AppState} from '../types';
import {supabase} from '../lib/supabase';
import {parseBackupJson, transactionsToCsv} from '../utils/finance';
import {downloadTextFile} from '../utils/storage';
import {ModalSheet} from './ModalSheet';
import {ServiceLogo} from './ServiceLogo';

interface CloudBackupSheetProps {
  open: boolean;
  onClose: () => void;
  state: AppState;
  onRestoreState?: (next: AppState) => void;
  onNotify: (msg: string) => void;
}

const DRIVE_SCOPE = 'https://www.googleapis.com/auth/drive.file';
const BACKUP_META_KEY = 'rune-drive-backup-meta-v1';

interface DriveMeta {
  lastBackupAt?: string;
  fileName?: string;
}

function readDriveMeta(): DriveMeta {
  try {
    const raw = window.localStorage.getItem(BACKUP_META_KEY);
    return raw ? (JSON.parse(raw) as DriveMeta) : {};
  } catch {
    return {};
  }
}

function saveDriveMeta(meta: DriveMeta): void {
  try {
    window.localStorage.setItem(BACKUP_META_KEY, JSON.stringify(meta));
  } catch {
    // Ignore storage errors
  }
}

async function uploadJsonToGoogleDrive(accessToken: string, fileName: string, jsonContent: string): Promise<string> {
  const boundary = 'rune_drive_boundary_' + Date.now();
  const metadata = {
    name: fileName,
    mimeType: 'application/json',
    description: 'Rune Expense Tracker backup',
  };

  const body =
    `--${boundary}\r\n` +
    `Content-Type: application/json; charset=UTF-8\r\n\r\n` +
    `${JSON.stringify(metadata)}\r\n` +
    `--${boundary}\r\n` +
    `Content-Type: application/json\r\n\r\n` +
    `${jsonContent}\r\n` +
    `--${boundary}--`;

  const res = await fetch('https://www.googleapis.com/upload/drive/v3/files?uploadType=multipart&fields=id,name', {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${accessToken}`,
      'Content-Type': `multipart/related; boundary=${boundary}`,
    },
    body,
  });

  if (!res.ok) {
    const text = await res.text().catch(() => '');
    throw new Error(text || `Drive upload failed (${res.status})`);
  }

  const data = (await res.json()) as {name?: string};
  return data.name ?? fileName;
}

export const CloudBackupSheet: React.FC<CloudBackupSheetProps> = ({
  open,
  onClose,
  state,
  onRestoreState,
  onNotify,
}) => {
  const [driveBusy, setDriveBusy] = useState(false);
  const [driveMeta, setDriveMeta] = useState<DriveMeta>(() => readDriveMeta());
  const [driveError, setDriveError] = useState('');
  const restoreInputRef = useRef<HTMLInputElement>(null);

  const handleGoogleDriveBackup = async () => {
    setDriveError('');
    if (!supabase) {
      setDriveError('Supabase is not configured on this build.');
      return;
    }

    setDriveBusy(true);
    try {
      const {data: sessionData} = await supabase.auth.getSession();
      const providerToken = sessionData.session?.provider_token;

      if (!providerToken) {
        // Trigger Google OAuth consent screen with explicit Google Drive file permission
        const redirectBase =
          (typeof window !== 'undefined' &&
          (window as Window & {Capacitor?: {isNativePlatform?: () => boolean}}).Capacitor?.isNativePlatform?.()
            ? 'app.rune.tracker://auth/callback'
            : `${window.location.origin}/`);

        const {error} = await supabase.auth.signInWithOAuth({
          provider: 'google',
          options: {
            scopes: DRIVE_SCOPE,
            redirectTo: redirectBase,
            queryParams: {
              access_type: 'offline',
              prompt: 'consent',
            },
          },
        });

        if (error) {
          const msg = error.message.toLowerCase();
          if (msg.includes('provider') && (msg.includes('enabled') || msg.includes('supported'))) {
            setDriveError('Enable Google OAuth in Supabase Dashboard first, then tap Back up to Drive.');
          } else {
            setDriveError(error.message);
          }
          setDriveBusy(false);
        }
        return;
      }

      const fileName = `rune-backup-${new Date().toISOString().slice(0, 10)}.json`;
      const savedName = await uploadJsonToGoogleDrive(
        providerToken,
        fileName,
        JSON.stringify(state, null, 2),
      );
      const nextMeta: DriveMeta = {
        lastBackupAt: new Date().toLocaleString([], {
          day: '2-digit',
          month: 'short',
          hour: '2-digit',
          minute: '2-digit',
        }),
        fileName: savedName,
      };
      setDriveMeta(nextMeta);
      saveDriveMeta(nextMeta);
      onNotify(`Saved ${savedName} to Google Drive.`);
    } catch (err) {
      setDriveError(err instanceof Error ? err.message : 'Google Drive upload failed.');
    } finally {
      setDriveBusy(false);
    }
  };

  const handleDownloadJson = () => {
    downloadTextFile(
      `rune-backup-${new Date().toISOString().slice(0, 10)}.json`,
      JSON.stringify(state, null, 2),
      'application/json',
    );
    onNotify('JSON backup downloaded.');
  };

  const handleExportCsv = () => {
    downloadTextFile(
      `rune-transactions-${new Date().toISOString().slice(0, 10)}.csv`,
      transactionsToCsv(state.transactions, state.accounts),
      'text/csv;charset=utf-8',
    );
    onNotify('CSV exported.');
  };

  const handleRestoreFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const text = await file.text();
      const parsed = parseBackupJson(text);
      if (!parsed) {
        onNotify('Invalid backup JSON file.');
        return;
      }
      onRestoreState?.(parsed);
      onNotify('Backup restored successfully.');
      onClose();
    } catch {
      onNotify('Could not read backup file.');
    } finally {
      e.target.value = '';
    }
  };

  return (
    <ModalSheet open={open} onClose={onClose} title="Backup & export" maxWidthClass="max-w-[500px]">
      <div className="flex flex-col gap-4">
        {/* Google Drive backup card with REAL Google Drive logo & permission consent */}
        <section className="rounded-[24px] bg-[#F7F7F5] dark:bg-[#14141B] border border-black/[0.06] dark:border-white/[0.08] p-5 flex flex-col gap-4">
          <div className="flex items-start gap-3.5">
            <ServiceLogo name="Google Drive" size="lg" />
            <div className="min-w-0 flex-1">
              <h3 className="font-display text-[17px] font-bold text-[#111113] dark:text-white">
                Google Drive backup
              </h3>
              <p className="text-[12px] text-[#71717A] dark:text-[#9E9EA7] mt-0.5 leading-relaxed">
                Grants Rune permission to save only its own backup JSON file (`drive.file`). We never read your other Drive files.
              </p>
            </div>
          </div>

          {driveMeta.lastBackupAt && (
            <div className="rounded-2xl bg-emerald-500/10 border border-emerald-500/20 px-3.5 py-2 flex items-center gap-2 text-xs font-medium text-emerald-700 dark:text-emerald-300">
              <Check className="w-4 h-4 shrink-0" />
              <span className="truncate">
                Last backup: {driveMeta.lastBackupAt} ({driveMeta.fileName})
              </span>
            </div>
          )}

          {driveError && (
            <p className="text-xs font-medium text-rose-500 leading-snug" role="alert">
              {driveError}
            </p>
          )}

          <button
            type="button"
            disabled={driveBusy}
            onClick={handleGoogleDriveBackup}
            className="w-full h-11 rounded-full bg-[#111113] text-white dark:bg-[#FFB800] dark:text-[#0A0A0C] text-[13px] font-bold inline-flex items-center justify-center gap-2 cursor-pointer disabled:opacity-60"
          >
            {driveBusy ? (
              <>
                <Loader2 className="w-4 h-4 animate-spin" />
                Connecting to Drive…
              </>
            ) : (
              <>
                <ShieldCheck className="w-4 h-4" />
                {driveMeta.lastBackupAt ? 'Back up again to Drive' : 'Allow & back up to Google Drive'}
              </>
            )}
          </button>
        </section>

        {/* Real local backup & export actions */}
        <section className="rounded-[24px] bg-[#F7F7F5] dark:bg-[#14141B] border border-black/[0.06] dark:border-white/[0.08] divide-y divide-black/[0.06] dark:divide-white/[0.07] overflow-hidden">
          <button
            type="button"
            onClick={handleDownloadJson}
            className="w-full px-4 py-3.5 flex items-center gap-3 text-left hover:bg-black/[0.03] dark:hover:bg-white/[0.04] cursor-pointer"
          >
            <span className="w-9 h-9 rounded-xl bg-white dark:bg-[#1F1F28] inline-flex items-center justify-center shrink-0">
              <Download className="w-4 h-4 text-[#FFB800]" />
            </span>
            <div className="min-w-0 flex-1">
              <p className="text-[13px] font-semibold">Download JSON backup</p>
              <p className="text-[11px] text-[#71717A]">Full snapshot of cards, entries &amp; subscriptions</p>
            </div>
          </button>

          <button
            type="button"
            onClick={handleExportCsv}
            className="w-full px-4 py-3.5 flex items-center gap-3 text-left hover:bg-black/[0.03] dark:hover:bg-white/[0.04] cursor-pointer"
          >
            <span className="w-9 h-9 rounded-xl bg-white dark:bg-[#1F1F28] inline-flex items-center justify-center shrink-0">
              <FileSpreadsheet className="w-4 h-4 text-emerald-500" />
            </span>
            <div className="min-w-0 flex-1">
              <p className="text-[13px] font-semibold">Export transactions CSV</p>
              <p className="text-[11px] text-[#71717A]">Open in Excel, Google Sheets, or Numbers</p>
            </div>
          </button>

          <button
            type="button"
            onClick={() => restoreInputRef.current?.click()}
            className="w-full px-4 py-3.5 flex items-center gap-3 text-left hover:bg-black/[0.03] dark:hover:bg-white/[0.04] cursor-pointer"
          >
            <span className="w-9 h-9 rounded-xl bg-white dark:bg-[#1F1F28] inline-flex items-center justify-center shrink-0">
              <Upload className="w-4 h-4 text-[#71717A]" />
            </span>
            <div className="min-w-0 flex-1">
              <p className="text-[13px] font-semibold">Restore from JSON file</p>
              <p className="text-[11px] text-[#71717A]">Import a previously downloaded Rune backup</p>
            </div>
          </button>
          <input
            ref={restoreInputRef}
            type="file"
            accept="application/json,.json"
            onChange={handleRestoreFile}
            className="hidden"
          />
        </section>
      </div>
    </ModalSheet>
  );
};
