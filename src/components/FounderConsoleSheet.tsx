import React, {useCallback, useEffect, useState} from 'react';
import {AnimatePresence, motion} from 'framer-motion';
import {
  Check,
  CloudUpload,
  Crown,
  Loader2,
  RefreshCw,
  Search,
  Shield,
  Sparkles,
  Trash2,
  Users,
  X,
} from 'lucide-react';
import type {PlanTier} from '../types';
import {supabase} from '../lib/supabase';
import {signInWithGoogle} from '../services/supabaseSync';
import {
  CURRENT_APP_VERSION,
  CURRENT_NATIVE_VERSION,
  DEFAULT_RELEASE_URL,
  VERSION_ENDPOINT,
  forceRefreshOtaBundle,
  isNativeCapacitorApp,
  type OtaConfig,
} from '../utils/version';

export const FOUNDER_EMAIL = 'contactx2savesd@gmail.com';

export function isFounderEmail(email?: string | null): boolean {
  return Boolean(email && email.trim().toLowerCase() === FOUNDER_EMAIL);
}

interface AdminUserRow {
  id: string;
  name: string;
  email: string;
  plan: PlanTier;
  role: string;
  email_verified: boolean;
  onboarding_complete: boolean;
  tx_count: number;
  account_count: number;
  created_at: string;
}

interface AuditEntry {
  id: string;
  actor_email: string;
  action: string;
  details: Record<string, unknown>;
  created_at: string;
}

interface FounderConsoleSheetProps {
  open: boolean;
  currentEmail?: string;
  currentPlan: PlanTier;
  onClose: () => void;
  onChangeLocalPlan: (plan: PlanTier) => void;
  onPurgeLocalSeed: () => void;
  onNotify: (msg: string) => void;
}

/**
 * Hidden Founder Console — NO public /admin route exists!
 * Gated strictly by real Google OAuth identity (contactx2savesd@gmail.com)
 * and enforced server-side via public.is_founder() RLS & RPC checks in Supabase.
 */
export const FounderConsoleSheet: React.FC<FounderConsoleSheetProps> = ({
  open,
  currentEmail,
  currentPlan,
  onClose,
  onChangeLocalPlan,
  onPurgeLocalSeed,
  onNotify,
}) => {
  const [tab, setTab] = useState<'users' | 'ota' | 'tools' | 'audit'>('users');
  const [verifiedEmail, setVerifiedEmail] = useState<string | null>(null);
  const [checkingAuth, setCheckingAuth] = useState(true);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [users, setUsers] = useState<AdminUserRow[]>([]);
  const [audit, setAudit] = useState<AuditEntry[]>([]);
  const [search, setSearch] = useState('');
  const [savingId, setSavingId] = useState<string | null>(null);
  const [bannerText, setBannerText] = useState('');

  // OTA Rollout state
  const [otaVersion, setOtaVersion] = useState(CURRENT_APP_VERSION);
  const [otaNativeVersion, setOtaNativeVersion] = useState(CURRENT_NATIVE_VERSION);
  const [otaReleaseUrl, setOtaReleaseUrl] = useState(DEFAULT_RELEASE_URL);
  const [otaNotes, setOtaNotes] = useState('');
  const [otaEnabled, setOtaEnabled] = useState(true);
  const [otaForceUpdate, setOtaForceUpdate] = useState(false);
  const [otaSaving, setOtaSaving] = useState(false);
  const [otaChecking, setOtaChecking] = useState(false);
  const [liveManifest, setLiveManifest] = useState<OtaConfig | null>(null);
  const [otaMetaText, setOtaMetaText] = useState('');

  const checkFounderSession = useCallback(async () => {
    setCheckingAuth(true);
    setError('');
    if (!supabase) {
      setVerifiedEmail(null);
      setCheckingAuth(false);
      return;
    }
    const {data} = await supabase.auth.getUser();
    const email = data.user?.email?.toLowerCase() ?? null;
    setVerifiedEmail(email);
    setCheckingAuth(false);
  }, []);

  const fetchLiveManifest = useCallback(async () => {
    setOtaChecking(true);
    try {
      const res = await fetch(`${VERSION_ENDPOINT}?t=${Date.now()}`, {cache: 'no-store'});
      if (res.ok) {
        const json = (await res.json()) as OtaConfig;
        setLiveManifest(json);
      }
    } catch {
      // Offline
    } finally {
      setOtaChecking(false);
    }
  }, []);

  const loadData = useCallback(async () => {
    if (!supabase || !isFounderEmail(verifiedEmail)) return;
    setLoading(true);
    setError('');
    try {
      const [usersRes, auditRes, cfgRes, otaRes] = await Promise.all([
        supabase.rpc('admin_list_users'),
        supabase.from('admin_audit_log').select('*').order('created_at', {ascending: false}).limit(25),
        supabase.from('app_config').select('value').eq('key', 'announcement').maybeSingle(),
        supabase.from('app_config').select('value').eq('key', 'ota_config').maybeSingle(),
      ]);

      if (usersRes.error) {
        setError('Run supabase/admin_setup.sql in Supabase SQL Editor to enable live founder controls.');
      } else {
        setUsers((usersRes.data as AdminUserRow[]) ?? []);
      }

      if (auditRes.data) {
        setAudit(auditRes.data as AuditEntry[]);
      }

      if (cfgRes.data?.value && typeof cfgRes.data.value === 'object') {
        const txt = (cfgRes.data.value as {text?: string}).text;
        if (typeof txt === 'string') setBannerText(txt);
      }

      if (otaRes.data?.value && typeof otaRes.data.value === 'object') {
        const cfg = otaRes.data.value as OtaConfig;
        if (cfg.version) setOtaVersion(cfg.version);
        if (cfg.nativeVersion) setOtaNativeVersion(cfg.nativeVersion);
        if (cfg.releaseUrl) setOtaReleaseUrl(cfg.releaseUrl);
        if (typeof cfg.notes === 'string') setOtaNotes(cfg.notes);
        if (typeof cfg.enabled === 'boolean') setOtaEnabled(cfg.enabled);
        if (typeof cfg.forceUpdate === 'boolean') setOtaForceUpdate(cfg.forceUpdate);
        if (cfg.updatedAt) {
          setOtaMetaText(`Last pushed ${cfg.updatedAt.slice(0, 16).replace('T', ' ')}`);
        }
      }
    } catch {
      setError('Could not load founder dashboard data.');
    } finally {
      setLoading(false);
    }
  }, [verifiedEmail]);

  useEffect(() => {
    if (!open) return;
    void checkFounderSession();
    void fetchLiveManifest();
  }, [open, checkFounderSession, fetchLiveManifest]);

  useEffect(() => {
    if (open && isFounderEmail(verifiedEmail)) {
      void loadData();
    }
  }, [open, verifiedEmail, loadData]);

  const handleUpdateTier = async (user: AdminUserRow, nextPlan: PlanTier) => {
    if (!supabase) return;
    setSavingId(user.id);
    const {error: err} = await supabase.rpc('admin_update_user', {
      target_id: user.id,
      new_plan: nextPlan,
    });
    setSavingId(null);
    if (err) {
      onNotify(err.message);
      return;
    }
    setUsers((prev) => prev.map((u) => (u.id === user.id ? {...u, plan: nextPlan} : u)));
    if (user.email.toLowerCase() === currentEmail?.toLowerCase()) {
      onChangeLocalPlan(nextPlan);
    }
    onNotify(`Updated ${user.email} to ${nextPlan === 'pro' ? 'Individual' : nextPlan}.`);
  };

  const handleToggleOnboarding = async (user: AdminUserRow) => {
    if (!supabase) return;
    setSavingId(user.id);
    const nextVal = !user.onboarding_complete;
    const {error: err} = await supabase.rpc('admin_update_user', {
      target_id: user.id,
      new_onboarding: nextVal,
    });
    setSavingId(null);
    if (err) {
      onNotify(err.message);
      return;
    }
    setUsers((prev) => prev.map((u) => (u.id === user.id ? {...u, onboarding_complete: nextVal} : u)));
    onNotify(`Onboarding ${nextVal ? 'completed' : 'reset'} for ${user.email}.`);
  };

  const handlePublishOta = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!supabase) return;
    setOtaSaving(true);
    const nowIso = new Date().toISOString();
    const payload: OtaConfig = {
      version: otaVersion.trim() || CURRENT_APP_VERSION,
      nativeVersion: otaNativeVersion.trim() || CURRENT_NATIVE_VERSION,
      releaseUrl: otaReleaseUrl.trim() || DEFAULT_RELEASE_URL,
      notes: otaNotes.trim(),
      enabled: otaEnabled,
      forceUpdate: otaForceUpdate,
      updatedAt: nowIso,
      updatedBy: verifiedEmail ?? FOUNDER_EMAIL,
    };

    const {error: err} = await supabase.from('app_config').upsert({
      key: 'ota_config',
      value: payload,
      updated_at: nowIso,
    });
    setOtaSaving(false);

    if (err) {
      onNotify(err.message);
      return;
    }

    // Best-effort audit log entry
    void supabase.from('admin_audit_log').insert({
      actor_email: verifiedEmail ?? FOUNDER_EMAIL,
      action: 'publish_ota_config',
      details: payload as unknown as Record<string, unknown>,
    });

    setOtaMetaText(`Last pushed ${nowIso.slice(0, 16).replace('T', ' ')}`);
    onNotify(`OTA config published (v${payload.version}).`);
    void loadData();
  };

  const handlePurgeAllLegacy = async () => {
    onPurgeLocalSeed();
    if (supabase && isFounderEmail(verifiedEmail)) {
      const {data, error: err} = await supabase.rpc('admin_purge_legacy_seed');
      if (err) {
        onNotify('Local cleared (DB RPC pending admin_setup.sql)');
      } else {
        const res = data as {transactions?: number; accounts?: number};
        onNotify(`Purged ${res?.accounts ?? 0} cards & ${res?.transactions ?? 0} seeded entries.`);
        void loadData();
      }
    } else {
      onNotify('Local hardcoded seed data purged.');
    }
  };

  const handleSaveAnnouncement = async () => {
    if (!supabase) return;
    const {error: err} = await supabase.from('app_config').upsert({
      key: 'announcement',
      value: {text: bannerText.trim(), updatedAt: new Date().toISOString()},
    });
    if (err) {
      onNotify(err.message);
      return;
    }
    onNotify('Announcement saved.');
  };

  const isAuthorized = isFounderEmail(verifiedEmail);
  const filtered = users.filter((u) => {
    const q = search.trim().toLowerCase();
    if (!q) return true;
    return u.email.toLowerCase().includes(q) || u.name.toLowerCase().includes(q);
  });

  const stats = {
    total: users.length,
    free: users.filter((u) => u.plan === 'free').length,
    pro: users.filter((u) => u.plan === 'pro').length,
    family: users.filter((u) => u.plan === 'family').length,
  };

  return (
    <AnimatePresence>
      {open && (
        <div
          className="fixed inset-0 z-[70] flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
          aria-label="Founder Console"
        >
          <motion.div
            initial={{opacity: 0}}
            animate={{opacity: 1}}
            exit={{opacity: 0}}
            onClick={onClose}
            className="absolute inset-0 bg-black/65 backdrop-blur-md"
          />

          <motion.div
            initial={{opacity: 0, scale: 0.96, y: 12}}
            animate={{opacity: 1, scale: 1, y: 0}}
            exit={{opacity: 0, scale: 0.96, y: 12}}
            transition={{type: 'spring', stiffness: 360, damping: 32}}
            className="relative z-10 w-full max-w-[820px] max-h-[88dvh] rounded-[28px] bg-[#F7F7F5] dark:bg-[#0B0B0F] text-[#111113] dark:text-white border border-black/[0.08] dark:border-white/[0.12] shadow-[0_32px_100px_rgba(0,0,0,0.45)] flex flex-col overflow-hidden"
          >
            {/* Header */}
            <header className="px-6 py-4 border-b border-black/[0.06] dark:border-white/[0.08] flex items-center justify-between gap-3 shrink-0">
              <div className="flex items-center gap-3">
                <span className="w-9 h-9 rounded-xl bg-[#FFB800] text-[#0A0A0C] inline-flex items-center justify-center">
                  <Shield className="w-4 h-4" />
                </span>
                <div>
                  <h2 className="font-display text-[18px] font-bold leading-none">
                    Founder Console
                  </h2>
                  <p className="text-[11px] text-[#71717A] dark:text-white/50 mt-0.5">
                    Server-verified access · {FOUNDER_EMAIL}
                  </p>
                </div>
              </div>
              <div className="flex items-center gap-2">
                {isAuthorized && (
                  <button
                    type="button"
                    onClick={() => {
                      void loadData();
                      void fetchLiveManifest();
                    }}
                    aria-label="Refresh"
                    className="w-9 h-9 rounded-full bg-black/[0.05] dark:bg-white/[0.08] inline-flex items-center justify-center cursor-pointer"
                  >
                    <RefreshCw className={`w-4 h-4 ${loading || otaChecking ? 'animate-spin' : ''}`} />
                  </button>
                )}
                <button
                  type="button"
                  onClick={onClose}
                  aria-label="Close"
                  className="w-9 h-9 rounded-full bg-black/[0.05] dark:bg-white/[0.08] inline-flex items-center justify-center cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
            </header>

            <div className="flex-1 min-h-0 overflow-y-auto p-6">
              {checkingAuth ? (
                <div className="py-16 flex items-center justify-center">
                  <Loader2 className="w-6 h-6 animate-spin text-[#FFB800]" />
                </div>
              ) : !isAuthorized ? (
                <div className="py-12 max-w-[380px] mx-auto flex flex-col items-center text-center gap-4">
                  <span className="w-14 h-14 rounded-2xl bg-[#FFF6D6] dark:bg-[#2A220A] text-[#B45309] dark:text-[#FFB800] inline-flex items-center justify-center">
                    <Crown className="w-7 h-7" />
                  </span>
                  <h3 className="font-display text-2xl font-bold">Founder sign-in required</h3>
                  <p className="text-sm text-[#71717A] dark:text-white/55">
                    Sign in with Google using <strong>{FOUNDER_EMAIL}</strong> to unlock founder operations.
                  </p>
                  <button
                    type="button"
                    onClick={() => void signInWithGoogle()}
                    className="w-full h-12 rounded-full bg-[#FFB800] hover:bg-[#FFC426] text-[#0A0A0C] text-sm font-bold cursor-pointer transition-colors"
                  >
                    Verify with Google OAuth
                  </button>
                </div>
              ) : (
                <div className="flex flex-col gap-5">
                  {/* KPI strip */}
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                    {[
                      {label: 'Total users', value: stats.total},
                      {label: 'Free', value: stats.free},
                      {label: 'Individual', value: stats.pro},
                      {label: 'Family', value: stats.family},
                    ].map((kpi) => (
                      <div
                        key={kpi.label}
                        className="rounded-2xl bg-white dark:bg-[#14141A] border border-black/[0.05] dark:border-white/[0.07] p-4"
                      >
                        <p className="text-[11px] font-semibold text-[#71717A]">{kpi.label}</p>
                        <p className="font-display text-2xl font-bold tabular-nums mt-1">{kpi.value}</p>
                      </div>
                    ))}
                  </div>

                  {/* Section pills */}
                  <div className="inline-flex p-1 rounded-full bg-black/[0.05] dark:bg-white/[0.08] self-start overflow-x-auto max-w-full no-scrollbar">
                    {(
                      [
                        {id: 'users', label: 'Users & Tiers', icon: Users},
                        {id: 'ota', label: 'OTA Updates', icon: CloudUpload},
                        {id: 'tools', label: 'Data & Config', icon: Sparkles},
                        {id: 'audit', label: 'Audit Log', icon: Check},
                      ] as const
                    ).map((item) => {
                      const Icon = item.icon;
                      const active = tab === item.id;
                      return (
                        <button
                          key={item.id}
                          type="button"
                          onClick={() => setTab(item.id)}
                          className={`h-8 px-4 rounded-full text-xs font-bold inline-flex items-center gap-1.5 whitespace-nowrap cursor-pointer transition-colors ${
                            active
                              ? 'bg-[#FFB800] text-[#0A0A0C]'
                              : 'text-[#71717A] dark:text-white/60'
                          }`}
                        >
                          <Icon className="w-3.5 h-3.5" />
                          {item.label}
                        </button>
                      );
                    })}
                  </div>

                  {error && (
                    <div className="rounded-2xl bg-amber-500/12 border border-amber-500/25 px-4 py-3 text-xs font-medium text-amber-800 dark:text-amber-200">
                      {error}
                    </div>
                  )}

                  {tab === 'users' && (
                    <div className="flex flex-col gap-3">
                      <div className="relative">
                        <Search className="w-4 h-4 text-[#71717A] absolute left-3.5 top-1/2 -translate-y-1/2" />
                        <input
                          type="text"
                          value={search}
                          onChange={(e) => setSearch(e.target.value)}
                          placeholder="Search user by name or email…"
                          className="w-full h-10 pl-10 pr-4 rounded-full bg-white dark:bg-[#14141A] border border-black/[0.06] dark:border-white/[0.08] text-sm focus:outline-none focus:ring-2 focus:ring-[#FFB800]"
                        />
                      </div>

                      <div className="flex flex-col gap-2">
                        {filtered.length === 0 ? (
                          <p className="text-sm text-[#71717A] text-center py-8">
                            {loading ? 'Loading users…' : 'No users found yet.'}
                          </p>
                        ) : (
                          filtered.map((u) => (
                            <div
                              key={u.id}
                              className="rounded-2xl bg-white dark:bg-[#14141A] border border-black/[0.05] dark:border-white/[0.07] p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                            >
                              <div className="min-w-0">
                                <p className="text-sm font-bold truncate">{u.name}</p>
                                <p className="text-xs text-[#71717A] truncate">{u.email}</p>
                                <p className="text-[11px] text-[#71717A] mt-1 tabular-nums">
                                  {u.account_count} cards · {u.tx_count} entries · Onboarding:{' '}
                                  {u.onboarding_complete ? 'done' : 'pending'}
                                </p>
                              </div>

                              <div className="flex items-center gap-2 flex-wrap shrink-0">
                                {(['free', 'pro', 'family'] as const).map((tier) => {
                                  const active = u.plan === tier;
                                  return (
                                    <button
                                      key={tier}
                                      type="button"
                                      disabled={savingId === u.id}
                                      onClick={() => void handleUpdateTier(u, tier)}
                                      className={`h-7 px-3 rounded-full text-[11px] font-bold cursor-pointer transition-colors ${
                                        active
                                          ? 'bg-[#FFB800] text-[#0A0A0C]'
                                          : 'bg-black/[0.05] dark:bg-white/[0.08] text-[#71717A]'
                                      }`}
                                    >
                                      {tier === 'pro' ? 'Individual' : tier === 'family' ? 'Family' : 'Free'}
                                    </button>
                                  );
                                })}
                                <button
                                  type="button"
                                  disabled={savingId === u.id}
                                  onClick={() => void handleToggleOnboarding(u)}
                                  className="h-7 px-2.5 rounded-full bg-black/[0.05] dark:bg-white/[0.08] text-[11px] font-semibold cursor-pointer"
                                >
                                  {u.onboarding_complete ? 'Reset OB' : 'Mark OB'}
                                </button>
                              </div>
                            </div>
                          ))
                        )}
                      </div>
                    </div>
                  )}

                  {tab === 'ota' && (
                    <div className="flex flex-col gap-4">
                      {/* Live Status Strip */}
                      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                        <div className="rounded-2xl bg-white dark:bg-[#14141A] border border-black/[0.05] dark:border-white/[0.07] p-4">
                          <p className="text-[11px] font-semibold text-[#71717A]">This device build</p>
                          <p className="font-display text-xl font-bold tabular-nums mt-1">
                            v{CURRENT_APP_VERSION}
                          </p>
                          <p className="text-[11px] text-[#71717A] mt-0.5">
                            {isNativeCapacitorApp() ? 'Android APK (OTA)' : 'Web / PWA'}
                          </p>
                        </div>

                        <div className="rounded-2xl bg-white dark:bg-[#14141A] border border-black/[0.05] dark:border-white/[0.07] p-4">
                          <p className="text-[11px] font-semibold text-[#71717A]">Live Vercel manifest</p>
                          <p className="font-display text-xl font-bold tabular-nums mt-1">
                            {liveManifest?.version ? `v${liveManifest.version}` : '—'}
                          </p>
                          <p className="text-[11px] text-[#71717A] mt-0.5">
                            Native: v{liveManifest?.nativeVersion ?? '—'}
                          </p>
                        </div>

                        <div className="rounded-2xl bg-white dark:bg-[#14141A] border border-black/[0.05] dark:border-white/[0.07] p-4 flex flex-col justify-between gap-2">
                          <p className="text-[11px] font-semibold text-[#71717A]">Device cache</p>
                          <button
                            type="button"
                            onClick={() => void forceRefreshOtaBundle()}
                            className="h-9 px-3.5 rounded-full bg-[#111113] dark:bg-white text-white dark:text-[#0A0A0C] text-[12px] font-bold inline-flex items-center justify-center gap-1.5 cursor-pointer"
                          >
                            <RefreshCw className="w-3.5 h-3.5" />
                            Force reload latest
                          </button>
                        </div>
                      </div>

                      {/* Remote OTA Push Form (persisted to Supabase app_config.ota_config) */}
                      <form
                        onSubmit={handlePublishOta}
                        className="rounded-2xl bg-white dark:bg-[#14141A] border border-black/[0.05] dark:border-white/[0.07] p-5 flex flex-col gap-4"
                      >
                        <div className="flex items-center justify-between gap-2 flex-wrap">
                          <div>
                            <h3 className="font-display text-[16px] font-bold">
                              Remote OTA Update Control
                            </h3>
                            <p className="text-xs text-[#71717A] mt-0.5">
                              Pushes live update prompts to all web &amp; APK users via Supabase.
                            </p>
                          </div>
                          {otaMetaText && (
                            <span className="text-[11px] font-medium text-[#71717A] tabular-nums">
                              {otaMetaText}
                            </span>
                          )}
                        </div>

                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                          <label className="block">
                            <span className="text-[11px] font-semibold text-[#71717A]">Target Web / OTA Version</span>
                            <input
                              type="text"
                              value={otaVersion}
                              onChange={(e) => setOtaVersion(e.target.value)}
                              placeholder="1.2.0"
                              className="mt-1 w-full h-10 px-4 rounded-xl bg-black/[0.04] dark:bg-white/[0.07] text-sm font-mono focus:outline-none focus:ring-2 focus:ring-[#FFB800]"
                            />
                          </label>
                          <label className="block">
                            <span className="text-[11px] font-semibold text-[#71717A]">Target Android APK Version</span>
                            <input
                              type="text"
                              value={otaNativeVersion}
                              onChange={(e) => setOtaNativeVersion(e.target.value)}
                              placeholder="1.2.0"
                              className="mt-1 w-full h-10 px-4 rounded-xl bg-black/[0.04] dark:bg-white/[0.07] text-sm font-mono focus:outline-none focus:ring-2 focus:ring-[#FFB800]"
                            />
                          </label>
                        </div>

                        <label className="block">
                          <span className="text-[11px] font-semibold text-[#71717A]">APK Download / Release URL</span>
                          <input
                            type="url"
                            value={otaReleaseUrl}
                            onChange={(e) => setOtaReleaseUrl(e.target.value)}
                            placeholder="https://github.com/dinesh4o/rune/releases/latest"
                            className="mt-1 w-full h-10 px-4 rounded-xl bg-black/[0.04] dark:bg-white/[0.07] text-sm focus:outline-none focus:ring-2 focus:ring-[#FFB800]"
                          />
                        </label>

                        <label className="block">
                          <span className="text-[11px] font-semibold text-[#71717A]">Release Notes</span>
                          <input
                            type="text"
                            value={otaNotes}
                            onChange={(e) => setOtaNotes(e.target.value)}
                            placeholder="Bug fixes and performance improvements…"
                            className="mt-1 w-full h-10 px-4 rounded-xl bg-black/[0.04] dark:bg-white/[0.07] text-sm focus:outline-none focus:ring-2 focus:ring-[#FFB800]"
                          />
                        </label>

                        <div className="flex flex-col sm:flex-row gap-3 pt-1">
                          <button
                            type="button"
                            role="switch"
                            aria-checked={otaEnabled}
                            onClick={() => setOtaEnabled((v) => !v)}
                            className="flex-1 px-4 py-3 rounded-2xl bg-black/[0.03] dark:bg-white/[0.05] flex items-center justify-between gap-3 text-left cursor-pointer"
                          >
                            <div>
                              <p className="text-[13px] font-bold">OTA Banner Enabled</p>
                              <p className="text-[11px] text-[#71717A]">Show update prompt to users</p>
                            </div>
                            <span
                              className={`w-10 h-6 rounded-full p-0.5 flex items-center transition-colors shrink-0 ${
                                otaEnabled ? 'bg-[#FFB800] justify-end' : 'bg-black/15 dark:bg-white/20 justify-start'
                              }`}
                            >
                              <span className="w-5 h-5 rounded-full bg-white shadow-xs" />
                            </span>
                          </button>

                          <button
                            type="button"
                            role="switch"
                            aria-checked={otaForceUpdate}
                            onClick={() => setOtaForceUpdate((v) => !v)}
                            className="flex-1 px-4 py-3 rounded-2xl bg-black/[0.03] dark:bg-white/[0.05] flex items-center justify-between gap-3 text-left cursor-pointer"
                          >
                            <div>
                              <p className="text-[13px] font-bold">Force Update</p>
                              <p className="text-[11px] text-[#71717A]">Hide dismiss button on banner</p>
                            </div>
                            <span
                              className={`w-10 h-6 rounded-full p-0.5 flex items-center transition-colors shrink-0 ${
                                otaForceUpdate ? 'bg-rose-500 justify-end' : 'bg-black/15 dark:bg-white/20 justify-start'
                              }`}
                            >
                              <span className="w-5 h-5 rounded-full bg-white shadow-xs" />
                            </span>
                          </button>
                        </div>

                        <div className="flex items-center justify-end gap-2 pt-1">
                          <button
                            type="submit"
                            disabled={otaSaving}
                            className="h-10 px-6 rounded-full bg-[#FFB800] hover:bg-[#FFC426] text-[#0A0A0C] text-[13px] font-bold inline-flex items-center gap-2 cursor-pointer disabled:opacity-60 transition-colors"
                          >
                            {otaSaving ? (
                              <Loader2 className="w-4 h-4 animate-spin" />
                            ) : (
                              <CloudUpload className="w-4 h-4" />
                            )}
                            Publish OTA config
                          </button>
                        </div>
                      </form>
                    </div>
                  )}

                  {tab === 'tools' && (
                    <div className="flex flex-col gap-4">
                      {/* Founder quick self-tier switcher */}
                      <section className="rounded-2xl bg-white dark:bg-[#14141A] border border-black/[0.05] dark:border-white/[0.07] p-4 flex items-center justify-between gap-3 flex-wrap">
                        <div>
                          <p className="text-sm font-bold">Your active founder tier</p>
                          <p className="text-xs text-[#71717A]">Instantly test any tier on your account</p>
                        </div>
                        <div className="flex items-center gap-1.5">
                          {(['free', 'pro', 'family'] as const).map((tier) => (
                            <button
                              key={tier}
                              type="button"
                              onClick={() => onChangeLocalPlan(tier)}
                              className={`h-8 px-3.5 rounded-full text-xs font-bold cursor-pointer ${
                                currentPlan === tier
                                  ? 'bg-[#FFB800] text-[#0A0A0C]'
                                  : 'bg-black/[0.05] dark:bg-white/[0.08] text-[#71717A]'
                              }`}
                            >
                              {tier === 'pro' ? 'Individual' : tier === 'family' ? 'Family' : 'Free'}
                            </button>
                          ))}
                        </div>
                      </section>

                      {/* Global announcement banner */}
                      <section className="rounded-2xl bg-white dark:bg-[#14141A] border border-black/[0.05] dark:border-white/[0.07] p-4 flex flex-col gap-2.5">
                        <p className="text-sm font-bold">Global app announcement</p>
                        <div className="flex gap-2">
                          <input
                            type="text"
                            value={bannerText}
                            onChange={(e) => setBannerText(e.target.value)}
                            placeholder="Optional message shown to users…"
                            className="flex-1 h-10 px-4 rounded-full bg-black/[0.04] dark:bg-white/[0.07] text-sm focus:outline-none"
                          />
                          <button
                            type="button"
                            onClick={() => void handleSaveAnnouncement()}
                            className="h-10 px-5 rounded-full bg-[#FFB800] text-[#0A0A0C] text-xs font-bold cursor-pointer"
                          >
                            Save
                          </button>
                        </div>
                      </section>

                      {/* One-click legacy seed cleanup */}
                      <section className="rounded-2xl bg-rose-500/8 border border-rose-500/20 p-4 flex items-center justify-between gap-3 flex-wrap">
                        <div>
                          <p className="text-sm font-bold text-rose-600 dark:text-rose-400">
                            Purge legacy hardcoded seed data
                          </p>
                          <p className="text-xs text-[#71717A] dark:text-white/60">
                            Deletes any `acc-everyday`, `acc-travel`, `acc-savings`, `acc-cash`, demo entries &amp; old household names.
                          </p>
                        </div>
                        <button
                          type="button"
                          onClick={() => void handlePurgeAllLegacy()}
                          className="h-9 px-4 rounded-full bg-rose-500 text-white text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                          Purge now
                        </button>
                      </section>
                    </div>
                  )}

                  {tab === 'audit' && (
                    <div className="flex flex-col gap-2">
                      {audit.length === 0 ? (
                        <p className="text-sm text-[#71717A] text-center py-8">No admin actions logged yet.</p>
                      ) : (
                        audit.map((entry) => (
                          <div
                            key={entry.id}
                            className="rounded-2xl bg-white dark:bg-[#14141A] border border-black/[0.05] dark:border-white/[0.07] px-4 py-3 text-xs"
                          >
                            <div className="flex items-center justify-between gap-2">
                              <span className="font-bold">{entry.action}</span>
                              <span className="text-[#71717A] tabular-nums">
                                {entry.created_at.slice(0, 16).replace('T', ' ')}
                              </span>
                            </div>
                            <p className="text-[#71717A] mt-0.5">{entry.actor_email}</p>
                          </div>
                        ))
                      )}
                    </div>
                  )}
                </div>
              )}
            </div>
          </motion.div>
        </div>
      )}
    </AnimatePresence>
  );
};
