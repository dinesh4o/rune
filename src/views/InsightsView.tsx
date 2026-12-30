import React, {useMemo, useRef, useState} from 'react';
import {motion} from 'framer-motion';
import {ChevronLeft, ChevronRight, SlidersHorizontal} from 'lucide-react';
import {CATEGORIES, CURRENCIES} from '../data/categories';
import type {AppSettings, CategoryBudget, CategoryId, Subscription, Transaction} from '../types';
import {
  computeCategoryBreakdown,
  computeMonthlySummary,
  computeSixMonthCashflow,
  computeSubscriptionTotals,
  formatCurrency,
  getCurrentMonthKey,
  splitCurrencyParts,
} from '../utils/finance';
import {CategoryIcon} from '../components/CategoryIcon';
import {ModalSheet} from '../components/ModalSheet';

interface InsightsViewProps {
  transactions: Transaction[];
  subscriptions: Subscription[];
  budgets: CategoryBudget[];
  settings: AppSettings;
  onUpdateMonthlyBudget: (limit: number) => void;
  onUpdateCategoryBudget: (category: CategoryId, limit: number) => void;
}

interface BudgetSheetTarget {
  kind: 'monthly' | 'category';
  category?: CategoryId;
  title: string;
  currentSpent: number;
  initialLimit: number;
}

type TrendMetric = 'expenses' | 'income';

function formatMonthParts(monthKey: string): {short: string; full: string} {
  const [y, m] = monthKey.split('-').map(Number);
  const dt = new Date(y || 2026, (m || 1) - 1, 1);
  return {
    short: dt.toLocaleDateString('en-US', {month: 'short'}),
    full: dt.toLocaleDateString('en-US', {month: 'long', year: 'numeric'}),
  };
}

export const InsightsView: React.FC<InsightsViewProps> = ({
  transactions,
  subscriptions,
  budgets,
  settings,
  onUpdateMonthlyBudget,
  onUpdateCategoryBudget,
}) => {
  const currentMonthKey = getCurrentMonthKey();
  const cashflow = useMemo(() => computeSixMonthCashflow(transactions), [transactions]);
  const [selectedMonthIdx, setSelectedMonthIdx] = useState(Math.max(0, cashflow.length - 1));
  const [trendMetric, setTrendMetric] = useState<TrendMetric>('expenses');
  const [sheetTarget, setSheetTarget] = useState<BudgetSheetTarget | null>(null);
  const [draftAmount, setDraftAmount] = useState(0);
  const lastHapticStepRef = useRef(-1);

  const safeMonthIdx = Math.min(selectedMonthIdx, Math.max(0, cashflow.length - 1));
  const activeMonthKey = cashflow[safeMonthIdx]?.monthKey ?? currentMonthKey;
  const activeMonthParts = useMemo(() => formatMonthParts(activeMonthKey), [activeMonthKey]);
  const isCurrentMonth = activeMonthKey === currentMonthKey;

  const monthly = useMemo(
    () => computeMonthlySummary(transactions, activeMonthKey),
    [transactions, activeMonthKey],
  );
  const subTotals = useMemo(() => computeSubscriptionTotals(subscriptions), [subscriptions]);
  const breakdown = useMemo(
    () => computeCategoryBreakdown(transactions, budgets, activeMonthKey),
    [transactions, budgets, activeMonthKey],
  );

  const currencyMeta = CURRENCIES[settings.currency];
  const spentParts = splitCurrencyParts(monthly.expenses, settings.currency);

  const budgetLimit = settings.monthlyBudget;
  const rawBudgetPct = budgetLimit > 0 ? Math.round((monthly.expenses / budgetLimit) * 100) : 0;
  const budgetPctClamped = Math.min(100, rawBudgetPct);
  const remaining = budgetLimit - monthly.expenses;
  const overBudget = budgetLimit > 0 && remaining < 0;
  const tightBudget = !overBudget && rawBudgetPct >= 80;

  // Pace tick for the current month (how far through the month we are today)
  const monthPacePct = useMemo(() => {
    if (!isCurrentMonth) return null;
    const now = new Date();
    const daysInMonth = new Date(now.getFullYear(), now.getMonth() + 1, 0).getDate();
    return Math.min(96, Math.max(4, Math.round((now.getDate() / daysInMonth) * 100)));
  }, [isCurrentMonth]);

  // Daily average spend for the selected month
  const dailyAvg = useMemo(() => {
    const [y, m] = activeMonthKey.split('-').map(Number);
    const daysInMonth = new Date(y || 2026, m || 1, 0).getDate();
    const elapsedDays = isCurrentMonth ? Math.max(1, new Date().getDate()) : daysInMonth;
    return monthly.expenses / elapsedDays;
  }, [activeMonthKey, isCurrentMonth, monthly.expenses]);

  const fixedShare =
    monthly.expenses > 0
      ? Math.min(100, Math.round((subTotals.monthlyTotal / monthly.expenses) * 100))
      : 0;

  const maxTrendVal = Math.max(
    1,
    ...cashflow.map((p) => (trendMetric === 'income' ? p.income : p.expenses)),
  );
  const activeTrendValue =
    trendMetric === 'income'
      ? cashflow[safeMonthIdx]?.income ?? monthly.income
      : cashflow[safeMonthIdx]?.expenses ?? monthly.expenses;

  const openMonthlyEditor = () => {
    setDraftAmount(Math.max(0, Math.round(settings.monthlyBudget)));
    setSheetTarget({
      kind: 'monthly',
      title: 'Monthly budget',
      currentSpent: monthly.expenses,
      initialLimit: settings.monthlyBudget,
    });
  };

  const openCategoryEditor = (category: CategoryId, spent: number, limit: number) => {
    setDraftAmount(Math.max(0, Math.round(limit)));
    setSheetTarget({
      kind: 'category',
      category,
      title: `${CATEGORIES[category].label} cap`,
      currentSpent: spent,
      initialLimit: limit,
    });
  };

  const handleSaveSheet = () => {
    if (!sheetTarget) return;
    const clean = Math.max(0, Math.round(draftAmount));
    if (sheetTarget.kind === 'monthly') {
      if (clean > 0) onUpdateMonthlyBudget(clean);
    } else if (sheetTarget.category) {
      onUpdateCategoryBudget(sheetTarget.category, clean);
    }
    setSheetTarget(null);
  };

  const handleRemoveCap = () => {
    if (!sheetTarget || sheetTarget.kind !== 'category' || !sheetTarget.category) return;
    onUpdateCategoryBudget(sheetTarget.category, 0);
    setSheetTarget(null);
  };

  const sliderMax = sheetTarget
    ? Math.max(
        sheetTarget.kind === 'monthly' ? 8000 : 2000,
        Math.ceil(
          Math.max(sheetTarget.currentSpent * 2.5, sheetTarget.initialLimit * 1.35) / 500,
        ) * 500,
      )
    : 8000;
  const sliderStep = sheetTarget?.kind === 'monthly' ? 50 : 10;
  const sliderPct = sliderMax > 0 ? Math.min(100, (draftAmount / sliderMax) * 100) : 0;

  const previewRawPct =
    sheetTarget && draftAmount > 0 ? Math.round((sheetTarget.currentSpent / draftAmount) * 100) : 0;
  const previewFillPct = Math.min(100, previewRawPct);
  const previewOver = Boolean(sheetTarget && draftAmount > 0 && sheetTarget.currentSpent > draftAmount);
  const previewTight = !previewOver && previewRawPct >= 80;
  const previewDelta = sheetTarget ? draftAmount - sheetTarget.currentSpent : 0;

  // Water tank level: always shows a gentle living water wave when a budget is set,
  // rising smoothly to 100% as spend approaches or exceeds the cap.
  const waterHeightPct = draftAmount > 0 ? Math.max(22, Math.min(100, previewFillPct)) : 0;

  const waveBackColor = previewOver
    ? 'rgba(244, 63, 94, 0.24)'
    : previewTight
    ? 'rgba(255, 184, 0, 0.26)'
    : 'rgba(16, 185, 129, 0.22)';
  const waveFrontColor = previewOver
    ? 'rgba(244, 63, 94, 0.4)'
    : previewTight
    ? 'rgba(255, 184, 0, 0.42)'
    : 'rgba(20, 184, 166, 0.34)';
  const waveBodyClass = previewOver
    ? 'from-rose-500/45 via-rose-500/32 to-rose-500/20'
    : previewTight
    ? 'from-[#FFB800]/45 via-[#FFB800]/30 to-[#FFB800]/18'
    : 'from-teal-500/40 via-emerald-500/28 to-cyan-500/16';
  const bubbleColorClass = previewOver
    ? 'bg-rose-200/60 dark:bg-rose-300/40'
    : previewTight
    ? 'bg-amber-100/70 dark:bg-amber-200/40'
    : 'bg-white/60 dark:bg-teal-100/35';

  const draftStr = draftAmount === 0 ? '' : String(draftAmount);
  const draftFontSizeClass =
    draftStr.length >= 9
      ? 'text-[30px]'
      : draftStr.length >= 7
      ? 'text-[36px]'
      : draftStr.length >= 5
      ? 'text-[42px]'
      : 'text-[48px]';

  const canPrevMonth = safeMonthIdx > 0;
  const canNextMonth = safeMonthIdx < cashflow.length - 1;

  return (
    <div className="flex flex-col gap-7 pb-8 max-w-[680px] mx-auto w-full animate-view-in">
      {/* ── HEADER: Clean title + Month Switcher pill ── */}
      <header className="flex items-center justify-between gap-3 pt-1">
        <h1 className="font-display text-[28px] font-bold tracking-[-0.03em] leading-none text-[#111113] dark:text-white">
          Trends
        </h1>

        <div className="inline-flex items-center h-9 rounded-full bg-black/[0.045] dark:bg-white/[0.07] px-1 gap-0.5">
          <button
            type="button"
            disabled={!canPrevMonth}
            onClick={() => setSelectedMonthIdx((i) => Math.max(0, i - 1))}
            aria-label="Previous month"
            className="w-7 h-7 rounded-full inline-flex items-center justify-center text-[#111113] dark:text-white disabled:opacity-25 hover:bg-black/[0.06] dark:hover:bg-white/[0.1] transition-colors cursor-pointer disabled:cursor-default"
          >
            <ChevronLeft className="w-4 h-4" />
          </button>
          <span className="min-w-[44px] text-center text-[12px] font-semibold text-[#111113] dark:text-white px-1">
            {activeMonthParts.short}
          </span>
          <button
            type="button"
            disabled={!canNextMonth}
            onClick={() => setSelectedMonthIdx((i) => Math.min(cashflow.length - 1, i + 1))}
            aria-label="Next month"
            className="w-7 h-7 rounded-full inline-flex items-center justify-center text-[#111113] dark:text-white disabled:opacity-25 hover:bg-black/[0.06] dark:hover:bg-white/[0.1] transition-colors cursor-pointer disabled:cursor-default"
          >
            <ChevronRight className="w-4 h-4" />
          </button>
        </div>
      </header>

      {/* ── OPEN EDITORIAL HERO (No boxed card, no dated donut ring!) ── */}
      <section className="flex flex-col gap-4">
        <div className="flex items-start justify-between gap-3">
          <div className="min-w-0">
            <p className="text-[13px] font-medium text-[#71717A] dark:text-[#8E8E98]">
              Spent in {activeMonthParts.full}
            </p>
            <div className="mt-1 font-display font-bold tracking-[-0.04em] leading-none tabular-nums flex items-baseline">
              <span className="text-[42px] sm:text-[48px] text-[#111113] dark:text-white">
                {spentParts.symbol}
                {spentParts.whole}
              </span>
              {spentParts.decimals && (
                <span className="text-[28px] sm:text-[32px] font-semibold text-black/28 dark:text-white/35">
                  {spentParts.decimals}
                </span>
              )}
            </div>
          </div>

          <motion.button
            type="button"
            whileTap={{scale: 0.94}}
            onClick={openMonthlyEditor}
            className="mt-1 h-9 px-3.5 rounded-full bg-[#111113] dark:bg-white text-white dark:text-[#0A0A0C] text-[12px] font-semibold inline-flex items-center gap-1.5 shrink-0 cursor-pointer"
          >
            <SlidersHorizontal className="w-3.5 h-3.5" />
            <span>Budget</span>
          </motion.button>
        </div>

        {/* Sleek edge-to-edge liquid budget bar with today pace notch */}
        <button
          type="button"
          onClick={openMonthlyEditor}
          className="w-full text-left group cursor-pointer"
          aria-label="Adjust monthly budget"
        >
          <div className="relative h-2.5 w-full rounded-full bg-black/[0.065] dark:bg-white/[0.09] overflow-hidden">
            <motion.div
              initial={{width: 0}}
              animate={{width: `${budgetPctClamped}%`}}
              transition={{type: 'spring', stiffness: 160, damping: 24}}
              className={`h-full rounded-full ${
                overBudget
                  ? 'bg-rose-500'
                  : tightBudget
                  ? 'bg-[#FFB800]'
                  : 'bg-[#111113] dark:bg-[#FFB800]'
              }`}
            />
            {monthPacePct !== null && (
              <span
                aria-hidden="true"
                style={{left: `${monthPacePct}%`}}
                className="pointer-events-none absolute inset-y-0 w-[2px] -translate-x-1/2 bg-black/25 dark:bg-white/40"
              />
            )}
          </div>

          <div className="mt-2 flex items-center justify-between gap-2 text-[12px] tabular-nums">
            <span
              className={`font-medium ${
                overBudget
                  ? 'text-rose-500 dark:text-rose-400'
                  : 'text-[#71717A] dark:text-[#8E8E98]'
              }`}
            >
              {budgetLimit > 0
                ? overBudget
                  ? `Over by ${formatCurrency(Math.abs(remaining), settings.currency)}`
                  : `${formatCurrency(remaining, settings.currency)} left of ${formatCurrency(budgetLimit, settings.currency)}`
                : 'Tap to set a monthly budget'}
            </span>
            {budgetLimit > 0 && (
              <span className="font-semibold text-[#111113] dark:text-white">
                {rawBudgetPct}%
              </span>
            )}
          </div>
        </button>

        {/* Quiet flat 3-column summary pills (NO harsh borders!) */}
        <div className="grid grid-cols-3 gap-2 pt-1">
          <div className="rounded-[20px] bg-black/[0.035] dark:bg-white/[0.05] px-3.5 py-3">
            <p className="text-[11px] font-medium text-[#71717A] dark:text-[#8E8E98]">Income</p>
            <p className="mt-1 font-display text-[16px] font-bold tabular-nums text-[#16A34A] dark:text-[#34D399] truncate">
              {formatCurrency(monthly.income, settings.currency)}
            </p>
          </div>
          <div className="rounded-[20px] bg-black/[0.035] dark:bg-white/[0.05] px-3.5 py-3">
            <p className="text-[11px] font-medium text-[#71717A] dark:text-[#8E8E98]">Saved</p>
            <p className="mt-1 font-display text-[16px] font-bold tabular-nums text-[#111113] dark:text-white truncate">
              {monthly.savingsRate}%
            </p>
          </div>
          <div className="rounded-[20px] bg-black/[0.035] dark:bg-white/[0.05] px-3.5 py-3">
            <p className="text-[11px] font-medium text-[#71717A] dark:text-[#8E8E98]">Daily avg</p>
            <p className="mt-1 font-display text-[16px] font-bold tabular-nums text-[#111113] dark:text-white truncate">
              {formatCurrency(dailyAvg, settings.currency)}
            </p>
          </div>
        </div>
      </section>

      {/* ── CLEAN 6-MONTH SINGLE-BAR TREND (Soft surface, wide rounded bars!) ── */}
      <section className="rounded-[26px] bg-black/[0.03] dark:bg-white/[0.04] px-5 pt-5 pb-4">
        <div className="flex items-center justify-between gap-3">
          <div className="min-w-0">
            <p className="text-[12px] font-medium text-[#71717A] dark:text-[#8E8E98]">
              {activeMonthParts.short} {trendMetric === 'income' ? 'income' : 'spending'}
            </p>
            <p className="font-display text-[22px] font-bold tracking-[-0.03em] tabular-nums text-[#111113] dark:text-white mt-0.5">
              {formatCurrency(activeTrendValue, settings.currency)}
            </p>
          </div>

          {/* Crisp liquid Spent | Income pill switcher */}
          <div className="relative z-0 inline-flex p-0.5 rounded-full bg-black/[0.06] dark:bg-white/[0.08] shrink-0">
            {([
              {id: 'expenses', label: 'Spent'},
              {id: 'income', label: 'Income'},
            ] as const).map((opt) => {
              const active = trendMetric === opt.id;
              return (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => setTrendMetric(opt.id)}
                  className={`relative z-10 h-7 px-3 rounded-full text-[11px] font-semibold transition-colors cursor-pointer ${
                    active
                      ? opt.id === 'income'
                        ? 'text-[#052e16]'
                        : 'text-[#0A0A0C]'
                      : 'text-[#71717A] dark:text-[#9CA3AF]'
                  }`}
                >
                  {active && (
                    <motion.span
                      layoutId="stats-trend-pill"
                      transition={{type: 'spring', stiffness: 460, damping: 32}}
                      className={`absolute inset-0 rounded-full ${
                        opt.id === 'income' ? 'bg-[#34D399]' : 'bg-[#FFB800]'
                      }`}
                    />
                  )}
                  <span className="relative z-10">{opt.label}</span>
                </button>
              );
            })}
          </div>
        </div>

        {/* Spacious 6-bar rounded column chart */}
        <div className="mt-5 grid grid-cols-6 gap-2.5 items-end">
          {cashflow.map((point, idx) => {
            const val = trendMetric === 'income' ? point.income : point.expenses;
            const heightPct = val > 0 ? Math.max(10, Math.round((val / maxTrendVal) * 100)) : 4;
            const selected = idx === safeMonthIdx;

            return (
              <button
                key={point.monthKey}
                type="button"
                onClick={() => setSelectedMonthIdx(idx)}
                className="flex flex-col items-center gap-2.5 cursor-pointer group"
                aria-label={`${point.label} ${trendMetric} ${formatCurrency(val, settings.currency)}`}
              >
                <div className="w-full h-[112px] flex items-end justify-center">
                  <motion.div
                    initial={{height: 0}}
                    animate={{height: `${heightPct}%`}}
                    transition={{type: 'spring', stiffness: 260, damping: 26, delay: idx * 0.025}}
                    className={`w-full max-w-[38px] rounded-[12px] transition-colors ${
                      selected
                        ? trendMetric === 'income'
                          ? 'bg-[#22C55E] dark:bg-[#34D399]'
                          : 'bg-[#111113] dark:bg-[#FFB800]'
                        : 'bg-black/[0.08] dark:bg-white/[0.1] group-hover:bg-black/[0.14] dark:group-hover:bg-white/[0.16]'
                    }`}
                  />
                </div>
                <span
                  className={`text-[11px] font-semibold transition-colors ${
                    selected
                      ? 'text-[#111113] dark:text-white'
                      : 'text-[#71717A] dark:text-[#7A7A85]'
                  }`}
                >
                  {point.label}
                </span>
              </button>
            );
          })}
        </div>
      </section>

      {/* ── FLAT BORDERLESS CATEGORIES (Matches FamPay Home & History rhythm!) ── */}
      <section className="flex flex-col gap-1">
        <div className="flex items-baseline justify-between gap-2 px-0.5 mb-1">
          <h2 className="font-display text-[17px] font-bold tracking-[-0.02em] text-[#111113] dark:text-white">
            Categories
          </h2>
          <span className="text-[12px] font-medium text-[#71717A] dark:text-[#8E8E98] tabular-nums">
            Fixed subs · {fixedShare}%
          </span>
        </div>

        {breakdown.length === 0 ? (
          <div className="py-10 text-center">
            <p className="text-[14px] font-medium text-[#71717A] dark:text-[#8E8E98]">
              No spending logged in {activeMonthParts.short}
            </p>
          </div>
        ) : (
          <div className="flex flex-col">
            {breakdown.map((item) => {
              const meta = CATEGORIES[item.category];
              const over = item.limit > 0 && item.spent > item.limit;
              const tight = !over && item.limit > 0 && item.budgetPercent >= 80;
              const barWidth =
                item.limit > 0 ? Math.min(100, item.budgetPercent) : Math.min(100, item.sharePercent);

              return (
                <motion.button
                  key={item.category}
                  type="button"
                  whileTap={{scale: 0.985}}
                  onClick={() => openCategoryEditor(item.category, item.spent, item.limit)}
                  className="w-full py-3.5 px-1 flex items-center gap-3.5 text-left cursor-pointer rounded-2xl hover:bg-black/[0.025] dark:hover:bg-white/[0.03] transition-colors"
                >
                  <CategoryIcon category={item.category} size="sm" />
                  <div className="min-w-0 flex-1">
                    <div className="flex items-baseline justify-between gap-2">
                      <span className="text-[15px] font-semibold tracking-[-0.01em] text-[#111113] dark:text-white truncate">
                        {meta.label}
                      </span>
                      <span className="text-[14px] font-semibold tabular-nums shrink-0 text-[#111113] dark:text-white">
                        {formatCurrency(item.spent, settings.currency)}
                      </span>
                    </div>

                    <div className="mt-2 h-[5px] w-full rounded-full bg-black/[0.06] dark:bg-white/[0.08] overflow-hidden">
                      <motion.div
                        initial={{width: 0}}
                        animate={{width: `${barWidth}%`}}
                        transition={{type: 'spring', stiffness: 180, damping: 24}}
                        className={`h-full rounded-full ${
                          over
                            ? 'bg-rose-500'
                            : tight
                            ? 'bg-[#FFB800]'
                            : 'bg-[#111113]/75 dark:bg-white/65'
                        }`}
                      />
                    </div>

                    <div className="mt-1.5 flex items-center justify-between gap-2 text-[11px] font-medium tabular-nums">
                      <span
                        className={
                          over
                            ? 'text-rose-500 dark:text-rose-400'
                            : 'text-[#71717A] dark:text-[#8E8E98]'
                        }
                      >
                        {item.limit > 0
                          ? over
                            ? `Over cap of ${formatCurrency(item.limit, settings.currency)}`
                            : `${formatCurrency(item.limit - item.spent, settings.currency)} left of ${formatCurrency(item.limit, settings.currency)}`
                          : `${item.sharePercent}% of total · Tap to cap`}
                      </span>
                      {item.limit > 0 && (
                        <span className="text-[#71717A] dark:text-[#8E8E98]">
                          {item.budgetPercent}%
                        </span>
                      )}
                    </div>
                  </div>
                </motion.button>
              );
            })}
          </div>
        )}
      </section>

      {/* ── TACTILE LIQUID-FILL BUDGET EDITOR SHEET ── */}
      <ModalSheet
        open={Boolean(sheetTarget)}
        onClose={() => setSheetTarget(null)}
        title={sheetTarget?.title ?? 'Edit budget'}
      >
        {sheetTarget && (
          <div className="flex flex-col gap-5 pb-2">
            {/* Live Animated Water-Wave Tank — level rises/falls smoothly against current spend */}
            <div className="relative h-[164px] rounded-[26px] bg-black/[0.035] dark:bg-white/[0.045] border border-black/[0.05] dark:border-white/[0.06] overflow-hidden flex flex-col items-center justify-center px-5">
              {/* Rising water body with two seamless looping SVG wave crests */}
              <motion.div
                aria-hidden="true"
                initial={{height: '0%'}}
                animate={{height: `${waterHeightPct}%`}}
                transition={{type: 'spring', stiffness: 130, damping: 20, mass: 1}}
                className="pointer-events-none absolute inset-x-0 bottom-0"
              >
                {/* Back slower wave */}
                <motion.svg
                  viewBox="0 0 800 36"
                  preserveAspectRatio="none"
                  animate={{x: ['0%', '-50%']}}
                  transition={{duration: 5.5, repeat: Infinity, ease: 'linear'}}
                  className="absolute -top-[20px] left-0 w-[200%] h-[22px]"
                >
                  <path
                    d="M0 18 Q 50 4, 100 18 T 200 18 T 300 18 T 400 18 T 500 18 T 600 18 T 700 18 T 800 18 V36 H0 Z"
                    fill={waveBackColor}
                  />
                </motion.svg>

                {/* Front faster glossy wave */}
                <motion.svg
                  viewBox="0 0 800 36"
                  preserveAspectRatio="none"
                  animate={{x: ['-50%', '0%']}}
                  transition={{duration: 3.8, repeat: Infinity, ease: 'linear'}}
                  className="absolute -top-[16px] left-0 w-[200%] h-[18px]"
                >
                  <path
                    d="M0 18 Q 50 2, 100 18 T 200 18 T 300 18 T 400 18 T 500 18 T 600 18 T 700 18 T 800 18 V36 H0 Z"
                    fill={waveFrontColor}
                  />
                </motion.svg>

                {/* Main water depth fill + gentle rising bubbles */}
                <div className={`relative w-full h-full bg-gradient-to-t ${waveBodyClass} overflow-hidden`}>
                  {[
                    {left: '16%', size: 6, delay: 0, dur: 2.8},
                    {left: '42%', size: 4, delay: 0.9, dur: 2.4},
                    {left: '68%', size: 7, delay: 0.4, dur: 3.2},
                    {left: '84%', size: 5, delay: 1.5, dur: 2.6},
                  ].map((b, i) => (
                    <motion.span
                      key={i}
                      animate={{y: [20, -140], opacity: [0, 0.8, 0]}}
                      transition={{
                        duration: b.dur,
                        repeat: Infinity,
                        delay: b.delay,
                        ease: 'easeInOut',
                      }}
                      className={`absolute bottom-0 rounded-full ${bubbleColorClass}`}
                      style={{left: b.left, width: b.size, height: b.size}}
                    />
                  ))}
                </div>
              </motion.div>

              {/* Auto-sizing input via CSS grid ghost sizer — never clips any number! */}
              <div className="relative z-10 w-full flex items-center justify-center gap-1 font-display font-bold tabular-nums tracking-[-0.04em]">
                <span className="text-[24px] text-[#71717A] dark:text-white/50 shrink-0 leading-none">
                  {currencyMeta.symbol}
                </span>
                <div className="inline-grid items-center justify-items-center max-w-[calc(100%-36px)]">
                  <span
                    aria-hidden="true"
                    className={`col-start-1 row-start-1 invisible whitespace-pre px-1 leading-none ${draftFontSizeClass}`}
                  >
                    {draftStr || '0'}
                  </span>
                  <input
                    type="number"
                    inputMode="numeric"
                    value={draftStr}
                    onChange={(e) => {
                      const raw = e.target.value.slice(0, 10);
                      const n = Number(raw);
                      setDraftAmount(raw === '' ? 0 : Number.isFinite(n) && n >= 0 ? Math.round(n) : 0);
                    }}
                    placeholder="0"
                    aria-label="Budget limit amount"
                    className={`col-start-1 row-start-1 w-full min-w-[1.2ch] bg-transparent text-center leading-none text-[#111113] dark:text-white focus:outline-none tabular-nums [appearance:textfield] [&::-webkit-outer-spin-button]:appearance-none [&::-webkit-inner-spin-button]:appearance-none ${draftFontSizeClass}`}
                  />
                </div>
              </div>

              <span
                className={`relative z-10 mt-3 h-6 px-3 rounded-full text-[11px] font-semibold inline-flex items-center tabular-nums backdrop-blur-xs ${
                  previewOver
                    ? 'bg-rose-500/18 text-rose-700 dark:text-rose-300'
                    : previewTight
                    ? 'bg-[#FFB800]/26 text-[#92400E] dark:text-[#FCD34D]'
                    : 'bg-white/70 dark:bg-black/30 text-[#111113] dark:text-white/95'
                }`}
              >
                {draftAmount > 0
                  ? previewOver
                    ? `Over by ${formatCurrency(Math.abs(previewDelta), settings.currency)}`
                    : `${previewRawPct}% used · ${formatCurrency(previewDelta, settings.currency)} left`
                  : `Spent ${formatCurrency(sheetTarget.currentSpent, settings.currency)} · No cap`}
              </span>
            </div>

            {/* Tactile Pill Track Slider with haptic tick */}
            <div className="flex flex-col gap-2">
              <div className="relative h-14 rounded-full bg-black/[0.05] dark:bg-white/[0.07] p-1.5 flex items-center overflow-hidden">
                <motion.div
                  animate={{width: `${Math.max(0, sliderPct)}%`}}
                  transition={{type: 'spring', stiffness: 420, damping: 36}}
                  className={`absolute inset-y-1.5 left-1.5 rounded-full pointer-events-none ${
                    previewOver ? 'bg-rose-500' : 'bg-[#FFB800]'
                  }`}
                  style={{maxWidth: 'calc(100% - 12px)'}}
                />
                <input
                  type="range"
                  min={0}
                  max={sliderMax}
                  step={sliderStep}
                  value={Math.min(sliderMax, draftAmount)}
                  onChange={(e) => {
                    const nextVal = Number(e.target.value);
                    setDraftAmount(nextVal);
                    const bucket = Math.round(nextVal / (sliderStep * 2));
                    if (bucket !== lastHapticStepRef.current) {
                      lastHapticStepRef.current = bucket;
                      try {
                        navigator.vibrate?.(4);
                      } catch {
                        // Optional
                      }
                    }
                  }}
                  aria-label="Adjust budget slider"
                  className="relative z-10 w-full h-full opacity-0 cursor-pointer"
                />
                <motion.span
                  aria-hidden="true"
                  animate={{left: `calc(${sliderPct}% + ${6 - sliderPct * 0.56}px)`}}
                  transition={{type: 'spring', stiffness: 440, damping: 34}}
                  className="pointer-events-none absolute w-11 h-11 rounded-full bg-white shadow-[0_6px_18px_rgba(0,0,0,0.22)] flex items-center justify-center gap-[3px]"
                >
                  <span className="w-[2px] h-4 rounded-full bg-black/20" />
                  <span className="w-[2px] h-4 rounded-full bg-black/20" />
                </motion.span>
              </div>
              <div className="flex items-center justify-between px-1 text-[11px] font-medium text-[#71717A] tabular-nums">
                <span>{formatCurrency(0, settings.currency)}</span>
                <span>Spent {formatCurrency(sheetTarget.currentSpent, settings.currency)}</span>
                <span>{formatCurrency(sliderMax, settings.currency)}</span>
              </div>
            </div>

            {/* Quick Smart Delta Pills */}
            <div className="flex items-center gap-2 flex-wrap justify-center">
              {[
                {
                  label: `+${currencyMeta.symbol}${sheetTarget.kind === 'monthly' ? 250 : 50}`,
                  val: draftAmount + (sheetTarget.kind === 'monthly' ? 250 : 50),
                },
                {
                  label: `+${currencyMeta.symbol}${sheetTarget.kind === 'monthly' ? 500 : 100}`,
                  val: draftAmount + (sheetTarget.kind === 'monthly' ? 500 : 100),
                },
                {
                  label: 'Match spend',
                  val: Math.max(10, Math.ceil(sheetTarget.currentSpent / 10) * 10),
                },
                {
                  label: '1.5× spend',
                  val: Math.max(10, Math.ceil((sheetTarget.currentSpent * 1.5) / 10) * 10),
                },
              ].map((chip) => (
                <motion.button
                  key={chip.label}
                  type="button"
                  whileTap={{scale: 0.92}}
                  onClick={() => setDraftAmount(chip.val)}
                  className="h-9 px-3.5 rounded-full bg-black/[0.05] dark:bg-white/[0.08] text-[12px] font-semibold text-[#111113] dark:text-white cursor-pointer"
                >
                  {chip.label}
                </motion.button>
              ))}
            </div>

            <div className="flex flex-col gap-2 pt-1">
              <motion.button
                type="button"
                whileTap={{scale: 0.96}}
                onClick={handleSaveSheet}
                className="w-full h-12 rounded-full bg-[#FFB800] hover:bg-[#FFC426] text-[#0A0A0C] text-[15px] font-bold cursor-pointer transition-colors"
              >
                Save budget
              </motion.button>
              {sheetTarget.kind === 'category' && sheetTarget.initialLimit > 0 && (
                <button
                  type="button"
                  onClick={handleRemoveCap}
                  className="h-9 rounded-full text-[12px] font-semibold text-[#71717A] hover:text-rose-500 transition-colors cursor-pointer"
                >
                  Remove cap
                </button>
              )}
            </div>
          </div>
        )}
      </ModalSheet>
    </div>
  );
};
