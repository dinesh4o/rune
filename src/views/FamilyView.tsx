import React, {useMemo, useState} from 'react';
import {motion} from 'framer-motion';
import {
  Check,
  Copy,
  Crown,
  Link2,
  Lock,
  Pencil,
  Plus,
  Target,
  Trash2,
  Users,
} from 'lucide-react';
import type {
  AppSettings,
  FamilyInvite,
  FamilyMember,
  FamilyWorkspace,
  PlanTier,
  SavingsGoal,
  Subscription,
  Transaction,
} from '../types';
import {
  formatCurrency,
  getCurrentMonthKey,
  getTodayISO,
  splitCurrencyParts,
} from '../utils/finance';
import {
  getMemberColor,
  getMemberInitials,
} from '../utils/familyHelpers';
import {ModalSheet} from '../components/ModalSheet';
import {ServiceLogo} from '../components/ServiceLogo';
import {BRAND_TONES} from '../data/categories';

interface FamilyViewProps {
  family: FamilyWorkspace;
  subscriptions: Subscription[];
  transactions: Transaction[];
  settings: AppSettings;
  currentPlan?: PlanTier;
  onUpdateFamily: (updater: (prev: FamilyWorkspace) => FamilyWorkspace) => void;
  onSelectTransaction?: (tx: Transaction) => void;
  onLogFamilyExpense?: (payload: Omit<Transaction, 'id'>) => void;
  onNotify: (msg: string) => void;
  onOpenSubscriptions: () => void;
  onOpenPlans?: () => void;
}

const MAX_SEATS = 6;

export const FamilyView: React.FC<FamilyViewProps> = ({
  family,
  subscriptions,
  transactions,
  settings,
  currentPlan = 'free',
  onUpdateFamily,
  onNotify,
  onOpenSubscriptions,
  onOpenPlans,
}) => {
  const [previewUnlocked, setPreviewUnlocked] = useState(false);
  const [editingHeader, setEditingHeader] = useState(false);
  const [nameDraft, setNameDraft] = useState(family.name);
  const [budgetDraft, setBudgetDraft] = useState(String(family.monthlyBudget));

  const [inviteEmail, setInviteEmail] = useState('');
  const [copiedCode, setCopiedCode] = useState(false);

  const [showGoalForm, setShowGoalForm] = useState(false);
  const [goalName, setGoalName] = useState('');
  const [goalTarget, setGoalTarget] = useState('');
  const [goalDate, setGoalDate] = useState('');

  const monthKey = getCurrentMonthKey();
  const sharedSubs = subscriptions.filter((s) => s.sharedWithFamily);

  // Live per-member spend calculated directly from transactions (shown cleanly on seats & bar)
  const memberRows = useMemo(() => {
    return family.members.map((m, idx) => {
      const txSum = transactions
        .filter(
          (t) =>
            t.type === 'expense' &&
            t.date.startsWith(monthKey) &&
            (t.memberId ?? family.members[0]?.id) === m.id,
        )
        .reduce((sum, t) => sum + t.amount, 0);
      return {
        member: m,
        firstName: m.name.split(/\s+/)[0] || m.name,
        initials: getMemberInitials(m.name),
        spend: Math.round(txSum * 100) / 100,
        color: getMemberColor(idx),
      };
    });
  }, [family.members, transactions, monthKey]);

  const cumulativeSpend = useMemo(
    () => Math.round(memberRows.reduce((sum, r) => sum + r.spend, 0) * 100) / 100,
    [memberRows],
  );
  const spendParts = splitCurrencyParts(cumulativeSpend, settings.currency);
  const budgetPct =
    family.monthlyBudget > 0
      ? Math.min(100, Math.round((cumulativeSpend / family.monthlyBudget) * 100))
      : 0;
  const overCap = family.monthlyBudget > 0 && cumulativeSpend > family.monthlyBudget;
  const remaining = family.monthlyBudget - cumulativeSpend;

  const isLocked = currentPlan !== 'family' && !previewUnlocked;
  const publicOrigin =
    (import.meta.env.VITE_PUBLIC_SITE_URL as string | undefined)?.trim().replace(/\/+$/, '') ||
    'https://rune-expense-tracker.vercel.app';
  const inviteLink = `${publicOrigin}/?join=${encodeURIComponent(family.inviteCode)}`;
  const seatsLeft = Math.max(0, MAX_SEATS - family.members.length);

  const handleSaveHeader = (e: React.FormEvent) => {
    e.preventDefault();
    const cleanName = nameDraft.trim() || family.name;
    const cleanBudget = Number(budgetDraft);
    onUpdateFamily((prev) => ({
      ...prev,
      name: cleanName,
      monthlyBudget:
        Number.isFinite(cleanBudget) && cleanBudget > 0
          ? Math.round(cleanBudget)
          : prev.monthlyBudget,
    }));
    setEditingHeader(false);
    onNotify('Family updated.');
  };

  const handleCopyInvite = async () => {
    try {
      await navigator.clipboard.writeText(inviteLink);
      setCopiedCode(true);
      onNotify('Family invite link copied.');
      window.setTimeout(() => setCopiedCode(false), 2000);
    } catch {
      onNotify(`Invite code: ${family.inviteCode}`);
    }
  };

  const handleSendInvite = (e: React.FormEvent) => {
    e.preventDefault();
    if (seatsLeft <= 0) {
      onNotify(`All ${MAX_SEATS} family seats are filled.`);
      return;
    }
    const email = inviteEmail.trim().toLowerCase();
    if (!email || !email.includes('@')) {
      onNotify('Enter a valid email address.');
      return;
    }
    const newInvite: FamilyInvite = {
      id: `inv-${Date.now().toString(36)}`,
      email,
      role: 'Member',
      sentAt: getTodayISO(),
      status: 'pending',
    };
    onUpdateFamily((prev) => ({...prev, invites: [newInvite, ...prev.invites]}));
    setInviteEmail('');
    onNotify(`Invite saved locally for ${email}.`);
  };

  const handleAcceptInvite = (inv: FamilyInvite) => {
    if (seatsLeft <= 0) {
      onNotify(`All ${MAX_SEATS} family seats are filled.`);
      return;
    }
    const inferredName = inv.email.split('@')[0].replace(/[._-]/g, ' ');
    const prettyName = inferredName
      .split(' ')
      .filter(Boolean)
      .map((s) => s[0].toUpperCase() + s.slice(1))
      .join(' ');
    const newMember: FamilyMember = {
      id: `mem-${Date.now().toString(36)}`,
      name: prettyName || 'Family Member',
      email: inv.email,
      role: 'Member',
      monthlyContribution: 0,
      monthlySpend: 0,
      sharePersonal: false,
    };
    onUpdateFamily((prev) => ({
      ...prev,
      members: [...prev.members, newMember],
      invites: prev.invites.filter((i) => i.id !== inv.id),
    }));
    onNotify(`${prettyName || inv.email} joined your family.`);
  };

  const handleRevokeInvite = (id: string) => {
    onUpdateFamily((prev) => ({...prev, invites: prev.invites.filter((i) => i.id !== id)}));
    onNotify('Invite revoked.');
  };

  const handleRemoveMember = (member: FamilyMember) => {
    onUpdateFamily((prev) => ({
      ...prev,
      members: prev.members.filter((m) => m.id !== member.id),
    }));
    onNotify(`${member.name.split(/\s+/)[0]} removed from family.`);
  };

  const handleAddGoal = (e: React.FormEvent) => {
    e.preventDefault();
    const target = Number(goalTarget);
    if (!goalName.trim() || !Number.isFinite(target) || target <= 0) {
      onNotify('Enter a goal name and target.');
      return;
    }
    const goal: SavingsGoal = {
      id: `goal-${Date.now().toString(36)}`,
      name: goalName.trim(),
      target: Math.round(target),
      saved: 0,
      targetDate: goalDate || new Date(Date.now() + 90 * 86400000).toISOString().slice(0, 10),
    };
    onUpdateFamily((prev) => ({...prev, goals: [...prev.goals, goal]}));
    setGoalName('');
    setGoalTarget('');
    setGoalDate('');
    setShowGoalForm(false);
    onNotify(`${goal.name} added.`);
  };

  const handleContributeGoal = (goalId: string, amount: number) => {
    onUpdateFamily((prev) => ({
      ...prev,
      goals: prev.goals.map((g) =>
        g.id === goalId ? {...g, saved: Math.min(g.target, g.saved + amount)} : g,
      ),
    }));
    onNotify(`Added ${formatCurrency(amount, settings.currency)} to goal.`);
  };

  // ── CLEAN THEME-SYNCED UPGRADE PAYWALL ──
  if (isLocked) {
    return (
      <div className="max-w-[500px] mx-auto py-8 flex flex-col items-center text-center animate-view-in">
        <span className="w-14 h-14 rounded-[20px] bg-[#FFB800]/18 text-[#B45309] dark:text-[#FFB800] inline-flex items-center justify-center mb-4">
          <Crown className="w-7 h-7" />
        </span>

        <span className="h-6 px-3 rounded-full bg-black/[0.05] dark:bg-white/[0.08] text-[10px] font-bold uppercase tracking-[0.08em] text-[#B45309] dark:text-[#FFB800] inline-flex items-center gap-1.5 mb-3">
          <Lock className="w-3 h-3" />
          Family Plan
        </span>

        <h1 className="font-display text-[30px] font-bold tracking-[-0.03em] leading-tight text-[#111113] dark:text-white">
          One shared ledger for your family
        </h1>
        <p className="mt-2.5 text-[14px] text-[#71717A] dark:text-[#8E8E98] max-w-[36ch] leading-relaxed">
          Invite up to {MAX_SEATS} members. Everyone&apos;s spending syncs straight into History with clear attribution.
        </p>

        <div className="mt-6 w-full rounded-[24px] bg-black/[0.035] dark:bg-white/[0.05] p-4 flex items-center justify-between gap-3">
          <div className="flex items-center -space-x-2">
            {memberRows.slice(0, 3).map((row) => (
              <span
                key={row.member.id}
                className="w-9 h-9 rounded-full text-[11px] font-bold inline-flex items-center justify-center ring-2 ring-[#F7F7F5] dark:ring-[#07070A]"
                style={{backgroundColor: row.color, color: '#0A0A0C'}}
              >
                {row.initials}
              </span>
            ))}
            <span className="w-9 h-9 rounded-full bg-black/[0.08] dark:bg-white/[0.12] text-[#111113] dark:text-white text-[11px] font-bold inline-flex items-center justify-center ring-2 ring-[#F7F7F5] dark:ring-[#07070A]">
              +{Math.max(0, MAX_SEATS - Math.min(3, memberRows.length))}
            </span>
          </div>
          <div className="text-right">
            <p className="text-[11px] font-medium text-[#71717A] dark:text-[#8E8E98]">
              This month
            </p>
            <p className="font-display text-[18px] font-bold tabular-nums text-[#111113] dark:text-white">
              {formatCurrency(cumulativeSpend, settings.currency)}
            </p>
          </div>
        </div>

        <motion.button
          type="button"
          whileTap={{scale: 0.96}}
          onClick={() => onOpenPlans?.()}
          className="mt-6 w-full h-12 rounded-full bg-[#FFB800] hover:bg-[#FFC426] text-[#0A0A0C] text-[15px] font-bold cursor-pointer transition-colors"
        >
          View Family Plans
        </motion.button>

        <button
          type="button"
          onClick={() => setPreviewUnlocked(true)}
          className="mt-3 text-xs font-semibold text-[#71717A] dark:text-[#8E8E98] hover:text-[#111113] dark:hover:text-white underline underline-offset-4 cursor-pointer"
        >
          Preview family seats
        </button>

        <p className="mt-5 text-[11px] text-[#71717A]/80 dark:text-[#6E6E78]">
          Local preview mode — no payment is charged.
        </p>
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-6 pb-8 max-w-[680px] mx-auto w-full animate-view-in">
      {/* ── HEADER ── */}
      <header className="flex items-center justify-between gap-3 pt-1">
        <div className="min-w-0">
          <div className="flex items-center gap-2">
            <h1 className="font-display text-[28px] font-bold tracking-[-0.03em] leading-none text-[#111113] dark:text-white truncate">
              {family.name}
            </h1>
            {currentPlan === 'family' && (
              <span className="h-5 px-2 rounded-full bg-[#FFB800]/18 text-[#B45309] dark:text-[#FFB800] text-[10px] font-bold uppercase tracking-[0.04em] inline-flex items-center shrink-0">
                Active
              </span>
            )}
          </div>
          <p className="text-[13px] text-[#71717A] dark:text-[#8E8E98] mt-1">
            {family.members.length} of {MAX_SEATS} seats used · View all entries in History
          </p>
        </div>

        <motion.button
          type="button"
          whileTap={{scale: 0.94}}
          onClick={() => {
            setNameDraft(family.name);
            setBudgetDraft(String(family.monthlyBudget));
            setEditingHeader(true);
          }}
          aria-label="Edit family"
          className="h-9 px-3.5 rounded-full bg-black/[0.045] dark:bg-white/[0.08] text-[12px] font-semibold text-[#111113] dark:text-white inline-flex items-center gap-1.5 shrink-0 cursor-pointer"
        >
          <Pencil className="w-3.5 h-3.5" />
          Edit
        </motion.button>
      </header>

      {/* ── CUMULATIVE FAMILY SPEND SUMMARY ── */}
      <section className="flex flex-col gap-3">
        <div className="flex items-end justify-between gap-3">
          <div>
            <p className="text-[13px] font-medium text-[#71717A] dark:text-[#8E8E98]">
              Cumulative family spend
            </p>
            <div className="mt-1 font-display font-bold tracking-[-0.04em] leading-none tabular-nums flex items-baseline">
              <span className="text-[38px] sm:text-[42px] text-[#111113] dark:text-white">
                {spendParts.symbol}
                {spendParts.whole}
              </span>
              {spendParts.decimals && (
                <span className="text-[24px] sm:text-[28px] font-semibold text-black/28 dark:text-white/35">
                  {spendParts.decimals}
                </span>
              )}
            </div>
          </div>

          <span
            className={`text-[12px] font-semibold tabular-nums pb-1 ${
              overCap ? 'text-rose-500' : 'text-[#71717A] dark:text-[#8E8E98]'
            }`}
          >
            {overCap
              ? `Over ${formatCurrency(Math.abs(remaining), settings.currency)}`
              : `${budgetPct}% of ${formatCurrency(family.monthlyBudget, settings.currency)}`}
          </span>
        </div>

        <div className="h-2.5 w-full rounded-full bg-black/[0.065] dark:bg-white/[0.09] overflow-hidden flex">
          {memberRows.map((row) => {
            const pct =
              family.monthlyBudget > 0
                ? Math.min(100, (row.spend / family.monthlyBudget) * 100)
                : 0;
            if (pct <= 0) return null;
            return (
              <motion.div
                key={row.member.id}
                initial={{width: 0}}
                animate={{width: `${pct}%`}}
                transition={{type: 'spring', stiffness: 180, damping: 24}}
                className="h-full"
                style={{backgroundColor: row.color}}
              />
            );
          })}
        </div>

        <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-[12px] tabular-nums">
          {memberRows.map((row) => (
            <span
              key={row.member.id}
              className="inline-flex items-center gap-1.5 text-[#71717A] dark:text-[#8E8E98]"
            >
              <span
                className="w-2 h-2 rounded-full shrink-0"
                style={{backgroundColor: row.color}}
              />
              <span>{row.firstName}</span>
              <strong className="text-[#111113] dark:text-white font-semibold">
                {formatCurrency(row.spend, settings.currency)}
              </strong>
            </span>
          ))}
        </div>
      </section>

      {/* ── MEMBER SEATS (Equal access — no role management!) ── */}
      <section className="rounded-[26px] bg-black/[0.03] dark:bg-white/[0.04] p-5 flex flex-col gap-4">
        <div className="flex items-center justify-between">
          <h2 className="font-display text-[17px] font-bold tracking-[-0.02em] flex items-center gap-2 text-[#111113] dark:text-white">
            <Users className="w-4 h-4 text-[#FFB800]" />
            Member seats
          </h2>
          <span className="text-[12px] font-semibold text-[#71717A] dark:text-[#8E8E98] tabular-nums">
            {family.members.length} / {MAX_SEATS}
          </span>
        </div>

        <div className="divide-y divide-black/[0.05] dark:divide-white/[0.06]">
          {memberRows.map((row, idx) => (
            <div key={row.member.id} className="py-3 first:pt-0 flex items-center gap-3">
              <div
                className="w-10 h-10 rounded-full text-[12px] font-bold inline-flex items-center justify-center shrink-0 text-[#0A0A0C]"
                style={{backgroundColor: row.color}}
              >
                {row.initials}
              </div>
              <div className="min-w-0 flex-1">
                <p className="text-[14px] font-semibold text-[#111113] dark:text-white truncate">
                  {row.member.name}
                </p>
                <p className="text-[12px] text-[#71717A] dark:text-[#8E8E98] truncate">
                  {row.member.email}
                </p>
              </div>
              <div className="flex items-center gap-2 shrink-0">
                <span className="text-[13px] font-semibold tabular-nums text-[#111113] dark:text-white">
                  {formatCurrency(row.spend, settings.currency)}
                </span>
                {idx > 0 && (
                  <button
                    type="button"
                    onClick={() => handleRemoveMember(row.member)}
                    aria-label={`Remove ${row.member.name}`}
                    className="w-7 h-7 rounded-full hover:bg-rose-500/12 text-[#71717A] hover:text-rose-500 inline-flex items-center justify-center cursor-pointer transition-colors"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                )}
              </div>
            </div>
          ))}

          {/* Visual empty seats */}
          {seatsLeft > 0 && (
            <div className="pt-3 flex items-center gap-2">
              <div className="flex items-center gap-1.5">
                {Array.from({length: seatsLeft}).map((_, i) => (
                  <span
                    key={i}
                    className="w-8 h-8 rounded-full border border-dashed border-black/15 dark:border-white/20 inline-flex items-center justify-center text-[11px] text-[#71717A] dark:text-white/40"
                    aria-hidden="true"
                  >
                    +
                  </span>
                ))}
              </div>
              <span className="text-[12px] text-[#71717A] dark:text-[#8E8E98]">
                {seatsLeft} {seatsLeft === 1 ? 'seat' : 'seats'} open
              </span>
            </div>
          )}
        </div>

        {/* Invite link + email invite (no role selector!) */}
        <div className="pt-3 border-t border-black/[0.06] dark:border-white/[0.07] flex flex-col gap-2.5">
          <div className="rounded-full bg-white dark:bg-[#14141B] border border-black/[0.06] dark:border-white/[0.08] pl-3.5 pr-1.5 py-1.5 flex items-center gap-2">
            <Link2 className="w-4 h-4 text-[#71717A] shrink-0" />
            <span className="text-[12px] font-mono truncate flex-1 text-[#111113] dark:text-white/90">
              {inviteLink}
            </span>
            <button
              type="button"
              onClick={handleCopyInvite}
              className="h-8 px-3 rounded-full bg-[#111113] dark:bg-white text-white dark:text-[#0A0A0C] text-[12px] font-semibold inline-flex items-center gap-1 cursor-pointer shrink-0"
            >
              {copiedCode ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
              {copiedCode ? 'Copied' : 'Copy'}
            </button>
          </div>

          <form onSubmit={handleSendInvite} className="flex gap-2">
            <input
              type="email"
              value={inviteEmail}
              onChange={(e) => setInviteEmail(e.target.value)}
              placeholder={seatsLeft > 0 ? 'Invite by email' : 'All 6 seats filled'}
              disabled={seatsLeft <= 0}
              aria-label="Family member email"
              className="flex-1 min-w-0 h-10 px-4 rounded-full bg-white dark:bg-[#14141B] border border-black/[0.06] dark:border-white/[0.08] text-[13px] text-[#111113] dark:text-white disabled:opacity-50 focus:outline-none focus:border-[#FFB800]"
            />
            <button
              type="submit"
              disabled={seatsLeft <= 0}
              className="h-10 px-4 rounded-full bg-[#FFB800] text-[#0A0A0C] text-[12px] font-bold shrink-0 cursor-pointer disabled:opacity-45"
            >
              Invite
            </button>
          </form>

          {family.invites.length > 0 && (
            <div className="pt-1 flex flex-col gap-1.5">
              {family.invites.map((inv) => (
                <div
                  key={inv.id}
                  className="rounded-2xl bg-white/75 dark:bg-[#14141B] px-3.5 py-2.5 flex items-center gap-2"
                >
                  <div className="min-w-0 flex-1">
                    <p className="text-[12px] font-semibold text-[#111113] dark:text-white truncate">
                      {inv.email}
                    </p>
                    <p className="text-[11px] text-[#71717A] dark:text-[#8E8E98]">
                      Pending invite
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => handleAcceptInvite(inv)}
                    className="h-7 px-2.5 rounded-full bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 text-[11px] font-semibold cursor-pointer"
                  >
                    Accept
                  </button>
                  <button
                    type="button"
                    onClick={() => handleRevokeInvite(inv.id)}
                    className="w-7 h-7 rounded-full hover:bg-rose-500/10 text-[#71717A] hover:text-rose-500 inline-flex items-center justify-center cursor-pointer"
                    aria-label={`Revoke invite to ${inv.email}`}
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              ))}
            </div>
          )}
        </div>
      </section>

      {/* ── SHARED GOALS ── */}
      <section className="rounded-[26px] bg-black/[0.03] dark:bg-white/[0.04] p-5 flex flex-col gap-4">
        <div className="flex items-center justify-between">
          <h2 className="font-display text-[17px] font-bold tracking-[-0.02em] flex items-center gap-2 text-[#111113] dark:text-white">
            <Target className="w-4 h-4 text-[#FFB800]" />
            Shared goals
          </h2>
          <button
            type="button"
            onClick={() => setShowGoalForm((v) => !v)}
            className="h-8 px-3 rounded-full bg-black/[0.06] dark:bg-white/[0.08] text-[12px] font-semibold text-[#111113] dark:text-white inline-flex items-center gap-1 cursor-pointer"
          >
            <Plus className="w-3.5 h-3.5" />
            New
          </button>
        </div>

        {showGoalForm && (
          <form onSubmit={handleAddGoal} className="grid grid-cols-1 sm:grid-cols-3 gap-2">
            <input
              type="text"
              value={goalName}
              onChange={(e) => setGoalName(e.target.value)}
              placeholder="Goal name"
              className="h-10 px-3.5 rounded-2xl bg-white dark:bg-[#14141B] text-[13px] focus:outline-none"
            />
            <input
              type="number"
              value={goalTarget}
              onChange={(e) => setGoalTarget(e.target.value)}
              placeholder="Target"
              className="h-10 px-3.5 rounded-2xl bg-white dark:bg-[#14141B] text-[13px] tabular-nums focus:outline-none"
            />
            <div className="flex gap-2">
              <input
                type="date"
                value={goalDate}
                onChange={(e) => setGoalDate(e.target.value)}
                className="flex-1 min-w-0 h-10 px-2.5 rounded-2xl bg-white dark:bg-[#14141B] text-[12px] dark:[color-scheme:dark]"
              />
              <button
                type="submit"
                className="h-10 px-4 rounded-2xl bg-[#FFB800] text-[#0A0A0C] text-[12px] font-bold cursor-pointer"
              >
                Add
              </button>
            </div>
          </form>
        )}

        <div className="space-y-4">
          {family.goals.map((goal) => {
            const pct =
              goal.target > 0 ? Math.min(100, Math.round((goal.saved / goal.target) * 100)) : 0;
            return (
              <div key={goal.id} className="space-y-2">
                <div className="flex items-center justify-between gap-2">
                  <div className="min-w-0">
                    <p className="text-[14px] font-semibold text-[#111113] dark:text-white truncate">
                      {goal.name}
                    </p>
                    <p className="text-[12px] text-[#71717A] dark:text-[#8E8E98] tabular-nums">
                      {formatCurrency(goal.saved, settings.currency)} of{' '}
                      {formatCurrency(goal.target, settings.currency)}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => handleContributeGoal(goal.id, 100)}
                    className="h-8 px-3 rounded-full bg-[#FFB800]/18 text-[#B45309] dark:text-[#FFB800] text-[12px] font-semibold shrink-0 cursor-pointer"
                  >
                    + {formatCurrency(100, settings.currency)}
                  </button>
                </div>
                <div className="h-1.5 rounded-full bg-black/[0.06] dark:bg-white/[0.08] overflow-hidden">
                  <div
                    className="h-full rounded-full bg-emerald-500 transition-all duration-300"
                    style={{width: `${pct}%`}}
                  />
                </div>
              </div>
            );
          })}
        </div>
      </section>

      {/* ── SHARED BILLS ── */}
      <section className="flex flex-col gap-1">
        <div className="flex items-center justify-between pb-2">
          <h2 className="font-display text-[17px] font-bold tracking-[-0.02em] text-[#111113] dark:text-white">
            Shared bills
          </h2>
          <button
            type="button"
            onClick={onOpenSubscriptions}
            className="text-[12px] font-semibold text-[#B45309] dark:text-[#FFB800] hover:underline cursor-pointer"
          >
            Manage
          </button>
        </div>
        {sharedSubs.length === 0 ? (
          <p className="text-[13px] text-[#71717A] dark:text-[#8E8E98] py-2">
            No shared subscriptions yet.
          </p>
        ) : (
          <div className="divide-y divide-black/[0.05] dark:divide-white/[0.06]">
            {sharedSubs.map((sub) => (
              <div key={sub.id} className="py-3 flex items-center gap-3">
                <ServiceLogo
                  name={sub.name}
                  size="sm"
                  customLogoUrl={sub.customLogoUrl}
                  fallbackInitial={sub.brandInitial}
                  fallbackBg={BRAND_TONES[sub.brandTone ?? 'orange'].bg}
                  fallbackFg={BRAND_TONES[sub.brandTone ?? 'orange'].text}
                />
                <div className="min-w-0 flex-1">
                  <p className="text-[14px] font-semibold text-[#111113] dark:text-white truncate">
                    {sub.name}
                  </p>
                  <p className="text-[12px] text-[#71717A] dark:text-[#8E8E98] capitalize">
                    {sub.cycle} · Due {sub.nextBillingDate}
                  </p>
                </div>
                <p className="text-[14px] font-semibold tabular-nums text-[#111113] dark:text-white">
                  {formatCurrency(sub.amount, settings.currency)}
                </p>
              </div>
            ))}
          </div>
        )}
      </section>

      {/* ── DRAGGABLE EDIT FAMILY SHEET ── */}
      <ModalSheet
        open={editingHeader}
        onClose={() => setEditingHeader(false)}
        title="Edit family"
      >
        <form onSubmit={handleSaveHeader} className="flex flex-col gap-4 pb-2">
          <label className="block">
            <span className="text-xs font-semibold text-[#71717A]">Family name</span>
            <input
              type="text"
              value={nameDraft}
              onChange={(e) => setNameDraft(e.target.value)}
              className="mt-1.5 w-full h-11 px-4 rounded-2xl bg-black/[0.045] dark:bg-white/[0.07] text-[14px] text-[#111113] dark:text-white focus:outline-none focus:ring-2 focus:ring-[#FFB800]"
            />
          </label>
          <label className="block">
            <span className="text-xs font-semibold text-[#71717A]">Monthly family cap</span>
            <input
              type="number"
              value={budgetDraft}
              onChange={(e) => setBudgetDraft(e.target.value)}
              className="mt-1.5 w-full h-11 px-4 rounded-2xl bg-black/[0.045] dark:bg-white/[0.07] text-[14px] text-[#111113] dark:text-white tabular-nums focus:outline-none focus:ring-2 focus:ring-[#FFB800]"
            />
          </label>
          <button
            type="submit"
            className="mt-1 h-12 rounded-full bg-[#FFB800] text-[#0A0A0C] text-[15px] font-bold cursor-pointer"
          >
            Save changes
          </button>
        </form>
      </ModalSheet>
    </div>
  );
};
