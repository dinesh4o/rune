import React, {useEffect, useLayoutEffect, useRef, useState} from 'react';
import {
  AnimatePresence,
  animate,
  motion,
  useMotionValue,
  useTransform,
  type MotionValue,
} from 'framer-motion';
import {
  ArrowDownLeft,
  ArrowUpRight,
  Bell,
  ChevronRight,
  Eye,
  EyeOff,
  Repeat,
} from 'lucide-react';
import {BRAND_TONES} from '../data/categories';
import type {Account, AppSettings, FamilyMember, Subscription, TabId, Transaction, WorkspaceMode} from '../types';
import {
  computeMonthlySummary,
  computeSubscriptionTotals,
  daysUntilDate,
  formatCurrency,
  formatDaysCountdown,
  getCurrentMonthKey,
  nextSubscriptionToRenew,
  splitCurrencyParts,
} from '../utils/finance';
import {resolveTransactionMember} from '../utils/familyHelpers';
import {AnimatedBalance} from '../components/AnimatedBalance';
import {RuneCompanion} from '../components/RuneMark';
import {ServiceLogo} from '../components/ServiceLogo';
import {TransactionRow} from '../components/TransactionRow';
import {CARD_TRAY_HEIGHT} from '../components/TopCardPullTray';

interface HomeViewProps {
  accounts: Account[];
  accountBalances: Record<string, number>;
  totalBalance: number;
  transactions: Transaction[];
  subscriptions: Subscription[];
  settings: AppSettings;
  workspace: WorkspaceMode;
  familyName: string;
  familyMonthlyBudget: number;
  familyMembers?: FamilyMember[];
  hasFamilyPlan?: boolean;
  trayY?: MotionValue<number>;
  onOpenCardTray?: () => void;
  onToggleHideBalances: () => void;
  onOpenAddTransaction: (defaultType: 'expense' | 'income') => void;
  onOpenAddSubscription: () => void;
  onEditTransaction: (tx: Transaction) => void;
  onPaySubscription: (sub: Subscription) => void;
  onNavigate: (tab: TabId) => void;
}

const TX_ROW_HEIGHT = 72; // matches TransactionRow height + padding
const BOTTOM_NAV_RESERVE = 74; // tight clean clearance above attached bottom nav bar

export const HomeView: React.FC<HomeViewProps> = ({
  accounts,
  totalBalance,
  transactions,
  subscriptions,
  settings,
  workspace,
  familyName,
  familyMembers = [],
  hasFamilyPlan = false,
  trayY,
  onOpenCardTray,
  onToggleHideBalances,
  onOpenAddTransaction,
  onOpenAddSubscription,
  onEditTransaction,
  onPaySubscription,
  onNavigate,
}) => {
  const listWrapRef = useRef<HTMLDivElement>(null);
  const [visibleRowCount, setVisibleRowCount] = useState(4);

  // Pull-down (top card tray) & swipe-up (normal pay shortcut) gesture tracking
  const gestureStartYRef = useRef<number | null>(null);
  const gestureModeRef = useRef<'none' | 'down' | 'up'>('none');
  const bumpTriggeredRef = useRef(false);
  const lastMoveRef = useRef<{t: number; y: number}>({t: 0, y: 0});
  const velRef = useRef(0);
  // GPU-composited MotionValue eliminates 60-120 React re-renders/sec during swipe-up!
  const swipeUpMV = useMotionValue(0);
  const swipeUpY = useTransform(swipeUpMV, (v) => -v * 0.42);
  const swipeUpScale = useTransform(swipeUpMV, (v) => 1 - v * 0.0005);
  const cueOpacity = useTransform(swipeUpMV, [6, 36], [0, 1], {clamp: true});
  const cueY = useTransform(swipeUpMV, [0, 60], [8, -18], {clamp: true});
  const [releaseReady, setReleaseReady] = useState(false);

  // Smooth GPU-composited scatter transition for the top ambient glow while pulling down
  const fallbackTrayY = useMotionValue(-CARD_TRAY_HEIGHT);
  const activeTrayY = trayY ?? fallbackTrayY;
  const glowScaleX = useTransform(activeTrayY, [-CARD_TRAY_HEIGHT, 0], [1, 1.6], {clamp: true});
  const glowScaleY = useTransform(activeTrayY, [-CARD_TRAY_HEIGHT, 0], [1, 1.48], {clamp: true});
  const glowTranslateY = useTransform(activeTrayY, [-CARD_TRAY_HEIGHT, 0], [0, 96], {clamp: true});
  const glowOpacity = useTransform(activeTrayY, [-CARD_TRAY_HEIGHT, 0], [1, 0.32], {clamp: true});

  const monthKey = getCurrentMonthKey();
  const monthly = computeMonthlySummary(transactions, monthKey);
  const subTotals = computeSubscriptionTotals(subscriptions);
  const nextSub = nextSubscriptionToRenew(subscriptions);
  const nextSubDays = nextSub ? daysUntilDate(nextSub.nextBillingDate) : null;
  const parts = splitCurrencyParts(totalBalance, settings.currency, false);

  // Dynamically measure exact number of transactions that fit cleanly inside 100dvh
  useLayoutEffect(() => {
    const computeFit = () => {
      const isDesktop = window.matchMedia('(min-width: 1024px)').matches;
      if (isDesktop) {
        setVisibleRowCount(6);
        return;
      }
      const el = listWrapRef.current;
      if (!el) return;
      const top = el.getBoundingClientRect().top;
      const available = window.innerHeight - top - BOTTOM_NAV_RESERVE;
      const fit = Math.floor(available / TX_ROW_HEIGHT);
      setVisibleRowCount(Math.max(1, Math.min(8, fit)));
    };

    computeFit();
    const raf = window.requestAnimationFrame(computeFit);
    window.addEventListener('resize', computeFit);
    return () => {
      window.cancelAnimationFrame(raf);
      window.removeEventListener('resize', computeFit);
    };
  }, [nextSub]);

  // Also ensure mobile Home doesn't scroll while swiping down/up
  useEffect(() => {
    const mq = window.matchMedia('(max-width: 1023px)');
    const syncOverflow = () => {
      document.documentElement.style.overflowY = mq.matches ? 'hidden' : '';
      document.body.style.overflowY = mq.matches ? 'hidden' : '';
    };
    syncOverflow();
    mq.addEventListener('change', syncOverflow);
    return () => {
      mq.removeEventListener('change', syncOverflow);
      document.documentElement.style.overflowY = '';
      document.body.style.overflowY = '';
    };
  }, []);

  const recentTx = transactions
    .slice()
    .sort((a, b) => {
      if (a.date !== b.date) return b.date.localeCompare(a.date);
      return (b.time ?? '').localeCompare(a.time ?? '');
    })
    .slice(0, visibleRowCount);

  const accountNameById = new Map(accounts.map((a) => [a.id, a.name]));

  // Smooth liquid gesture: Pull DOWN -> Card Tray | Swipe UP -> Pay shortcut
  // Works from ANYWHERE on the Home screen (including over transaction rows).
  const didDragGestureRef = useRef(false);

  const handleGestureStart = (clientY: number, target: EventTarget | null) => {
    const el = target as HTMLElement | null;
    // Only ignore compact action controls (Pay/Receive/Subs/Eye); allow dragging on rows & empty areas!
    if (el?.closest('[data-no-swipe="true"]')) return;
    gestureStartYRef.current = clientY;
    gestureModeRef.current = 'none';
    didDragGestureRef.current = false;
    bumpTriggeredRef.current = false;
    lastMoveRef.current = {t: performance.now(), y: clientY};
    velRef.current = 0;
  };

  const handleGestureMove = (clientY: number) => {
    if (gestureStartYRef.current === null) return;
    const dy = clientY - gestureStartYRef.current;
    const now = performance.now();
    const dt = Math.max(1, now - lastMoveRef.current.t);
    velRef.current = (clientY - lastMoveRef.current.y) / dt;
    lastMoveRef.current = {t: now, y: clientY};

    // Determine direction after tiny 10px deadzone
    if (gestureModeRef.current === 'none' && Math.abs(dy) > 10) {
      gestureModeRef.current = dy > 0 ? 'down' : 'up';
      didDragGestureRef.current = true;
    }

    if (gestureModeRef.current === 'down' && trayY && onOpenCardTray) {
      // Smooth elastic resistance curve
      const raw = -CARD_TRAY_HEIGHT + dy * 1.12;
      const next = raw > 0 ? Math.pow(raw, 0.72) * 2.2 : raw;
      trayY.set(next);
      if (next > -CARD_TRAY_HEIGHT * 0.62 && !bumpTriggeredRef.current) {
        bumpTriggeredRef.current = true;
        try {
          navigator.vibrate?.(8);
        } catch {
          // Optional
        }
      } else if (next < -CARD_TRAY_HEIGHT * 0.74) {
        bumpTriggeredRef.current = false;
      }
    } else if (gestureModeRef.current === 'up') {
      const pullUp = Math.min(115, Math.max(0, Math.pow(Math.abs(dy), 0.92)));
      swipeUpMV.set(pullUp);
      if (pullUp >= 40 && !bumpTriggeredRef.current) {
        bumpTriggeredRef.current = true;
        setReleaseReady(true);
        try {
          navigator.vibrate?.(8);
        } catch {
          // Optional
        }
      } else if (pullUp < 32 && bumpTriggeredRef.current) {
        bumpTriggeredRef.current = false;
        setReleaseReady(false);
      }
    }
  };

  const handleGestureEnd = () => {
    if (gestureStartYRef.current === null) return;
    const mode = gestureModeRef.current;
    const vel = velRef.current;
    gestureStartYRef.current = null;
    gestureModeRef.current = 'none';

    if (mode === 'down' && trayY) {
      if (trayY.get() > -CARD_TRAY_HEIGHT * 0.62 || vel > 0.36) {
        onOpenCardTray?.();
      } else {
        animate(trayY, -CARD_TRAY_HEIGHT, {
          type: 'spring',
          stiffness: 380,
          damping: 32,
          mass: 0.72,
        });
      }
    } else if (mode === 'up') {
      const reached = swipeUpMV.get() >= 40 || vel < -0.45;
      animate(swipeUpMV, 0, {type: 'spring', stiffness: 420, damping: 34, mass: 0.7});
      setReleaseReady(false);
      if (reached) {
        onOpenAddTransaction('expense');
      }
    } else {
      animate(swipeUpMV, 0, {type: 'spring', stiffness: 420, damping: 34, mass: 0.7});
      setReleaseReady(false);
    }

    if (didDragGestureRef.current) {
      window.setTimeout(() => {
        didDragGestureRef.current = false;
      }, 60);
    }
  };

  const heroSection = (
    <motion.section
      initial={{opacity: 0, y: 10}}
      animate={{opacity: 1, y: 0}}
      transition={{duration: 0.3, ease: [0.16, 1, 0.3, 1]}}
      className="relative pt-10 lg:pt-6 pb-6 px-1 flex flex-col items-center lg:items-start text-center lg:text-left select-none"
    >
      {/* Subtle small top-horizon ambient amber glow that scatters smoothly on pull-down */}
      <motion.div
        aria-hidden="true"
        className="pointer-events-none fixed top-[-24px] left-1/2 -translate-x-1/2 w-[115vw] max-w-[560px] h-[185px] z-0 will-change-transform"
        style={{
          scaleX: glowScaleX,
          scaleY: glowScaleY,
          y: glowTranslateY,
          opacity: glowOpacity,
          transformOrigin: '50% 0%',
        }}
      >
        <motion.div
          animate={{opacity: [0.82, 1, 0.82]}}
          transition={{duration: 6, repeat: Infinity, ease: 'easeInOut'}}
          className="w-full h-full"
          style={{
            background:
              settings.theme === 'dark'
                ? 'radial-gradient(ellipse 62% 72% at 50% 8%, rgba(255, 184, 0, 0.34) 0%, rgba(217, 119, 6, 0.14) 40%, transparent 74%)'
                : 'radial-gradient(ellipse 62% 72% at 50% 8%, rgba(255, 184, 0, 0.24) 0%, rgba(255, 214, 102, 0.10) 44%, transparent 76%)',
            filter: 'blur(22px)',
          }}
        />
      </motion.div>

      {/* Whisper-quiet top grab handle (mobile pull-down gesture only) */}
      {onOpenCardTray && (
        <button
          type="button"
          onClick={onOpenCardTray}
          aria-label="Open cards"
          className="relative z-10 mb-8 py-1.5 px-5 cursor-pointer lg:hidden"
        >
          <span className="block w-9 h-1 rounded-full bg-black/15 dark:bg-white/22" />
        </button>
      )}

      {/* Label + Hide toggle (ONLY hides the balance number!) */}
      <div className="relative z-10 inline-flex items-center gap-1.5 text-[13px] font-medium text-[#71717A] dark:text-[#8E8E98]">
        <span>{workspace === 'family' ? `${familyName}` : 'Total balance'}</span>
        <motion.button
          type="button"
          whileTap={{scale: 0.84}}
          onClick={onToggleHideBalances}
          className="w-6 h-6 rounded-full inline-flex items-center justify-center hover:bg-black/5 dark:hover:bg-white/10 transition-colors cursor-pointer"
          aria-label={settings.hideBalances ? 'Show balance' : 'Hide balance'}
        >
          <AnimatePresence mode="wait" initial={false}>
            <motion.span
              key={settings.hideBalances ? 'eye-off' : 'eye-on'}
              initial={{opacity: 0, scale: 0.65, rotate: -18}}
              animate={{opacity: 1, scale: 1, rotate: 0}}
              exit={{opacity: 0, scale: 0.65, rotate: 18}}
              transition={{duration: 0.18, ease: [0.22, 1, 0.36, 1]}}
              className="inline-flex"
            >
              {settings.hideBalances ? (
                <EyeOff className="w-3.5 h-3.5" />
              ) : (
                <Eye className="w-3.5 h-3.5" />
              )}
            </motion.span>
          </AnimatePresence>
        </motion.button>
      </div>

      {/* Hero crisp balance with staggered blur-to-sharp hide & reveal transition */}
      <AnimatedBalance
        sign={parts.sign}
        symbol={parts.symbol}
        whole={parts.whole}
        decimals={parts.decimals}
        hidden={settings.hideBalances}
        onToggle={onToggleHideBalances}
      />

      {/* Clean icon-paired monthly flow pills */}
      <button
        type="button"
        onClick={() => onNavigate('insights')}
        className="mt-5 inline-flex items-center gap-2 cursor-pointer active:scale-96 transition-transform"
        aria-label="View monthly stats"
      >
        <span className="h-8 px-3.5 rounded-full bg-[#EFEFEB] dark:bg-[#14141A] border border-black/[0.04] dark:border-[#22222B] inline-flex items-center gap-1.5 text-[12px] font-semibold tabular-nums text-[#16A34A] dark:text-[#22C55E]">
          <ArrowDownLeft className="w-3.5 h-3.5" strokeWidth={2.4} />
          {formatCurrency(monthly.income, settings.currency)}
        </span>
        <span className="h-8 px-3.5 rounded-full bg-[#EFEFEB] dark:bg-[#14141A] border border-black/[0.04] dark:border-[#22222B] inline-flex items-center gap-1.5 text-[12px] font-semibold tabular-nums text-[#111113] dark:text-white">
          <ArrowUpRight className="w-3.5 h-3.5 text-[#FFB800]" strokeWidth={2.4} />
          {formatCurrency(monthly.expenses, settings.currency)}
        </span>
      </button>

      {/* Modern 3-button horizontal pill bar: Pay (primary) · Receive · Subs */}
      <div data-no-swipe="true" className="mt-7 w-full max-w-[356px] grid grid-cols-[1.3fr_1fr_1fr] gap-2.5">
        <motion.button
          type="button"
          whileTap={{scale: 0.94}}
          onClick={() => onOpenAddTransaction('expense')}
          className="h-12 rounded-full bg-[#FFB800] hover:bg-[#FFC426] text-[#0A0A0C] text-[14px] font-bold inline-flex items-center justify-center gap-1.5 cursor-pointer transition-colors"
        >
          <ArrowUpRight className="w-[18px] h-[18px]" strokeWidth={2.5} />
          <span>Pay</span>
        </motion.button>

        <motion.button
          type="button"
          whileTap={{scale: 0.94}}
          onClick={() => onOpenAddTransaction('income')}
          className="h-12 rounded-full bg-[#EFEFEB] dark:bg-[#16161C] border border-black/[0.05] dark:border-[#24242E] text-[#111113] dark:text-white text-[13px] font-semibold inline-flex items-center justify-center gap-1.5 cursor-pointer"
        >
          <ArrowDownLeft className="w-4 h-4 text-[#16A34A] dark:text-[#22C55E]" strokeWidth={2.3} />
          <span>Receive</span>
        </motion.button>

        <motion.button
          type="button"
          whileTap={{scale: 0.94}}
          onClick={onOpenAddSubscription}
          className="h-12 rounded-full bg-[#EFEFEB] dark:bg-[#16161C] border border-black/[0.05] dark:border-[#24242E] text-[#111113] dark:text-white text-[13px] font-semibold inline-flex items-center justify-center gap-1.5 cursor-pointer"
        >
          <Repeat className="w-4 h-4 opacity-75" strokeWidth={2.2} />
          <span>Subs</span>
        </motion.button>
      </div>
    </motion.section>
  );

  // Compact solid matte next-renewal strip
  const nextUpCard = nextSub ? (
    <motion.section
      initial={{opacity: 0, y: 8}}
      animate={{opacity: 1, y: 0}}
      transition={{duration: 0.28, delay: 0.05}}
      className="rounded-[20px] bg-white dark:bg-[#121216] border border-black/[0.06] dark:border-[#1E1E26] px-4 py-3 flex items-center gap-3"
    >
      <ServiceLogo
        name={nextSub.name}
        size="sm"
        customLogoUrl={nextSub.customLogoUrl}
        fallbackInitial={nextSub.brandInitial}
        fallbackBg={BRAND_TONES[nextSub.brandTone ?? 'ink'].bg}
        fallbackFg={BRAND_TONES[nextSub.brandTone ?? 'ink'].text}
      />
      <div className="min-w-0 flex-1">
        <div className="flex items-center gap-1.5">
          <Bell className="w-3 h-3 text-[#FFB800]" strokeWidth={2.5} />
          <p className="text-[13px] font-semibold text-[#111113] dark:text-white truncate">
            {nextSub.name}
          </p>
        </div>
        <p className="text-[11px] text-[#71717A] dark:text-[#7A7A85] tabular-nums">
          {formatDaysCountdown(nextSubDays ?? 0)} · {formatCurrency(nextSub.amount, settings.currency)}
        </p>
      </div>
      <motion.button
        type="button"
        whileTap={{scale: 0.92}}
        onClick={() => onPaySubscription(nextSub)}
        className="h-8 px-3.5 rounded-full bg-[#111113] dark:bg-white text-white dark:text-[#0A0A0C] text-[12px] font-bold whitespace-nowrap cursor-pointer"
      >
        Paid
      </motion.button>
    </motion.section>
  ) : null;

  const desktopSide = (
    <div className="hidden lg:flex lg:col-span-5 min-w-0 flex-col gap-4">
      <section className="rounded-[24px] bg-white dark:bg-[#121216] border border-black/[0.06] dark:border-[#1E1E26] p-6 flex items-center justify-between gap-4">
        <div className="min-w-0">
          <p className="font-display text-2xl font-bold tracking-[-0.03em] leading-tight">
            {workspace === 'family' ? 'Shared clarity.' : 'Spend smart.'}
          </p>
          <button
            type="button"
            onClick={() => onNavigate('subs')}
            className="mt-2 inline-flex items-center gap-1 text-xs font-medium text-[#71717A] dark:text-[#9E9EA7] cursor-pointer hover:text-[#111113] dark:hover:text-white transition-colors"
          >
            {subTotals.activeCount} active subs ·{' '}
            {formatCurrency(subTotals.monthlyTotal, settings.currency)}/mo
            <ChevronRight className="w-3.5 h-3.5" />
          </button>
        </div>
        <RuneCompanion pose="happy" className="w-[74px] h-[74px] shrink-0" />
      </section>
      {nextUpCard}
    </div>
  );

  // Viewport-fitted flat FamPay Recent list (never overflows vertically on mobile!)
  const activitySection = (
    <motion.section
      initial={{opacity: 0, y: 10}}
      animate={{opacity: 1, y: 0}}
      transition={{duration: 0.3, delay: 0.08}}
      className="pt-4 px-0.5"
    >
      <div className="flex items-center justify-between gap-2 pb-2.5 border-b border-black/[0.08] dark:border-[#1E1E26]">
        <h2 className="font-display text-[19px] font-bold tracking-[-0.025em] text-[#111113] dark:text-white">
          Recent
        </h2>
        <button
          type="button"
          onClick={() => onNavigate('activity')}
          className="text-[13px] font-semibold text-[#71717A] dark:text-[#8E8E98] hover:text-[#111113] dark:hover:text-white inline-flex items-center gap-0.5 cursor-pointer"
        >
          History
          <ChevronRight className="w-3.5 h-3.5" />
        </button>
      </div>

      <div ref={listWrapRef} className="flex flex-col pt-1">
        {recentTx.length === 0 ? (
          <div className="py-10 flex flex-col items-center text-center">
            <RuneCompanion pose="calm" className="w-16 h-16 mb-3 text-[#18181B] dark:text-[#F4F4F5]" />
            <p className="text-sm font-semibold text-[#111113] dark:text-[#FAFAFA]">
              No entries yet
            </p>
            <p className="text-xs text-[#71717A] dark:text-[#8E8E98] mt-1 mb-4">
              Tap Pay or swipe up to log your first expense.
            </p>
          </div>
        ) : (
          recentTx.map((tx) => {
            const member = hasFamilyPlan || workspace === 'family'
              ? resolveTransactionMember(tx, familyMembers)
              : null;
            return (
              <TransactionRow
                key={tx.id}
                transaction={tx}
                currency={settings.currency}
                hideBalances={false}
                onSelect={onEditTransaction}
                accountName={accountNameById.get(tx.accountId)}
                member={member}
              />
            );
          })
        )}
      </div>
    </motion.section>
  );

  return (
    <motion.div
      onPointerDown={(e) => {
        if (e.pointerType === 'touch') return; // Handled natively by touch events below (prevents double-firing)
        handleGestureStart(e.clientY, e.target);
      }}
      onPointerMove={(e) => {
        if (e.pointerType === 'touch') return;
        handleGestureMove(e.clientY);
      }}
      onPointerUp={(e) => {
        if (e.pointerType === 'touch') return;
        handleGestureEnd();
      }}
      onPointerCancel={(e) => {
        if (e.pointerType === 'touch') return;
        handleGestureEnd();
      }}
      onTouchStart={(e) => {
        if (e.touches[0]) handleGestureStart(e.touches[0].clientY, e.target);
      }}
      onTouchMove={(e) => {
        if (e.touches[0]) handleGestureMove(e.touches[0].clientY);
      }}
      onTouchEnd={handleGestureEnd}
      onTouchCancel={handleGestureEnd}
      onClickCapture={(e) => {
        if (didDragGestureRef.current) {
          e.preventDefault();
          e.stopPropagation();
        }
      }}
      className="relative grid grid-cols-1 lg:grid-cols-12 gap-5 lg:gap-6 items-start w-full min-w-0 min-h-[calc(100dvh-86px)] lg:min-h-0 touch-none lg:touch-auto"
      style={{
        y: swipeUpY,
        scale: swipeUpScale,
        willChange: 'transform',
      }}
    >
      <div className="min-w-0 lg:col-span-7 flex flex-col gap-5">
        {heroSection}
        <div className="lg:hidden">{nextUpCard}</div>
        {activitySection}
      </div>

      {desktopSide}

      {/* Whisper-quiet GPU swipe-up pay shortcut cue */}
      <motion.div
        aria-hidden="true"
        className="lg:hidden pointer-events-none fixed left-1/2 -translate-x-1/2 bottom-[82px] z-30 h-8 px-4 rounded-full bg-[#FFB800] text-[#0A0A0C] text-[12px] font-bold inline-flex items-center gap-1.5 shadow-[0_8px_24px_rgba(255,184,0,0.35)]"
        style={{
          opacity: cueOpacity,
          y: cueY,
        }}
      >
        <ArrowUpRight className="w-3.5 h-3.5" strokeWidth={2.5} />
        <span>{releaseReady ? 'Release to pay' : 'Swipe up to pay'}</span>
      </motion.div>
    </motion.div>
  );
};
