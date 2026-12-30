import React, {useCallback, useEffect, useMemo, useRef, useState} from 'react';
import {
  AnimatePresence,
  motion,
  useDragControls,
  useMotionValue,
  useReducedMotion,
  useTransform,
} from 'framer-motion';
import {
  ArrowUp,
  Calendar,
  Check,
  Delete,
  MessageSquarePlus,
  Trash2,
  X,
} from 'lucide-react';
import {AccountWheelPicker} from './AccountWheelPicker';
import {CATEGORIES, CURRENCIES} from '../data/categories';
import type {
  Account,
  CategoryId,
  CurrencyCode,
  SwipeGlowPreference,
  Transaction,
  TransactionType,
  WorkspaceMode,
} from '../types';
import {
  appendCalculatorToken,
  evaluateExpression,
  normalizeKeyboardKey,
} from '../utils/calculator';
import {
  formatCurrency,
  formatRelativeDateLabel,
  getTodayISO,
  splitCurrencyParts,
} from '../utils/finance';
import {
  EXPENSE_NOTE_CHIPS,
  INCOME_NOTE_CHIPS,
  inferCategoryFromNote,
  stripEmojis,
} from '../utils/noteHelpers';

interface TransactionModalProps {
  open: boolean;
  onClose: () => void;
  accounts: Account[];
  accountBalances?: Record<string, number>;
  recentTransactions?: Transaction[];
  currency: CurrencyCode;
  swipeGlowPreference?: SwipeGlowPreference;
  activeWorkspace?: WorkspaceMode;
  familyPrivacyDefault?: 'private' | 'shared';
  initialTransaction?: Transaction | null;
  defaultType?: TransactionType;
  defaultAccountId?: string;
  onSave: (tx: Omit<Transaction, 'id'>, existingId?: string) => void;
  onDelete?: (id: string) => void;
  onOpenReceiptAfterSave?: (tx: Omit<Transaction, 'id'>) => void;
}

type LiftPhase = 'idle' | 'dragging' | 'sending' | 'counting' | 'done';

const KEYPAD_ROWS: Array<Array<string>> = [
  ['1', '2', '3'],
  ['4', '5', '6'],
  ['7', '8', '9'],
  ['.', '0', 'BACKSPACE'],
];

const NOTE_MAX_LEN = 50;

function getYesterdayISO(): string {
  const d = new Date();
  d.setDate(d.getDate() - 1);
  return getTodayISO(d);
}

function formatDisplayDigits(expr: string): string {
  const [intPart, decPart] = expr.split('.');
  const formattedInt = Number(intPart || '0').toLocaleString('en-US');
  if (decPart !== undefined) return `${formattedInt}.${decPart}`;
  return formattedInt;
}

function formatNowTimestamp(): string {
  const now = new Date();
  const datePart = now.toLocaleDateString('en-GB', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  });
  const timePart = `${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}`;
  return `${datePart} · ${timePart}`;
}

export const TransactionModal: React.FC<TransactionModalProps> = ({
  open,
  onClose,
  accounts,
  accountBalances = {},
  currency,
  activeWorkspace = 'personal',
  initialTransaction,
  defaultType = 'expense',
  defaultAccountId,
  onSave,
  onDelete,
  onOpenReceiptAfterSave,
}) => {
  const prefersReducedMotion = useReducedMotion();
  const [type, setType] = useState<TransactionType>(defaultType);
  const [expression, setExpression] = useState('0');
  const [digitTick, setDigitTick] = useState(0);
  const [lastPressedKey, setLastPressedKey] = useState<string | null>(null);
  const [note, setNote] = useState('');
  const [categoryOverride, setCategoryOverride] = useState<CategoryId | null>(null);
  const [accountId, setAccountId] = useState(defaultAccountId ?? accounts[0]?.id ?? '');
  const [date, setDate] = useState(getTodayISO());
  const [split, setSplit] = useState(false);
  const [showNoteSheet, setShowNoteSheet] = useState(false);
  const [error, setError] = useState('');
  const [shakeAmount, setShakeAmount] = useState(false);

  // Single-screen Frost Lift-to-Add state
  const [phase, setPhase] = useState<LiftPhase>('idle');
  const [dragLift, setDragLift] = useState(0);
  const [dragX, setDragX] = useState(0);
  const [displayAmount, setDisplayAmount] = useState(0);
  const [isDark, setIsDark] = useState(() =>
    typeof document !== 'undefined' ? document.documentElement.classList.contains('dark') : true,
  );

  const panelRef = useRef<HTMLDivElement>(null);
  const didSaveRef = useRef(false);
  const lastSavedPayloadRef = useRef<Omit<Transaction, 'id'> | null>(null);
  const noteInputRef = useRef<HTMLInputElement>(null);

  const liftPointerIdRef = useRef<number | null>(null);
  const liftStartRef = useRef<{x: number; y: number} | null>(null);
  const liftSamplesRef = useRef<Array<{t: number; y: number}>>([]);
  const liftMovedRef = useRef(false);
  const liftHapticRef = useRef(false);
  const timersRef = useRef<number[]>([]);
  const countRafRef = useRef<number | null>(null);

  // Drag-down-to-close sheet controls
  const dragControls = useDragControls();
  const sheetY = useMotionValue(0);
  const backdropOpacity = useTransform(sheetY, [0, 320], [1, 0]);

  useEffect(() => {
    if (typeof document === 'undefined') return;
    const sync = () => setIsDark(document.documentElement.classList.contains('dark'));
    sync();
    const obs = new MutationObserver(sync);
    obs.observe(document.documentElement, {attributes: true, attributeFilter: ['class']});
    return () => obs.disconnect();
  }, []);

  const clearTimers = useCallback(() => {
    for (const id of timersRef.current) window.clearTimeout(id);
    timersRef.current = [];
    if (countRafRef.current !== null) {
      window.cancelAnimationFrame(countRafRef.current);
      countRafRef.current = null;
    }
  }, []);

  useEffect(() => () => clearTimers(), [clearTimers]);

  const amountValue = useMemo(() => evaluateExpression(expression), [expression]);
  const currencyMeta = CURRENCIES[currency];
  const selectedAccount = accounts.find((a) => a.id === accountId) ?? accounts[0];
  const selectedAccountBalance = selectedAccount ? accountBalances[selectedAccount.id] ?? 0 : 0;
  const noteChips = type === 'income' ? INCOME_NOTE_CHIPS : EXPENSE_NOTE_CHIPS;

  const effectiveCategory: CategoryId = useMemo(() => {
    if (categoryOverride) return categoryOverride;
    if (note.trim()) return inferCategoryFromNote(note, type);
    return type === 'income' ? 'transfer' : 'dining';
  }, [categoryOverride, note, type]);

  // Locked Frost palette in dark mode (untouched); distinct brushed silver effect in light mode ONLY
  const frost = isDark
    ? {
        core: 'rgba(255, 255, 255, 0.94)',
        mid: 'rgba(226, 232, 240, 0.45)',
        edgeTop: 'rgba(241, 245, 249, 0.78)',
        edgeSide: 'rgba(203, 213, 225, 0.66)',
        edgeBottom: 'rgba(255, 255, 255, 0.92)',
        glowRgb: '226, 232, 240',
        secondaryRgb: '148, 163, 184',
        check: '#FFFFFF',
      }
    : {
        core: 'rgba(71, 85, 105, 0.82)',
        mid: 'rgba(148, 163, 184, 0.68)',
        edgeTop: 'rgba(51, 65, 85, 0.88)',
        edgeSide: 'rgba(100, 116, 139, 0.82)',
        edgeBottom: 'rgba(30, 41, 59, 0.92)',
        glowRgb: '71, 85, 105',
        secondaryRgb: '148, 163, 184',
        check: '#0F172A',
      };

  useEffect(() => {
    if (!open) return;
    clearTimers();
    sheetY.set(0);
    setPhase('idle');
    setDragLift(0);
    setDragX(0);
    setDisplayAmount(0);
    setError('');
    setShakeAmount(false);
    setShowNoteSheet(false);
    didSaveRef.current = false;

    if (initialTransaction) {
      setType(initialTransaction.type);
      setExpression(String(initialTransaction.amount));
      setNote(initialTransaction.note ?? initialTransaction.title ?? '');
      setCategoryOverride(initialTransaction.category);
      setAccountId(initialTransaction.accountId);
      setDate(initialTransaction.date);
      setSplit(Boolean(initialTransaction.split));
    } else {
      setType(defaultType);
      setExpression('0');
      setNote('');
      setCategoryOverride(null);
      setAccountId(defaultAccountId ?? accounts[0]?.id ?? '');
      setDate(getTodayISO());
      setSplit(false);
    }
  }, [open, initialTransaction, defaultType, defaultAccountId, accounts, sheetY, clearTimers]);

  useEffect(() => {
    if (!open) return;
    document.body.style.overflow = 'hidden';
    return () => {
      document.body.style.overflow = '';
    };
  }, [open]);

  const triggerShake = useCallback(() => {
    setShakeAmount(false);
    window.requestAnimationFrame(() => setShakeAmount(true));
    window.setTimeout(() => setShakeAmount(false), 380);
  }, []);

  const handleToken = useCallback(
    (token: string) => {
      if (phase === 'sending' || phase === 'counting' || phase === 'done') return;
      setError('');
      setLastPressedKey(token);
      window.setTimeout(() => {
        setLastPressedKey((cur) => (cur === token ? null : cur));
      }, 170);
      setExpression((prev) => {
        const next = appendCalculatorToken(prev, token);
        if (next !== prev) setDigitTick((t) => t + 1);
        return next;
      });
    },
    [phase],
  );

  const startCountUp = useCallback(
    (target: number) => {
      if (prefersReducedMotion || target <= 0) {
        setDisplayAmount(target);
        return;
      }
      const startTime = performance.now();
      const duration = 700;
      const tick = (now: number) => {
        const t = Math.min(1, (now - startTime) / duration);
        const eased = 1 - Math.pow(1 - t, 3.6);
        setDisplayAmount(target * eased);
        if (t < 1) {
          countRafRef.current = window.requestAnimationFrame(tick);
        } else {
          setDisplayAmount(target);
          countRafRef.current = null;
        }
      };
      countRafRef.current = window.requestAnimationFrame(tick);
    },
    [prefersReducedMotion],
  );

  const triggerSaveAndLaunch = useCallback(() => {
    if (didSaveRef.current) return;
    if (amountValue <= 0) {
      setError('Enter an amount first');
      triggerShake();
      setPhase('idle');
      setDragLift(0);
      setDragX(0);
      return;
    }

    didSaveRef.current = true;
    setShowNoteSheet(false);
    setError('');
    const now = new Date();
    const time =
      initialTransaction?.time ??
      `${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}`;
    const finalTitle = stripEmojis(note) || note.trim() || CATEGORIES[effectiveCategory].label;

    const payload: Omit<Transaction, 'id'> = {
      title: finalTitle,
      amount: amountValue,
      type,
      category: effectiveCategory,
      accountId: accountId || accounts[0]?.id || '',
      date,
      time,
      note: note.trim() || undefined,
      split: type === 'expense' && split ? true : undefined,
      subscriptionId: initialTransaction?.subscriptionId,
      workspace: activeWorkspace,
      memberId: initialTransaction?.memberId,
    };
    lastSavedPayloadRef.current = payload;
    onSave(payload, initialTransaction?.id);

    try {
      navigator.vibrate?.([14, 24, 18]);
    } catch {
      // Optional
    }

    if (prefersReducedMotion) {
      setDisplayAmount(amountValue);
      setPhase('done');
      setDragLift(0);
      setDragX(0);
      return;
    }

    setPhase('sending');
    setDragX(0);

    const t1 = window.setTimeout(() => {
      setPhase('counting');
      startCountUp(amountValue);
    }, 560);

    const t2 = window.setTimeout(() => {
      setDisplayAmount(amountValue);
      setPhase('done');
    }, 1360);

    timersRef.current.push(t1, t2);
  }, [
    amountValue,
    note,
    effectiveCategory,
    type,
    accountId,
    accounts,
    date,
    split,
    activeWorkspace,
    initialTransaction,
    onSave,
    triggerShake,
    prefersReducedMotion,
    startCountUp,
  ]);

  // Keyboard shortcuts
  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      const isLit = phase === 'sending' || phase === 'counting' || phase === 'done';
      if (e.key === 'Escape') {
        if (showNoteSheet) setShowNoteSheet(false);
        else if (phase === 'idle' || phase === 'done') onClose();
        return;
      }
      const tag = (e.target as HTMLElement | null)?.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return;
      if (!isLit && !showNoteSheet) {
        if (e.key === 'Enter') {
          e.preventDefault();
          triggerSaveAndLaunch();
          return;
        }
        const token = normalizeKeyboardKey(e.key);
        if (token && token !== 'CLEAR') {
          e.preventDefault();
          handleToken(token);
        }
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, phase, showNoteSheet, onClose, triggerSaveAndLaunch, handleToken]);

  const getPullDistance = () => {
    const h = panelRef.current?.clientHeight ?? 760;
    return Math.max(150, Math.min(240, h * 0.34));
  };

  const handleLiftDown = (e: React.PointerEvent<HTMLButtonElement>) => {
    if (amountValue <= 0) {
      triggerSaveAndLaunch(); // Shows "Enter an amount first" + shake
      return;
    }
    if (didSaveRef.current) return;
    e.stopPropagation();
    liftPointerIdRef.current = e.pointerId;
    liftStartRef.current = {x: e.clientX, y: e.clientY};
    liftSamplesRef.current = [{t: performance.now(), y: e.clientY}];
    liftMovedRef.current = false;
    liftHapticRef.current = false;
    setPhase('dragging');
    try {
      e.currentTarget.setPointerCapture(e.pointerId);
    } catch {
      // Ignore synthetic events
    }
  };

  const handleLiftMove = (e: React.PointerEvent<HTMLButtonElement>) => {
    if (phase !== 'dragging' || !liftStartRef.current || didSaveRef.current) return;
    if (liftPointerIdRef.current !== null && e.pointerId !== liftPointerIdRef.current) return;

    const dy = liftStartRef.current.y - e.clientY;
    const dx = e.clientX - liftStartRef.current.x;
    if (Math.abs(dy) > 6 || Math.abs(dx) > 6) liftMovedRef.current = true;

    const now = performance.now();
    liftSamplesRef.current.push({t: now, y: e.clientY});
    if (liftSamplesRef.current.length > 8) liftSamplesRef.current.shift();

    const raw = dy / getPullDistance();
    const easedLift = raw <= 0 ? raw * 0.12 : raw <= 0.88 ? raw : 0.88 + (raw - 0.88) * 0.3;
    const clampedLift = Math.max(-0.05, Math.min(1.05, easedLift));
    const normX = Math.max(-1, Math.min(1, dx / 130));

    setDragLift(clampedLift);
    setDragX(normX);

    if (clampedLift >= 0.38 && !liftHapticRef.current) {
      liftHapticRef.current = true;
      try {
        navigator.vibrate?.(10);
      } catch {
        // Optional
      }
    } else if (clampedLift < 0.3) {
      liftHapticRef.current = false;
    }
  };

  const handleLiftUp = () => {
    if (phase !== 'dragging') return;
    liftPointerIdRef.current = null;

    let velocityUp = 0;
    const samples = liftSamplesRef.current;
    if (samples.length >= 2) {
      const oldest = samples[0];
      const newest = samples[samples.length - 1];
      velocityUp = (oldest.y - newest.y) / Math.max(1, newest.t - oldest.t);
    }

    const moved = liftMovedRef.current;
    liftStartRef.current = null;

    if (!moved || dragLift >= 0.38 || (dragLift >= 0.18 && velocityUp > 0.6)) {
      triggerSaveAndLaunch();
    } else {
      setPhase('idle');
      setDragLift(0);
      setDragX(0);
    }
  };

  const todayISO = getTodayISO();
  const yesterdayISO = getYesterdayISO();
  const dateDisplay = formatRelativeDateLabel(date);

  const delta = type === 'income' ? amountValue : -amountValue;
  const projectedBalance = Math.round((selectedAccountBalance + delta) * 100) / 100;
  const countingParts = useMemo(
    () => splitCurrencyParts(phase === 'done' ? amountValue : displayAmount, currency),
    [amountValue, currency, displayAmount, phase],
  );
  const targetParts = useMemo(() => splitCurrencyParts(amountValue, currency), [amountValue, currency]);

  const canLift = amountValue > 0;
  const isEntry = phase === 'idle' || phase === 'dragging';
  const isLit = phase === 'sending' || phase === 'counting' || phase === 'done';
  const isAuraActive = phase === 'sending' || phase === 'counting';
  const readyToRelease = dragLift >= 0.38;
  const maxHandleTravel = Math.min(240, (panelRef.current?.clientHeight ?? 760) * 0.36);

  const edgeProgress = isAuraActive
    ? 1
    : phase === 'done'
    ? 0
    : canLift
    ? Math.max(0.18, Math.min(1, dragLift * 1.2 + 0.18))
    : 0;
  const bottomPoolHeight = isAuraActive
    ? '42%'
    : phase === 'done'
    ? '24%'
    : `${Math.round(28 + Math.max(0, dragLift) * 44)}%`;
  const bottomPoolOpacity = isAuraActive
    ? isDark
      ? 0.42
      : 0.68
    : phase === 'done' || !canLift
    ? 0
    : Math.min(isDark ? 0.92 : 0.88, (isDark ? 0.56 : 0.58) + Math.max(0, dragLift) * 0.34);

  const entryFadeOpacity = isEntry
    ? Math.max(0.08, 1 - Math.max(0, dragLift) * 1.25)
    : 0;

  const doneSubtitle = initialTransaction
    ? `Updated · ${selectedAccount?.name ?? 'Ledger'}`
    : note.trim()
    ? `${note.trim()} · Balance ${formatCurrency(projectedBalance, currency)}`
    : `Balance ${formatCurrency(projectedBalance, currency)}`;

  return (
    <AnimatePresence>
      {open && (
        <div
          className="fixed inset-0 z-50 flex items-end sm:items-center justify-center p-0 sm:p-4"
          role="dialog"
          aria-modal="true"
          aria-label={initialTransaction ? 'Edit entry' : type === 'income' ? 'Add income' : 'Add expense'}
        >
          {/* Smooth GPU-fast backdrop (removed full-screen blur-md that caused tap lag on Android!) */}
          <motion.div
            key="tx-sheet-backdrop"
            initial={{opacity: 0}}
            animate={{opacity: 1}}
            exit={{opacity: 0}}
            transition={{duration: 0.16, ease: 'easeOut'}}
            style={{opacity: backdropOpacity, willChange: 'opacity'}}
            onClick={() => {
              if (phase === 'idle' || phase === 'done') onClose();
            }}
            className="absolute inset-0 bg-black/48 dark:bg-black/76"
          />

          {/* Single-screen draggable sheet with integrated Frost Lift-to-Add aurora */}
          <motion.div
            ref={panelRef}
            key="tx-sheet-panel"
            initial={{y: '100%'}}
            animate={{y: 0}}
            exit={{y: '100%'}}
            transition={{type: 'spring', stiffness: 450, damping: 38, mass: 0.72}}
            drag={phase === 'idle' || phase === 'done' ? 'y' : false}
            dragListener={false}
            dragControls={dragControls}
            dragConstraints={{top: 0, bottom: 0}}
            dragElastic={{top: 0.03, bottom: 0.85}}
            style={{
              y: sheetY,
              willChange: 'transform',
              boxShadow: isAuraActive
                ? isDark
                  ? `inset 0 0 0 1.5px rgba(${frost.glowRgb}, 0.85), inset 0 0 28px rgba(${frost.glowRgb}, 0.52), inset 0 0 72px rgba(${frost.secondaryRgb}, 0.34)`
                  : `inset 0 0 0 2px rgba(71, 85, 105, 0.78), inset 0 0 28px rgba(100, 116, 139, 0.48), inset 0 0 82px rgba(148, 163, 184, 0.42)`
                : phase === 'done' || !canLift
                ? isDark
                  ? 'inset 0 0 0 1px rgba(255,255,255,0.08)'
                  : 'inset 0 0 0 1px rgba(0,0,0,0.06)'
                : isDark
                ? `inset 0 0 0 1px rgba(255,255,255,${0.09 + edgeProgress * 0.28}), inset 0 ${-14 - edgeProgress * 22}px ${34 + edgeProgress * 32}px -18px rgba(${frost.glowRgb}, ${0.42 + edgeProgress * 0.44})`
                : `inset 0 0 0 1.5px rgba(71,85,105,${0.18 + edgeProgress * 0.46}), inset 0 ${-16 - edgeProgress * 22}px ${36 + edgeProgress * 34}px -16px rgba(71,85,105,${0.32 + edgeProgress * 0.38})`,
              transition:
                phase === 'dragging'
                  ? 'none'
                  : phase === 'done'
                  ? 'box-shadow 700ms cubic-bezier(0.22, 1, 0.36, 1)'
                  : 'box-shadow 460ms cubic-bezier(0.16, 1, 0.3, 1)',
            }}
            onDragEnd={(_, info) => {
              if (info.offset.y > 120 || info.velocity.y > 420) {
                onClose();
              }
            }}
            className="relative z-10 w-full h-[96dvh] sm:max-w-[440px] sm:h-[780px] sm:max-h-[92dvh] lg:max-w-[540px] lg:h-[700px] rounded-t-[36px] sm:rounded-[34px] overflow-hidden bg-[#F7F7F5] dark:bg-[#060608] text-[#111113] dark:text-white border-t sm:border border-black/[0.08] dark:border-white/[0.1] sm:shadow-[0_32px_100px_rgba(0,0,0,0.28)] dark:sm:shadow-[0_32px_100px_rgba(0,0,0,0.75)] flex flex-col select-none"
          >
            {/* ── FROST AURORA LAYERS (live on the amount screen!) ── */}
            {/* Top bloom */}
            <motion.div
              aria-hidden="true"
              className="pointer-events-none absolute -top-16 left-1/2 -translate-x-1/2 w-[130%] h-[220px] rounded-full"
              animate={{
                opacity: isAuraActive ? (isDark ? 0.92 : 0.82) : phase === 'done' ? 0 : edgeProgress * (isDark ? 0.25 : 0.48),
                scale: isAuraActive ? 1.06 : phase === 'done' ? 0.88 : 0.86 + edgeProgress * 0.18,
              }}
              transition={{duration: phase === 'done' ? 0.7 : 0.46, ease: [0.22, 1, 0.36, 1]}}
              style={{
                background: isDark
                  ? `radial-gradient(ellipse at 50% 24%, ${frost.edgeTop} 0%, rgba(${frost.secondaryRgb}, 0.28) 46%, transparent 74%)`
                  : `radial-gradient(ellipse at 50% 24%, rgba(71, 85, 105, 0.62) 0%, rgba(148, 163, 184, 0.46) 44%, rgba(203, 213, 225, 0.18) 64%, transparent 78%)`,
                filter: isDark ? 'blur(38px)' : 'blur(30px)',
              }}
            />

            {/* Left & Right climbing aurora edges */}
            <motion.div
              aria-hidden="true"
              className="pointer-events-none absolute inset-y-0 left-0 w-[34px]"
              animate={{
                opacity: isAuraActive ? (isDark ? 0.9 : 0.95) : phase === 'done' || !canLift ? 0 : edgeProgress * (isDark ? 0.88 : 0.95),
                scaleY: isAuraActive ? 1 : phase === 'done' ? 0.55 : 0.32 + edgeProgress * 0.7,
              }}
              transition={
                phase === 'dragging'
                  ? {duration: 0.04}
                  : {duration: phase === 'done' ? 0.68 : 0.45, ease: [0.22, 1, 0.36, 1]}
              }
              style={{
                transformOrigin: 'bottom center',
                background: isDark
                  ? `linear-gradient(to right, rgba(${frost.glowRgb}, 0.7) 0%, rgba(${frost.secondaryRgb}, 0.22) 48%, transparent 100%)`
                  : `linear-gradient(to right, rgba(51, 65, 85, 0.66) 0%, rgba(148, 163, 184, 0.46) 44%, rgba(203, 213, 225, 0.16) 76%, transparent 100%)`,
                filter: isDark ? 'blur(12px)' : 'blur(9px)',
              }}
            />
            <motion.div
              aria-hidden="true"
              className="pointer-events-none absolute inset-y-0 right-0 w-[34px]"
              animate={{
                opacity: isAuraActive ? (isDark ? 0.9 : 0.95) : phase === 'done' || !canLift ? 0 : edgeProgress * (isDark ? 0.88 : 0.95),
                scaleY: isAuraActive ? 1 : phase === 'done' ? 0.55 : 0.32 + edgeProgress * 0.7,
              }}
              transition={
                phase === 'dragging'
                  ? {duration: 0.04}
                  : {duration: phase === 'done' ? 0.68 : 0.45, ease: [0.22, 1, 0.36, 1]}
              }
              style={{
                transformOrigin: 'bottom center',
                background: isDark
                  ? `linear-gradient(to left, rgba(${frost.glowRgb}, 0.7) 0%, rgba(${frost.secondaryRgb}, 0.22) 48%, transparent 100%)`
                  : `linear-gradient(to left, rgba(51, 65, 85, 0.66) 0%, rgba(148, 163, 184, 0.46) 44%, rgba(203, 213, 225, 0.16) 76%, transparent 100%)`,
                filter: isDark ? 'blur(12px)' : 'blur(9px)',
              }}
            />

            {/* 360° perimeter luminous border ring — melts away swiftly on done */}
            <motion.div
              aria-hidden="true"
              className="pointer-events-none absolute inset-0 rounded-[inherit]"
              animate={{opacity: isAuraActive ? 1 : phase === 'done' ? 0 : edgeProgress * (isDark ? 0.58 : 0.92)}}
              transition={{duration: phase === 'done' ? 0.64 : 0.42, ease: [0.22, 1, 0.36, 1]}}
              style={{
                padding: isDark ? '1.5px' : '2px',
                background: isDark
                  ? `linear-gradient(180deg, ${frost.edgeTop} 0%, ${frost.edgeSide} 52%, ${frost.edgeBottom} 100%)`
                  : `linear-gradient(160deg, #334155 0%, #94A3B8 26%, #E2E8F0 48%, #64748B 74%, #1E293B 100%)`,
                WebkitMask: 'linear-gradient(#fff 0 0) content-box, linear-gradient(#fff 0 0)',
                WebkitMaskComposite: 'xor',
                maskComposite: 'exclude',
              }}
            />

            {/* Bottom Frost aurora pool right behind the ↑ button */}
            <motion.div
              aria-hidden="true"
              className="pointer-events-none absolute bottom-[-38px] left-1/2 -translate-x-1/2 w-[142%] will-change-transform"
              animate={{
                height: bottomPoolHeight,
                opacity: bottomPoolOpacity,
                scaleY: isAuraActive ? 0.85 : phase === 'done' ? 0.5 : 1 + Math.max(0, dragLift) * 0.25,
              }}
              transition={
                phase === 'dragging'
                  ? {duration: 0.04}
                  : {duration: phase === 'done' ? 0.7 : 0.48, ease: [0.22, 1, 0.36, 1]}
              }
              style={{
                transformOrigin: 'bottom center',
                background: isDark
                  ? `radial-gradient(ellipse 68% 72% at 50% 92%, ${frost.core} 0%, ${frost.mid} 34%, rgba(${frost.secondaryRgb}, 0.22) 64%, transparent 82%)`
                  : `radial-gradient(ellipse 68% 74% at 50% 92%, rgba(51, 65, 85, 0.74) 0%, rgba(100, 116, 139, 0.52) 32%, rgba(148, 163, 184, 0.34) 58%, rgba(203, 213, 225, 0.14) 76%, transparent 86%)`,
                filter: isDark ? 'blur(26px)' : 'blur(22px)',
              }}
            />

            {/* Ascending light plume chasing the ↑ button during drag */}
            {isEntry && canLift && (
              <motion.div
                aria-hidden="true"
                className="pointer-events-none absolute bottom-6 left-1/2 -translate-x-1/2 w-[200px] h-[200px] rounded-full will-change-transform"
                style={{
                  background: isDark
                    ? `radial-gradient(circle, ${frost.core} 0%, ${frost.mid} 42%, transparent 74%)`
                    : `radial-gradient(circle, rgba(226, 232, 240, 0.92) 0%, rgba(100, 116, 139, 0.56) 36%, rgba(148, 163, 184, 0.28) 60%, transparent 78%)`,
                  filter: isDark ? 'blur(32px)' : 'blur(24px)',
                  opacity: isDark
                    ? Math.max(0.22, 0.28 + dragLift * 0.6)
                    : Math.max(0.45, 0.52 + dragLift * 0.45),
                  transform: `translate3d(${(dragX * 26).toFixed(1)}px, ${(-Math.max(0, dragLift) * maxHandleTravel * 0.9).toFixed(1)}px, 0) scale(${(0.95 + Math.max(0, dragLift) * 0.35).toFixed(3)})`,
                }}
              />
            )}

            {/* ── TOP DRAG HANDLE + EXPENSE/INCOME PILL ── */}
            <motion.div
              onPointerDown={(e) => dragControls.start(e)}
              animate={{opacity: isEntry ? Math.max(0.2, 1 - dragLift * 0.9) : 0}}
              transition={phase === 'dragging' ? {duration: 0.04} : {duration: 0.28}}
              style={{pointerEvents: isEntry ? 'auto' : 'none'}}
              className="relative z-20 touch-none cursor-grab active:cursor-grabbing shrink-0 px-5 pt-3 pb-1"
            >
              <div className="flex justify-center pb-2.5">
                <span className="w-11 h-1.5 rounded-full bg-black/15 dark:bg-white/25" aria-hidden="true" />
              </div>

              <div className="grid grid-cols-[40px_1fr_40px] items-center gap-2">
                <div />

                <div
                  className="justify-self-center relative z-0 inline-flex p-1 rounded-full bg-black/[0.06] dark:bg-white/[0.08] border border-black/[0.06] dark:border-white/[0.07]"
                  onPointerDown={(e) => e.stopPropagation()}
                >
                  {(['expense', 'income'] as const).map((tabType) => {
                    const active = type === tabType;
                    return (
                      <button
                        key={tabType}
                        type="button"
                        onClick={() => {
                          setType(tabType);
                          setCategoryOverride(null);
                        }}
                        className={`relative z-10 h-8 px-5 rounded-full text-[13px] font-bold transition-colors cursor-pointer ${
                          active
                            ? tabType === 'income'
                              ? 'text-[#052e16]'
                              : 'text-[#0A0A0C]'
                            : 'text-[#52525B] dark:text-white/60 hover:text-[#111113] dark:hover:text-white/90'
                        }`}
                      >
                        {active && (
                          <motion.span
                            layoutId="tx-type-segmented-pill"
                            transition={{type: 'spring', stiffness: 460, damping: 32}}
                            className={`absolute inset-0 rounded-full ${
                              tabType === 'income' ? 'bg-emerald-400' : 'bg-[#FFB800]'
                            }`}
                          />
                        )}
                        <span className="relative z-10">
                          {tabType === 'expense' ? 'Expense' : 'Income'}
                        </span>
                      </button>
                    );
                  })}
                </div>

                <button
                  type="button"
                  onPointerDown={(e) => e.stopPropagation()}
                  onClick={onClose}
                  aria-label="Close"
                  className="justify-self-end w-9 h-9 rounded-full bg-black/[0.06] dark:bg-white/[0.08] hover:bg-black/[0.1] dark:hover:bg-white/[0.14] text-[#111113] dark:text-white/90 inline-flex items-center justify-center active:scale-90 transition-all cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
            </motion.div>

            {/* ── CENTER HERO AMOUNT + NOTE PILL (stays proud while lifting!) ── */}
            <motion.div
              animate={{
                opacity: isEntry ? 1 : 0,
                scale: phase === 'dragging' ? 1 - Math.max(0, dragLift) * 0.05 : isEntry ? 1 : 0.92,
                y: phase === 'dragging' ? -Math.max(0, dragLift) * 14 : isEntry ? 0 : -22,
              }}
              transition={phase === 'dragging' ? {duration: 0.04} : {duration: 0.3, ease: [0.16, 1, 0.3, 1]}}
              style={{pointerEvents: isEntry ? 'auto' : 'none'}}
              className="relative z-20 flex-1 flex flex-col items-center justify-center min-h-[144px] px-5"
            >
              <div className={shakeAmount ? 'animate-shake-x' : ''}>
                <motion.div
                  key={digitTick}
                  initial={{scale: 0.94, y: 4}}
                  animate={{scale: 1, y: 0}}
                  transition={{type: 'spring', stiffness: 520, damping: 28}}
                  data-testid="entry-amount-display"
                  className={`font-display font-bold tracking-[-0.045em] leading-none tabular-nums ${
                    expression.length >= 8 ? 'text-[50px]' : 'text-[64px]'
                  }`}
                >
                  <span className={expression === '0' ? 'text-black/22 dark:text-white/32' : 'text-[#111113] dark:text-white'}>
                    {currencyMeta.symbol}
                    {expression === '0' ? '0' : formatDisplayDigits(expression)}
                  </span>
                </motion.div>
              </div>

              {/* Note pill + text-only quick chips softly recede when lifting */}
              <motion.div
                animate={{opacity: entryFadeOpacity}}
                transition={phase === 'dragging' ? {duration: 0.04} : {duration: 0.25}}
                className="w-full flex flex-col items-center"
              >
                <motion.button
                  type="button"
                  whileTap={{scale: 0.95}}
                  onClick={() => {
                    setShowNoteSheet(true);
                    window.setTimeout(() => noteInputRef.current?.focus(), 160);
                  }}
                  className={`mt-3.5 h-9 max-w-[260px] px-4 rounded-full inline-flex items-center gap-2 text-[12px] font-semibold transition-all cursor-pointer ${
                    note.trim()
                      ? 'bg-[#111113] text-white dark:bg-white dark:text-[#0A0A0C] shadow-[0_6px_18px_rgba(0,0,0,0.14)] dark:shadow-[0_6px_20px_rgba(255,255,255,0.16)]'
                      : 'bg-black/[0.05] dark:bg-white/[0.06] text-[#52525B] dark:text-white/70 border border-black/[0.08] dark:border-white/[0.12] hover:bg-black/[0.08] dark:hover:bg-white/[0.1]'
                  }`}
                >
                  <MessageSquarePlus className="w-3.5 h-3.5 opacity-75 shrink-0" />
                  <span className="truncate">{note.trim() || 'Add a note'}</span>
                </motion.button>

                <div className="mt-2.5 w-full flex items-center justify-start sm:justify-center gap-1.5 overflow-x-auto no-scrollbar px-1">
                  {noteChips.slice(0, 6).map((chip) => {
                    const selected = note.trim().toLowerCase() === chip.note.toLowerCase();
                    return (
                      <motion.button
                        key={chip.label}
                        type="button"
                        whileTap={{scale: 0.92}}
                        onClick={() => {
                          setNote(selected ? '' : chip.note);
                          setCategoryOverride(selected ? null : chip.category);
                        }}
                        className={`h-7 px-3 rounded-full text-[11px] font-semibold whitespace-nowrap shrink-0 transition-all cursor-pointer ${
                          selected
                            ? 'bg-[#FFB800] text-[#0A0A0C]'
                            : 'bg-black/[0.05] dark:bg-white/[0.06] text-[#52525B] dark:text-white/65 hover:text-[#111113] dark:hover:text-white'
                        }`}
                      >
                        {chip.label}
                      </motion.button>
                    );
                  })}
                </div>

                {error && (
                  <p className="mt-2 text-xs font-semibold text-rose-500 dark:text-rose-400" role="alert">
                    {error}
                  </p>
                )}
              </motion.div>
            </motion.div>

            {/* ── ACCOUNT WHEEL + KEYPAD (softly fade & blur away during lift!) ── */}
            <motion.div
              animate={{
                opacity: entryFadeOpacity,
                scale: phase === 'dragging' ? 1 - Math.max(0, dragLift) * 0.04 : 1,
                y: phase === 'dragging' ? Math.max(0, dragLift) * 16 : 0,
              }}
              transition={phase === 'dragging' ? {duration: 0.04} : {duration: 0.28, ease: [0.16, 1, 0.3, 1]}}
              style={{
                pointerEvents: isEntry ? 'auto' : 'none',
                filter: phase === 'dragging' && dragLift > 0.05 ? `blur(${(dragLift * 4).toFixed(1)}px)` : undefined,
              }}
              className="relative z-20 shrink-0"
            >
              <div className="mb-0.5">
                <AccountWheelPicker
                  accounts={accounts}
                  accountBalances={accountBalances}
                  selectedAccountId={accountId}
                  currency={currency}
                  onChange={setAccountId}
                />
              </div>

              <div className="grid grid-cols-3 gap-y-0.5 gap-x-2 px-5 pb-1">
                {KEYPAD_ROWS.flat().map((key) => {
                  const isBack = key === 'BACKSPACE';
                  const isPressed = lastPressedKey === key;
                  return (
                    <motion.button
                      key={key}
                      type="button"
                      whileTap={{scale: 0.9}}
                      onClick={() => handleToken(key)}
                      className="relative h-[50px] rounded-full text-[#111113] dark:text-white font-display text-[24px] font-medium tabular-nums flex items-center justify-center cursor-pointer select-none"
                      aria-label={
                        isBack ? 'Backspace' : key === '.' ? 'Decimal point' : `Digit ${key}`
                      }
                    >
                      {isPressed && (
                        <motion.span
                          initial={{scale: 0.5, opacity: 0.45}}
                          animate={{scale: 1.25, opacity: 0}}
                          transition={{duration: 0.26}}
                          className="pointer-events-none absolute w-13 h-13 rounded-full bg-black/10 dark:bg-white/22"
                        />
                      )}
                      {isBack ? <Delete className="w-5 h-5 text-[#52525B] dark:text-white/80" strokeWidth={1.9} /> : key}
                    </motion.button>
                  );
                })}
              </div>
            </motion.div>

            {/* ── INTEGRATED FROST LIFT-TO-ADD TRIGGER (replaces Continue!) ── */}
            <motion.div
              className="relative z-30 shrink-0 pt-1.5 pb-[max(1.5rem,env(safe-area-inset-bottom))] px-5 flex flex-col items-center gap-2"
              animate={{opacity: isEntry ? 1 : 0, scale: isEntry ? 1 : 0.65}}
              transition={{duration: 0.26, ease: [0.16, 1, 0.3, 1]}}
              style={{pointerEvents: isEntry ? 'auto' : 'none'}}
            >
              <motion.p
                className="text-[11px] font-semibold tracking-[0.01em] text-[#52525B] dark:text-white/75"
                animate={{
                  y: phase === 'dragging' ? Math.max(-maxHandleTravel * 0.28, -dragLift * 54) : 0,
                  opacity: canLift ? (readyToRelease ? 1 : 0.85) : 0.45,
                }}
                transition={phase === 'dragging' ? {duration: 0.04} : {duration: 0.22}}
              >
                {!canLift
                  ? 'Enter an amount'
                  : readyToRelease
                  ? initialTransaction
                    ? 'Let go to update'
                    : 'Let go to add'
                  : initialTransaction
                  ? 'Lift to update'
                  : 'Lift to add'}
              </motion.p>

              <div className="relative w-full flex items-center justify-center">
                {initialTransaction && onDelete && (
                  <motion.button
                    type="button"
                    whileTap={{scale: 0.92}}
                    onClick={() => {
                      onDelete(initialTransaction.id);
                      onClose();
                    }}
                    aria-label="Delete entry"
                    className="absolute left-0 w-11 h-11 rounded-full bg-rose-500/12 dark:bg-rose-500/15 text-rose-500 dark:text-rose-400 inline-flex items-center justify-center cursor-pointer"
                  >
                    <Trash2 className="w-4 h-4" />
                  </motion.button>
                )}

                <motion.div
                  animate={{
                    x: dragX * 24,
                    y: -Math.max(0, dragLift) * maxHandleTravel,
                    scale: readyToRelease ? 1.1 : phase === 'dragging' ? 1.04 : 1,
                  }}
                  transition={
                    phase === 'dragging'
                      ? {type: 'spring', stiffness: 520, damping: 34, mass: 0.55}
                      : {type: 'spring', stiffness: 300, damping: 24}
                  }
                  className="relative flex items-center justify-center"
                >
                  {canLift && (
                    <motion.span
                      aria-hidden="true"
                      className="pointer-events-none absolute w-[76px] h-[76px] rounded-full"
                      animate={{scale: [0.95, 1.2, 0.95], opacity: isDark ? [0.28, 0.56, 0.28] : [0.55, 0.85, 0.55]}}
                      transition={{duration: 2.2, repeat: Infinity, ease: 'easeInOut'}}
                      style={{
                        background: isDark
                          ? `radial-gradient(circle, rgba(255,255,255,0.72) 0%, rgba(${frost.glowRgb},0.35) 55%, transparent 78%)`
                          : `radial-gradient(circle, rgba(203,213,225,0.92) 0%, rgba(100,116,139,0.58) 46%, rgba(51,65,85,0.24) 68%, transparent 82%)`,
                        filter: isDark ? 'blur(10px)' : 'blur(8px)',
                      }}
                    />
                  )}

                  <button
                    type="button"
                    onPointerDown={handleLiftDown}
                    onPointerMove={handleLiftMove}
                    onPointerUp={handleLiftUp}
                    onPointerCancel={handleLiftUp}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter' || e.key === ' ') {
                        e.preventDefault();
                        triggerSaveAndLaunch();
                      }
                    }}
                    aria-label={initialTransaction ? 'Lift to update entry' : 'Lift to add entry'}
                    className={`relative z-10 w-[56px] h-[56px] rounded-full flex items-center justify-center touch-none cursor-grab active:cursor-grabbing transition-all ${
                      canLift
                        ? 'bg-[#111113] text-white dark:bg-white dark:text-[#0A0A0C] shadow-[0_8px_28px_rgba(17,17,19,0.22)] dark:shadow-[0_8px_32px_rgba(255,255,255,0.38)]'
                        : 'bg-black/[0.08] text-black/30 dark:bg-white/[0.1] dark:text-white/35'
                    }`}
                  >
                    <ArrowUp
                      className={`w-5 h-5 transition-transform duration-200 ${readyToRelease ? '-translate-y-0.5' : ''}`}
                      strokeWidth={2.5}
                    />
                  </button>
                </motion.div>
              </div>
            </motion.div>

            {/* ── LAUNCH ORB & SETTLED CHECKMARK OVERLAY ── */}
            <AnimatePresence>
              {isLit && (
                <motion.div
                  key="frost-success-overlay"
                  className="pointer-events-auto absolute inset-0 z-40 flex flex-col items-center justify-center px-6 text-center"
                  initial={{opacity: 0}}
                  animate={{opacity: 1}}
                  transition={{duration: 0.25}}
                >
                  <div className="relative h-20 w-20 flex items-center justify-center mb-3">
                    <motion.div
                      aria-hidden="true"
                      className="absolute rounded-full"
                      initial={{y: 220, scale: 1.15, opacity: 1}}
                      animate={
                        phase === 'sending'
                          ? {y: -42, scale: 1.35, opacity: 1}
                          : {y: 0, scale: 0.4, opacity: 0}
                      }
                      transition={{
                        y: {duration: 0.54, ease: [0.16, 1, 0.3, 1]},
                        scale: {duration: 0.42, ease: [0.16, 1, 0.3, 1]},
                        opacity: {duration: 0.34, ease: 'easeOut'},
                      }}
                      style={{
                        width: 58,
                        height: 58,
                        background: isDark
                          ? `radial-gradient(circle, #FFFFFF 0%, rgba(${frost.glowRgb}, 0.85) 45%, transparent 76%)`
                          : `radial-gradient(circle at 36% 32%, #FFFFFF 0%, #CBD5E1 30%, #64748B 58%, rgba(30,41,59,0.65) 74%, transparent 86%)`,
                        filter: isDark ? 'blur(10px)' : 'blur(6px)',
                        boxShadow: isDark ? undefined : '0 10px 28px rgba(30,41,59,0.34)',
                      }}
                    />

                    {(phase === 'counting' || phase === 'done') && (
                      <svg
                        viewBox="0 0 40 40"
                        className="relative z-10 w-12 h-12"
                        fill="none"
                        aria-hidden="true"
                        style={{color: frost.check}}
                      >
                        <motion.path
                          d="M9 21.5L16.8 29L31 12"
                          stroke="currentColor"
                          strokeWidth="4.2"
                          strokeLinecap="round"
                          strokeLinejoin="round"
                          initial={{pathLength: 0, opacity: 0.4}}
                          animate={{pathLength: 1, opacity: 1}}
                          transition={{duration: 0.42, ease: [0.16, 1, 0.3, 1]}}
                        />
                      </svg>
                    )}
                  </div>

                  <AnimatePresence mode="wait">
                    {phase === 'sending' && (
                      <motion.div
                        key="sending-whisper"
                        initial={{opacity: 0, y: 10}}
                        animate={{opacity: 1, y: 0}}
                        exit={{opacity: 0, y: -8}}
                        transition={{duration: 0.22}}
                        className="flex flex-col items-center gap-1"
                      >
                        <p className="text-[14px] font-medium text-[#111113]/90 dark:text-white/90">
                          Adding {targetParts.symbol}
                          {targetParts.whole}
                          {targetParts.decimals}…
                        </p>
                        {note.trim() && (
                          <p className="text-[12px] text-[#71717A] dark:text-white/50 truncate max-w-[240px]">
                            {note.trim()}
                          </p>
                        )}
                      </motion.div>
                    )}

                    {(phase === 'counting' || phase === 'done') && (
                      <motion.div
                        key="amount-settled"
                        initial={{opacity: 0, y: 12, scale: 0.96}}
                        animate={{opacity: 1, y: 0, scale: 1}}
                        transition={{duration: 0.34, ease: [0.16, 1, 0.3, 1]}}
                        className="flex flex-col items-center"
                      >
                        <div
                          role="status"
                          aria-live="polite"
                          className="font-display font-bold tracking-[-0.04em] leading-none tabular-nums flex items-baseline justify-center"
                        >
                          <span className="text-[48px] text-[#111113] dark:text-white">
                            {countingParts.symbol}
                            {countingParts.whole}
                          </span>
                          {countingParts.decimals && (
                            <span className="text-[32px] text-black/32 dark:text-white/50 font-semibold">
                              {countingParts.decimals}
                            </span>
                          )}
                        </div>

                        <p className="mt-2.5 text-[13px] font-medium text-[#52525B] dark:text-white/65 max-w-[260px] truncate">
                          {doneSubtitle}
                        </p>
                        <p className="mt-0.5 text-[11px] text-[#71717A] dark:text-white/40 tabular-nums">
                          {formatNowTimestamp()}
                        </p>

                        <div className="mt-8 flex flex-col items-center gap-3">
                          <motion.button
                            type="button"
                            whileTap={{scale: 0.95}}
                            onClick={onClose}
                            initial={{opacity: 0, y: 14, scale: 0.92}}
                            animate={{
                              opacity: phase === 'done' ? 1 : 0,
                              y: phase === 'done' ? 0 : 12,
                              scale: phase === 'done' ? 1 : 0.92,
                            }}
                            transition={{duration: 0.34, ease: [0.16, 1, 0.3, 1]}}
                            style={{pointerEvents: phase === 'done' ? 'auto' : 'none'}}
                            className="h-11 px-10 rounded-full bg-[#111113] text-white dark:bg-white dark:text-[#0A0A0C] text-[14px] font-bold shadow-[0_8px_24px_rgba(0,0,0,0.16)] dark:shadow-[0_8px_28px_rgba(255,255,255,0.22)] cursor-pointer"
                          >
                            Done
                          </motion.button>
                          {onOpenReceiptAfterSave && (
                            <motion.button
                              type="button"
                              whileTap={{scale: 0.95}}
                              onClick={() => {
                                const saved = lastSavedPayloadRef.current;
                                onClose();
                                if (saved) onOpenReceiptAfterSave(saved);
                              }}
                              initial={{opacity: 0}}
                              animate={{opacity: phase === 'done' ? 0.72 : 0}}
                              transition={{delay: 0.12, duration: 0.3}}
                              style={{pointerEvents: phase === 'done' ? 'auto' : 'none'}}
                              className="text-[12px] font-medium text-[#111113] dark:text-white hover:opacity-100 underline underline-offset-4 cursor-pointer"
                            >
                              View receipt &amp; actions
                            </motion.button>
                          )}
                        </div>
                      </motion.div>
                    )}
                  </AnimatePresence>
                </motion.div>
              )}
            </AnimatePresence>

            {/* ── NESTED DRAGGABLE NOTE BOTTOM SHEET (no emojis, no privacy toggles!) ── */}
            <AnimatePresence>
              {showNoteSheet && (
                <>
                  <motion.div
                    key="note-dim"
                    initial={{opacity: 0}}
                    animate={{opacity: 1}}
                    exit={{opacity: 0}}
                    onClick={() => setShowNoteSheet(false)}
                    className="absolute inset-0 z-40 bg-black/35 dark:bg-black/65 backdrop-blur-xs"
                  />
                  <motion.div
                    key="note-drawer"
                    initial={{y: '100%'}}
                    animate={{y: 0}}
                    exit={{y: '100%'}}
                    drag="y"
                    dragConstraints={{top: 0, bottom: 0}}
                    dragElastic={{top: 0.04, bottom: 0.65}}
                    onDragEnd={(_, info) => {
                      if (info.offset.y > 85 || info.velocity.y > 380) {
                        setShowNoteSheet(false);
                      }
                    }}
                    transition={{type: 'spring', stiffness: 400, damping: 36}}
                    className="absolute inset-x-0 bottom-0 z-50 rounded-t-[30px] bg-white dark:bg-[#121218] border-t border-black/[0.08] dark:border-white/[0.1] px-5 pt-3 pb-7 shadow-[0_-20px_60px_rgba(0,0,0,0.16)] dark:shadow-[0_-20px_60px_rgba(0,0,0,0.65)]"
                  >
                    <div className="w-10 h-1 rounded-full bg-black/15 dark:bg-white/25 mx-auto mb-4" />
                    <div className="flex items-center justify-between mb-3">
                      <h3 className="font-display text-[18px] font-bold text-[#111113] dark:text-white">
                        What&apos;s this for?
                      </h3>
                      <button
                        type="button"
                        onClick={() => setShowNoteSheet(false)}
                        className="w-8 h-8 rounded-full bg-black/[0.06] dark:bg-white/[0.08] text-[#111113] dark:text-white inline-flex items-center justify-center cursor-pointer"
                        aria-label="Close note"
                      >
                        <X className="w-4 h-4" />
                      </button>
                    </div>

                    <div className="relative">
                      <input
                        ref={noteInputRef}
                        type="text"
                        maxLength={NOTE_MAX_LEN}
                        value={note}
                        onChange={(e) => {
                          setNote(e.target.value);
                          setCategoryOverride(null);
                        }}
                        onKeyDown={(e) => {
                          if (e.key === 'Enter') {
                            e.preventDefault();
                            setShowNoteSheet(false);
                          }
                        }}
                        placeholder={type === 'income' ? 'Client payout' : 'Dinner with Sam'}
                        className="w-full h-12 pl-4 pr-14 rounded-2xl bg-black/[0.045] dark:bg-white/[0.07] border border-black/[0.08] dark:border-white/[0.1] focus:border-[#FFB800] text-[15px] text-[#111113] dark:text-white placeholder:text-[#71717A] dark:placeholder:text-white/35 focus:outline-none transition-colors"
                      />
                      <span className="absolute right-3.5 top-1/2 -translate-y-1/2 text-[11px] font-medium text-[#71717A] dark:text-white/40 tabular-nums">
                        {note.length}/{NOTE_MAX_LEN}
                      </span>
                    </div>

                    <div className="mt-3 flex items-center gap-1.5 overflow-x-auto no-scrollbar pb-1">
                      {noteChips.map((chip) => {
                        const selected = note.trim().toLowerCase() === chip.note.toLowerCase();
                        return (
                          <button
                            key={chip.label}
                            type="button"
                            onClick={() => {
                              setNote(chip.note);
                              setCategoryOverride(chip.category);
                            }}
                            className={`h-8 px-3.5 rounded-full text-[12px] font-semibold whitespace-nowrap shrink-0 cursor-pointer transition-all ${
                              selected
                                ? 'bg-[#FFB800] text-[#0A0A0C]'
                                : 'bg-black/[0.05] dark:bg-white/[0.07] text-[#52525B] dark:text-white/75'
                            }`}
                          >
                            {chip.label}
                          </button>
                        );
                      })}
                    </div>

                    <div className="mt-4 pt-3 border-t border-black/[0.06] dark:border-white/[0.08] flex items-center gap-2 flex-wrap">
                      <button
                        type="button"
                        onClick={() => setDate(date === todayISO ? yesterdayISO : todayISO)}
                        className="h-8 px-3 rounded-full bg-black/[0.05] dark:bg-white/[0.07] text-[#111113] dark:text-white/85 text-[12px] font-semibold inline-flex items-center gap-1.5 cursor-pointer"
                      >
                        <Calendar className="w-3.5 h-3.5 opacity-65" />
                        {date === todayISO
                          ? 'Today'
                          : date === yesterdayISO
                          ? 'Yesterday'
                          : dateDisplay}
                      </button>

                      {type === 'expense' && (
                        <button
                          type="button"
                          onClick={() => setSplit((v) => !v)}
                          className={`h-8 px-3 rounded-full text-[12px] font-semibold inline-flex items-center gap-1.5 cursor-pointer ${
                            split
                              ? 'bg-[#111113] text-white dark:bg-white dark:text-[#0A0A0C]'
                              : 'bg-black/[0.05] dark:bg-white/[0.07] text-[#52525B] dark:text-white/75'
                          }`}
                        >
                          {split && <Check className="w-3.5 h-3.5" />}
                          Split bill
                        </button>
                      )}
                    </div>

                    <button
                      type="button"
                      onClick={() => setShowNoteSheet(false)}
                      className="mt-4 w-full h-12 rounded-full bg-[#FFB800] text-[#0A0A0C] text-[14px] font-bold cursor-pointer active:scale-[0.98] transition-transform"
                    >
                      Save note
                    </button>
                  </motion.div>
                </>
              )}
            </AnimatePresence>
          </motion.div>
        </div>
      )}
    </AnimatePresence>
  );
};
