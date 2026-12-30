import React, {useState} from 'react';
import {motion} from 'framer-motion';
import {Bell, ChevronRight, Moon, Sun, Type} from 'lucide-react';
import {CURRENCIES} from '../data/categories';
import type {
  AppSettings,
  AppState,
  FontScale,
  NotificationPrefs,
  TabId,
  UserProfile,
} from '../types';
import {CurrencyWheelSheet} from '../components/CurrencyWheelSheet';
import {ServiceLogo} from '../components/ServiceLogo';

const FONT_SCALE_OPTIONS: Array<{id: FontScale; short: string; label: string}> = [
  {id: 'sm', short: 'S', label: 'Small'},
  {id: 'md', short: 'M', label: 'Default'},
  {id: 'lg', short: 'L', label: 'Large'},
  {id: 'xl', short: 'XL', label: 'Extra'},
];

interface SettingsViewProps {
  state: AppState;
  initialSection?: 'all' | 'notifications';
  onUpdateSettings: (patch: Partial<AppSettings>) => void;
  onUpdateNotifications: (patch: Partial<NotificationPrefs>) => void;
  onUpdateProfile?: (patch: Partial<UserProfile>) => void;
  onRestoreState?: (next: AppState) => void;
  onResetDemo?: () => void;
  onDeleteAccount?: () => void;
  onNavigate?: (tab: TabId) => void;
  onOpenCloudBackup: () => void;
  onNotify: (msg: string) => void;
  isInstallable?: boolean;
  isInstalled?: boolean;
  isIOS?: boolean;
  onInstall?: () => Promise<boolean>;
}

export const SettingsView: React.FC<SettingsViewProps> = ({
  state,
  initialSection = 'all',
  onUpdateSettings,
  onUpdateNotifications,
  onOpenCloudBackup,
  onNotify,
}) => {
  const [currencyOpen, setCurrencyOpen] = useState(false);
  const notif = state.settings.notifications;
  const isDark = state.settings.theme === 'dark';
  const currencyMeta = CURRENCIES[state.settings.currency];

  const renderToggleRow = (
    title: string,
    desc: string,
    checked: boolean,
    onToggle: () => void,
  ) => (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      onClick={onToggle}
      className="w-full px-5 py-3.5 flex items-center justify-between gap-4 text-left hover:bg-black/[0.02] dark:hover:bg-white/[0.03] transition-colors cursor-pointer"
    >
      <div className="min-w-0">
        <p className="text-[14px] font-semibold text-[#111113] dark:text-white">{title}</p>
        <p className="text-[12px] text-[#71717A] dark:text-[#9E9EA7] mt-0.5">{desc}</p>
      </div>
      <span
        className={`w-11 h-6 rounded-full p-0.5 shrink-0 transition-colors flex items-center ${
          checked ? 'bg-[#FFB800] justify-end' : 'bg-[#DCDBD3] dark:bg-[#32323C] justify-start'
        }`}
      >
        <span className="w-5 h-5 rounded-full bg-white shadow-xs" />
      </span>
    </button>
  );

  return (
    <div className="flex flex-col gap-5 pb-8 max-w-[680px] mx-auto w-full animate-view-in">
      <header className="pt-1">
        <h1 className="font-display text-[28px] font-bold tracking-[-0.03em] leading-none text-[#111113] dark:text-white">
          {initialSection === 'notifications' ? 'Notifications' : 'Settings'}
        </h1>
        <p className="text-[13px] text-[#71717A] dark:text-[#8E8E98] mt-1">
          {initialSection === 'notifications'
            ? 'Alerts for renewals, budgets, and family activity.'
            : 'Theme, currency, alerts, and backup.'}
        </p>
      </header>

      {/* Theme Toggle */}
      {initialSection === 'all' && (
        <section className="rounded-[24px] bg-white dark:bg-[#111116] border border-black/[0.06] dark:border-white/[0.07] overflow-hidden">
          <button
            type="button"
            role="switch"
            aria-checked={isDark}
            onClick={() => onUpdateSettings({theme: isDark ? 'light' : 'dark'})}
            className="w-full px-5 py-4 flex items-center justify-between gap-4 text-left hover:bg-black/[0.02] dark:hover:bg-white/[0.03] transition-colors cursor-pointer"
          >
            <div className="flex items-center gap-3 min-w-0">
              <span className="w-9 h-9 rounded-xl bg-[#FFF6D6] text-[#B45309] dark:bg-[#2A220A] dark:text-[#FFB800] inline-flex items-center justify-center shrink-0">
                {isDark ? <Moon className="w-4 h-4" /> : <Sun className="w-4 h-4" />}
              </span>
              <div className="min-w-0">
                <p className="text-[14px] font-semibold text-[#111113] dark:text-white">Theme</p>
                <p className="text-[12px] text-[#71717A] dark:text-[#9E9EA7] mt-0.5 truncate">
                  {isDark ? 'Obsidian dark mode' : 'Warm light mode'}
                </p>
              </div>
            </div>
            <span
              className={`w-11 h-6 rounded-full p-0.5 shrink-0 transition-colors flex items-center ${
                isDark ? 'bg-[#FFB800] justify-end' : 'bg-[#DCDBD3] justify-start'
              }`}
            >
              <span className="w-5 h-5 rounded-full bg-white shadow-xs" />
            </span>
          </button>
        </section>
      )}

      {/* Text Size */}
      {initialSection === 'all' && (() => {
        const currentScale: FontScale = state.settings.fontScale ?? 'md';
        const currentLabel = FONT_SCALE_OPTIONS.find((o) => o.id === currentScale)?.label ?? 'Default';
        return (
          <section className="rounded-[24px] bg-white dark:bg-[#111116] border border-black/[0.06] dark:border-white/[0.07] px-5 py-4 flex flex-col gap-3.5">
            <div className="flex items-center justify-between gap-3">
              <div className="flex items-center gap-3 min-w-0">
                <span className="w-9 h-9 rounded-xl bg-black/[0.05] dark:bg-white/[0.08] text-[#111113] dark:text-[#FFB800] inline-flex items-center justify-center shrink-0">
                  <Type className="w-4 h-4" />
                </span>
                <div className="min-w-0">
                  <p className="text-[14px] font-semibold text-[#111113] dark:text-white">Text size</p>
                  <p className="text-[12px] text-[#71717A] dark:text-[#9E9EA7] mt-0.5 truncate">
                    {currentLabel} · Scales across the whole app
                  </p>
                </div>
              </div>
              <span className="text-[12px] font-bold text-[#71717A] dark:text-[#9E9EA7] shrink-0 tabular-nums">
                Aa
              </span>
            </div>

            <div className="relative grid grid-cols-4 p-1 rounded-full bg-black/[0.05] dark:bg-white/[0.07]">
              {FONT_SCALE_OPTIONS.map((opt) => {
                const active = currentScale === opt.id;
                return (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => {
                      onUpdateSettings({fontScale: opt.id});
                      onNotify(`Text size: ${opt.label}`);
                    }}
                    className={`relative z-10 h-9 rounded-full text-[13px] font-bold transition-colors cursor-pointer ${
                      active
                        ? 'text-[#0A0A0C]'
                        : 'text-[#52525B] dark:text-white/60 hover:text-[#111113] dark:hover:text-white'
                    }`}
                  >
                    {active && (
                      <motion.span
                        layoutId="settings-font-scale-pill"
                        transition={{type: 'spring', stiffness: 460, damping: 32}}
                        className="absolute inset-0 rounded-full bg-[#FFB800]"
                      />
                    )}
                    <span className="relative z-10">{opt.short}</span>
                  </button>
                );
              })}
            </div>

            <div className="rounded-2xl bg-[#F7F7F5] dark:bg-[#0B0B0F] px-3.5 py-2.5 flex items-center justify-between gap-2">
              <div className="min-w-0">
                <p className="text-[13px] font-semibold text-[#111113] dark:text-white truncate">
                  Coffee with Sam
                </p>
                <p className="text-[11px] text-[#71717A] dark:text-[#8E8E98]">Today · 10:24 AM</p>
              </div>
              <span className="text-[13px] font-bold text-[#111113] dark:text-white tabular-nums shrink-0">
                -{currencyMeta.symbol}240
              </span>
            </div>
          </section>
        );
      })()}

      {/* Currency row — pops semicircular momentum wheel from bottom */}
      {initialSection === 'all' && (
        <section className="rounded-[24px] bg-white dark:bg-[#111116] border border-black/[0.06] dark:border-white/[0.07] overflow-hidden">
          <button
            type="button"
            onClick={() => setCurrencyOpen(true)}
            className="w-full px-5 py-4 flex items-center justify-between gap-4 text-left hover:bg-black/[0.02] dark:hover:bg-white/[0.03] transition-colors cursor-pointer"
          >
            <div className="flex items-center gap-3 min-w-0">
              <span className="w-9 h-9 rounded-xl bg-black/[0.05] dark:bg-white/[0.08] font-display text-[16px] font-bold text-[#111113] dark:text-[#FFB800] inline-flex items-center justify-center shrink-0">
                {currencyMeta.symbol}
              </span>
              <div className="min-w-0">
                <p className="text-[14px] font-semibold text-[#111113] dark:text-white">Currency</p>
                <p className="text-[12px] text-[#71717A] dark:text-[#9E9EA7] mt-0.5 truncate">
                  {currencyMeta.label} · {state.settings.currency}
                </p>
              </div>
            </div>
            <ChevronRight className="w-4 h-4 text-[#71717A] shrink-0" />
          </button>
        </section>
      )}

      {/* Notifications */}
      <section className="rounded-[24px] bg-white dark:bg-[#111116] border border-black/[0.06] dark:border-white/[0.07] overflow-hidden divide-y divide-black/[0.05] dark:divide-white/[0.06]">
        <div className="px-5 py-3.5 flex items-center gap-2">
          <Bell className="w-4 h-4 text-[#FFB800]" />
          <h2 className="font-display text-[15px] font-bold text-[#111113] dark:text-white">
            Notifications
          </h2>
        </div>
        {renderToggleRow(
          'Renewal reminders',
          `Notify ${notif.reminderLeadDays} days before subscriptions bill.`,
          notif.renewalReminders,
          () => onUpdateNotifications({renewalReminders: !notif.renewalReminders}),
        )}
        {renderToggleRow(
          'Budget alerts',
          'Highlight when spending nears your monthly cap.',
          notif.budgetAlerts,
          () => onUpdateNotifications({budgetAlerts: !notif.budgetAlerts}),
        )}
        {renderToggleRow(
          'Family activity',
          'Show updates when family members add expenses.',
          notif.familyActivity,
          () => onUpdateNotifications({familyActivity: !notif.familyActivity}),
        )}
        {initialSection === 'notifications' && (
          <div className="px-5 py-3.5 flex items-center justify-between gap-3">
            <span className="text-[14px] font-semibold text-[#111113] dark:text-white">
              Lead time
            </span>
            <div className="inline-flex p-0.5 rounded-full bg-black/[0.05] dark:bg-white/[0.07]">
              {[1, 3, 7].map((days) => {
                const active = notif.reminderLeadDays === days;
                return (
                  <button
                    key={days}
                    type="button"
                    onClick={() => onUpdateNotifications({reminderLeadDays: days})}
                    className={`h-7 px-3 rounded-full text-[12px] font-semibold transition-colors cursor-pointer ${
                      active
                        ? 'bg-[#FFB800] text-[#0A0A0C]'
                        : 'text-[#71717A] dark:text-[#9E9EA7]'
                    }`}
                  >
                    {days}d
                  </button>
                );
              })}
            </div>
          </div>
        )}
      </section>

      {/* Google Drive & Cloud Backup */}
      {initialSection === 'all' && (
        <button
          type="button"
          onClick={onOpenCloudBackup}
          className="w-full rounded-[24px] bg-white dark:bg-[#111116] border border-black/[0.06] dark:border-white/[0.07] hover:border-[#FFB800]/50 p-4 flex items-center gap-3.5 text-left transition-all active:scale-[0.99] cursor-pointer"
        >
          <ServiceLogo name="Google Drive" size="md" />
          <div className="min-w-0 flex-1">
            <p className="font-display text-[15px] font-bold text-[#111113] dark:text-white truncate">
              Cloud Backup
            </p>
            <p className="text-[12px] text-[#71717A] dark:text-[#9E9EA7] truncate mt-0.5">
              Google Drive backup, CSV export &amp; JSON restore
            </p>
          </div>
          <span className="h-8 px-3.5 rounded-full bg-[#FFB800] text-[#0A0A0C] text-[12px] font-bold shrink-0 inline-flex items-center">
            Open
          </span>
        </button>
      )}

      <CurrencyWheelSheet
        open={currencyOpen}
        value={state.settings.currency}
        onClose={() => setCurrencyOpen(false)}
        onSelect={(code) => {
          onUpdateSettings({currency: code});
          onNotify(`Currency set to ${CURRENCIES[code].label} (${code}).`);
        }}
      />
    </div>
  );
};
