import React, {useCallback, useEffect, useMemo, useRef, useState} from 'react';
import {AnimatePresence, motion, useReducedMotion} from 'framer-motion';
import {ArrowLeft, ArrowUp, X} from 'lucide-react';
import type {CurrencyCode, SwipeGlowId} from '../types';
import {splitCurrencyParts} from '../utils/finance';

export type AuroraThemeId = SwipeGlowId;

interface AuroraPalette {
  id: AuroraThemeId;
  label: string;
  swatch: string;
  core: string;
  mid: string;
  edgeTop: string;
  edgeSide: string;
  edgeBottom: string;
  check: string;
  glowRgb: string;
  secondaryRgb: string;
}

export const AURORA_PALETTES: Record<AuroraThemeId, AuroraPalette> = {
  sunset: {
    id: 'sunset',
    label: 'Amber',
    swatch: 'linear-gradient(135deg, #37577A, #F97316, #EC4899)',
    core: 'rgba(255, 246, 224, 0.96)',
    mid: 'rgba(79, 114, 150, 0.58)',
    edgeTop: 'rgba(236, 72, 153, 0.85)',
    edgeSide: 'rgba(249, 115, 22, 0.72)',
    edgeBottom: 'rgba(253, 224, 171, 0.95)',
    check: '#37577A',
    glowRgb: '255, 184, 0',
    secondaryRgb: '236, 72, 153',
  },
  emerald: {
    id: 'emerald',
    label: 'Emerald',
    swatch: 'linear-gradient(135deg, #10B981, #FDE68A, #F97316)',
    core: 'rgba(236, 255, 248, 0.96)',
    mid: 'rgba(16, 185, 129, 0.58)',
    edgeTop: 'rgba(249, 115, 22, 0.82)',
    edgeSide: 'rgba(16, 185, 129, 0.76)',
    edgeBottom: 'rgba(167, 243, 208, 0.95)',
    check: '#34D399',
    glowRgb: '16, 185, 129',
    secondaryRgb: '249, 115, 22',
  },
  aurora: {
    id: 'aurora',
    label: 'Aurora',
    swatch: 'linear-gradient(135deg, #38BDF8, #6366F1)',
    core: 'rgba(224, 247, 255, 0.96)',
    mid: 'rgba(56, 189, 248, 0.58)',
    edgeTop: 'rgba(129, 140, 248, 0.88)',
    edgeSide: 'rgba(56, 189, 248, 0.76)',
    edgeBottom: 'rgba(186, 230, 253, 0.95)',
    check: '#38BDF8',
    glowRgb: '56, 189, 248',
    secondaryRgb: '129, 140, 248',
  },
  violet: {
    id: 'violet',
    label: 'Prism',
    swatch: 'linear-gradient(135deg, #8B5CF6, #F5D0FE, #2DD4BF)',
    core: 'rgba(245, 238, 255, 0.96)',
    mid: 'rgba(139, 92, 246, 0.58)',
    edgeTop: 'rgba(45, 212, 191, 0.82)',
    edgeSide: 'rgba(139, 92, 246, 0.78)',
    edgeBottom: 'rgba(221, 214, 254, 0.95)',
    check: '#C084FC',
    glowRgb: '139, 92, 246',
    secondaryRgb: '45, 212, 191',
  },
  frost: {
    id: 'frost',
    label: 'Frost',
    swatch: 'linear-gradient(135deg, #FFFFFF, #94A3B8)',
    core: 'rgba(255, 255, 255, 0.98)',
    mid: 'rgba(226, 232, 240, 0.5)',
    edgeTop: 'rgba(241, 245, 249, 0.78)',
    edgeSide: 'rgba(203, 213, 225, 0.68)',
    edgeBottom: 'rgba(255, 255, 255, 0.95)',
    check: '#FFFFFF',
    glowRgb: '226, 232, 240',
    secondaryRgb: '148, 163, 184',
  },
};

export interface AuroraReceiptRow {
  label: string;
  value: string;
}

interface LiquidSwipeConfirmProps {
  amount: number;
  currency: CurrencyCode;
  reviewTitle?: string;
  eyebrow?: string;
  noteText?: string;
  badgeContent: React.ReactNode;
  rows?: AuroraReceiptRow[];
  label?: string;
  releaseLabel?: string;
  sendingText?: string;
  doneSubtitle?: string;
  doneTimestamp?: string;
  defaultTheme?: AuroraThemeId;
  disabled?: boolean;
  onConfirm: () => boolean | void;
  onDone?: () => void;
  onViewReceipt?: () => void;
  onBack?: () => void;
  onClose?: () => void;
  onDragHandlePointerDown?: (e: React.PointerEvent) => void;
  ariaLabel?: string;
  className?: string;
}

type Phase = 'idle' | 'dragging' | 'sending' | 'counting' | 'done';

/**
 * Exact OLED Aurora Lift-to-Add confirmation stage:
 * Pitch-black rounded canvas, luminous bottom light pool that climbs the rounded
 * perimeter edges as you drag the white ↑ button straight UP, dissolves into an
 * ascending radial orb with a 360° neon bezel, counts the amount upward, and
 * morphs into a crisp colored checkmark with a frosted Done pill.
 */
export const LiquidSwipeConfirm: React.FC<LiquidSwipeConfirmProps> = ({
  amount,
  currency,
  reviewTitle = 'Review expense',
  eyebrow = 'Expense',
  noteText,
  badgeContent,
  rows = [],
  label = 'Lift to add',
  releaseLabel = 'Let go to add',
  sendingText,
  doneSubtitle = 'Added to ledger',
  doneTimestamp,
  defaultTheme = 'sunset',
  disabled = false,
  onConfirm,
  onDone,
  onViewReceipt,
  onBack,
  onClose,
  onDragHandlePointerDown,
  ariaLabel,
  className = '',
}) => {
  const prefersReducedMotion = useReducedMotion();
  const [phase, setPhase] = useState<Phase>('idle');
  const [dragLift, setDragLift] = useState(0);
  const [dragX, setDragX] = useState(0);
  const [displayAmount, setDisplayAmount] = useState(0);
  const [isDark, setIsDark] = useState(() =>
    typeof document !== 'undefined' ? document.documentElement.classList.contains('dark') : true,
  );

  useEffect(() => {
    if (typeof document === 'undefined') return;
    const sync = () => setIsDark(document.documentElement.classList.contains('dark'));
    sync();
    const obs = new MutationObserver(sync);
    obs.observe(document.documentElement, {attributes: true, attributeFilter: ['class']});
    return () => obs.disconnect();
  }, []);

  const containerRef = useRef<HTMLDivElement>(null);
  const pointerIdRef = useRef<number | null>(null);
  const startRef = useRef<{x: number; y: number} | null>(null);
  const samplesRef = useRef<Array<{t: number; y: number}>>([]);
  const didMoveRef = useRef(false);
  const thresholdHapticRef = useRef(false);
  const confirmedRef = useRef(false);
  const timersRef = useRef<number[]>([]);
  const countRafRef = useRef<number | null>(null);

  useEffect(() => {
    if (phase === 'idle') {
      setDragLift(0);
      setDragX(0);
      setDisplayAmount(0);
    }
  }, [amount, phase]);

  useEffect(() => {
    return () => {
      for (const id of timersRef.current) window.clearTimeout(id);
      if (countRafRef.current !== null) window.cancelAnimationFrame(countRafRef.current);
    };
  }, []);

  // Locked to Frost for all themes — adapts cleanly between Light paper and Dark OLED
  const palette: AuroraPalette = isDark
    ? AURORA_PALETTES.frost
    : {
        id: 'frost',
        label: 'Frost',
        swatch: 'linear-gradient(135deg, #FFFFFF, #94A3B8)',
        core: 'rgba(255, 255, 255, 0.96)',
        mid: 'rgba(148, 163, 184, 0.4)',
        edgeTop: 'rgba(148, 163, 184, 0.55)',
        edgeSide: 'rgba(100, 116, 139, 0.4)',
        edgeBottom: 'rgba(71, 85, 105, 0.52)',
        check: '#111113',
        glowRgb: '100, 116, 139',
        secondaryRgb: '148, 163, 184',
      };
  void defaultTheme;
  const targetParts = useMemo(() => splitCurrencyParts(amount, currency), [amount, currency]);
  const countingParts = useMemo(
    () => splitCurrencyParts(phase === 'done' ? amount : displayAmount, currency),
    [amount, currency, displayAmount, phase],
  );

  const startCountUp = useCallback(() => {
    if (prefersReducedMotion || amount <= 0) {
      setDisplayAmount(amount);
      return;
    }
    const startTime = performance.now();
    const duration = 740;
    const tick = (now: number) => {
      const t = Math.min(1, (now - startTime) / duration);
      const eased = 1 - Math.pow(1 - t, 3.6);
      setDisplayAmount(amount * eased);
      if (t < 1) {
        countRafRef.current = window.requestAnimationFrame(tick);
      } else {
        setDisplayAmount(amount);
        countRafRef.current = null;
      }
    };
    countRafRef.current = window.requestAnimationFrame(tick);
  }, [amount, prefersReducedMotion]);

  const triggerLaunch = useCallback(() => {
    if (disabled || confirmedRef.current) return;
    const result = onConfirm();
    if (result === false) {
      setPhase('idle');
      setDragLift(0);
      setDragX(0);
      return;
    }

    confirmedRef.current = true;
    try {
      navigator.vibrate?.([14, 24, 18]);
    } catch {
      // Optional
    }

    if (prefersReducedMotion) {
      setPhase('done');
      setDisplayAmount(amount);
      setDragLift(0);
      setDragX(0);
      return;
    }

    setPhase('sending');
    setDragX(0);

    const t1 = window.setTimeout(() => {
      setPhase('counting');
      startCountUp();
    }, 620);

    const t2 = window.setTimeout(() => {
      setDisplayAmount(amount);
      setPhase('done');
    }, 1480);

    timersRef.current.push(t1, t2);
  }, [amount, disabled, onConfirm, prefersReducedMotion, startCountUp]);

  const getPullDistance = () => {
    const h = containerRef.current?.clientHeight ?? 680;
    return Math.max(150, Math.min(250, h * 0.36));
  };

  const handlePointerDown = (e: React.PointerEvent<HTMLButtonElement>) => {
    if (disabled || confirmedRef.current) return;
    e.stopPropagation();
    pointerIdRef.current = e.pointerId;
    startRef.current = {x: e.clientX, y: e.clientY};
    samplesRef.current = [{t: performance.now(), y: e.clientY}];
    didMoveRef.current = false;
    thresholdHapticRef.current = false;
    setPhase('dragging');
    try {
      e.currentTarget.setPointerCapture(e.pointerId);
    } catch {
      // Ignore synthetic
    }
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLButtonElement>) => {
    if (phase !== 'dragging' || !startRef.current || disabled || confirmedRef.current) return;
    if (pointerIdRef.current !== null && e.pointerId !== pointerIdRef.current) return;

    const dy = startRef.current.y - e.clientY;
    const dx = e.clientX - startRef.current.x;
    if (Math.abs(dy) > 6 || Math.abs(dx) > 6) didMoveRef.current = true;

    const now = performance.now();
    samplesRef.current.push({t: now, y: e.clientY});
    if (samplesRef.current.length > 8) samplesRef.current.shift();

    const maxDist = getPullDistance();
    const raw = dy / maxDist;
    const easedLift = raw <= 0 ? raw * 0.12 : raw <= 0.88 ? raw : 0.88 + (raw - 0.88) * 0.32;
    const clampedLift = Math.max(-0.06, Math.min(1.06, easedLift));
    const normX = Math.max(-1, Math.min(1, dx / 130));

    setDragLift(clampedLift);
    setDragX(normX);

    if (clampedLift >= 0.44 && !thresholdHapticRef.current) {
      thresholdHapticRef.current = true;
      try {
        navigator.vibrate?.(10);
      } catch {
        // Optional
      }
    } else if (clampedLift < 0.36) {
      thresholdHapticRef.current = false;
    }
  };

  const handlePointerUp = () => {
    if (phase !== 'dragging') return;
    pointerIdRef.current = null;

    let velocityUp = 0;
    const samples = samplesRef.current;
    if (samples.length >= 2) {
      const oldest = samples[0];
      const newest = samples[samples.length - 1];
      const dt = Math.max(1, newest.t - oldest.t);
      velocityUp = (oldest.y - newest.y) / dt;
    }

    const moved = didMoveRef.current;
    startRef.current = null;

    if (!moved || dragLift >= 0.44 || (dragLift >= 0.2 && velocityUp > 0.65)) {
      triggerLaunch();
    } else {
      setPhase('idle');
      setDragLift(0);
      setDragX(0);
    }
  };

  const isReview = phase === 'idle' || phase === 'dragging';
  const isLit = phase === 'sending' || phase === 'counting' || phase === 'done';
  // Aura flashes brightly during sending/counting, then smoothly & swiftly melts away once done!
  const isAuraActive = phase === 'sending' || phase === 'counting';
  const readyToRelease = dragLift >= 0.44;
  const maxHandleTravel = Math.min(220, (containerRef.current?.clientHeight ?? 680) * 0.34);

  const edgeProgress = isAuraActive ? 1 : phase === 'done' ? 0 : Math.max(0, Math.min(1, dragLift * 1.15));
  const bottomPoolHeight = isAuraActive ? '40%' : phase === 'done' ? '26%' : `${Math.round(34 + Math.max(0, dragLift) * 42)}%`;
  const bottomPoolOpacity = isAuraActive ? 0.36 : phase === 'done' ? 0 : Math.min(1, 0.85 + Math.max(0, dragLift) * 0.2);

  return (
    <div
      ref={containerRef}
      className={`relative w-full h-full flex flex-col overflow-hidden select-none bg-[#F7F7F5] dark:bg-[#000000] text-[#111113] dark:text-white ${className}`}
      style={{
        boxShadow: isAuraActive
          ? `inset 0 0 0 1.5px rgba(${palette.glowRgb}, ${isDark ? 0.85 : 0.55}), inset 0 0 28px rgba(${palette.glowRgb}, ${isDark ? 0.55 : 0.25}), inset 0 0 72px rgba(${palette.secondaryRgb}, ${isDark ? 0.34 : 0.22})`
          : phase === 'done'
          ? isDark
            ? 'inset 0 0 0 1px rgba(255,255,255,0.06)'
            : 'inset 0 0 0 1px rgba(0,0,0,0.05)'
          : isDark
          ? `inset 0 0 0 1px rgba(255,255,255,${0.08 + edgeProgress * 0.32}), inset 0 ${-16 - edgeProgress * 22}px ${36 + edgeProgress * 34}px -18px rgba(${palette.glowRgb}, ${0.55 + edgeProgress * 0.4})`
          : `inset 0 0 0 1px rgba(15,23,42,${0.06 + edgeProgress * 0.14}), inset 0 ${-14 - edgeProgress * 18}px ${34 + edgeProgress * 28}px -18px rgba(${palette.glowRgb}, ${0.28 + edgeProgress * 0.24})`,
        transition:
          phase === 'dragging'
            ? 'none'
            : phase === 'done'
            ? 'box-shadow 720ms cubic-bezier(0.22, 1, 0.36, 1)'
            : 'box-shadow 480ms cubic-bezier(0.16, 1, 0.3, 1)',
      }}
    >
      {/* Top edge aurora bloom — fades smoothly out on done */}
      <motion.div
        aria-hidden="true"
        className="pointer-events-none absolute -top-16 left-1/2 -translate-x-1/2 w-[130%] h-[220px] rounded-full"
        animate={{
          opacity: isAuraActive ? 0.95 : phase === 'done' ? 0 : edgeProgress * 0.35,
          scale: isAuraActive ? 1.06 : phase === 'done' ? 0.88 : 0.85 + edgeProgress * 0.2,
        }}
        transition={{
          duration: phase === 'done' ? 0.72 : 0.5,
          ease: [0.22, 1, 0.36, 1],
        }}
        style={{
          background: `radial-gradient(ellipse at 50% 24%, ${palette.edgeTop} 0%, rgba(${palette.secondaryRgb}, 0.32) 45%, transparent 74%)`,
          filter: 'blur(38px)',
        }}
      />

      {/* Left & Right climbing aurora edge streaks — dissolve smoothly on done */}
      <motion.div
        aria-hidden="true"
        className="pointer-events-none absolute inset-y-0 left-0 w-[34px]"
        animate={{
          opacity: isAuraActive ? 0.92 : phase === 'done' ? 0 : Math.max(0.12, edgeProgress * 0.95),
          scaleY: isAuraActive ? 1 : phase === 'done' ? 0.6 : 0.38 + edgeProgress * 0.66,
        }}
        transition={
          phase === 'dragging'
            ? {duration: 0.05}
            : {duration: phase === 'done' ? 0.68 : 0.45, ease: [0.22, 1, 0.36, 1]}
        }
        style={{
          transformOrigin: 'bottom center',
          background: `linear-gradient(to right, rgba(${palette.glowRgb}, 0.72) 0%, rgba(${palette.secondaryRgb}, 0.28) 45%, transparent 100%)`,
          filter: 'blur(12px)',
        }}
      />
      <motion.div
        aria-hidden="true"
        className="pointer-events-none absolute inset-y-0 right-0 w-[34px]"
        animate={{
          opacity: isAuraActive ? 0.92 : phase === 'done' ? 0 : Math.max(0.12, edgeProgress * 0.95),
          scaleY: isAuraActive ? 1 : phase === 'done' ? 0.6 : 0.38 + edgeProgress * 0.66,
        }}
        transition={
          phase === 'dragging'
            ? {duration: 0.05}
            : {duration: phase === 'done' ? 0.68 : 0.45, ease: [0.22, 1, 0.36, 1]}
        }
        style={{
          transformOrigin: 'bottom center',
          background: `linear-gradient(to left, rgba(${palette.glowRgb}, 0.72) 0%, rgba(${palette.secondaryRgb}, 0.28) 45%, transparent 100%)`,
          filter: 'blur(12px)',
        }}
      />

      {/* Perimeter crisp 1px luminous border ring — melts away swiftly on done */}
      <motion.div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 rounded-[inherit]"
        animate={{opacity: isAuraActive ? 1 : phase === 'done' ? 0 : edgeProgress * 0.65}}
        transition={{duration: phase === 'done' ? 0.64 : 0.42, ease: [0.22, 1, 0.36, 1]}}
        style={{
          padding: '1.5px',
          background: `linear-gradient(180deg, ${palette.edgeTop} 0%, ${palette.edgeSide} 52%, ${palette.edgeBottom} 100%)`,
          WebkitMask: 'linear-gradient(#fff 0 0) content-box, linear-gradient(#fff 0 0)',
          WebkitMaskComposite: 'xor',
          maskComposite: 'exclude',
        }}
      />

      {/* Primary bottom luminous radial light pool — fades swiftly out on done */}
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
            : {duration: phase === 'done' ? 0.7 : 0.5, ease: [0.22, 1, 0.36, 1]}
        }
        style={{
          transformOrigin: 'bottom center',
          background: `radial-gradient(ellipse 68% 72% at 50% 92%, ${palette.core} 0%, ${palette.mid} 32%, rgba(${palette.secondaryRgb}, 0.28) 62%, transparent 82%)`,
          filter: 'blur(26px)',
        }}
      />

      {/* Plasma plume chasing the white ↑ button while dragging */}
      {isReview && (
        <motion.div
          aria-hidden="true"
          className="pointer-events-none absolute bottom-6 left-1/2 -translate-x-1/2 w-[210px] h-[220px] rounded-full will-change-transform"
          style={{
            background: `radial-gradient(circle, ${palette.core} 0%, ${palette.mid} 40%, transparent 74%)`,
            filter: 'blur(34px)',
            opacity: Math.max(0.28, 0.35 + dragLift * 0.65),
            transform: `translate3d(${(dragX * 26).toFixed(1)}px, ${(-Math.max(0, dragLift) * maxHandleTravel * 0.85).toFixed(1)}px, 0) scale(${(1 + Math.max(0, dragLift) * 0.32).toFixed(3)})`,
          }}
        />
      )}

      {/* Draggable top handle & header bar */}
      <motion.div
        onPointerDown={onDragHandlePointerDown}
        className="relative z-30 shrink-0 touch-none cursor-grab active:cursor-grabbing"
        animate={{opacity: isReview ? 1 : 0, y: isReview ? 0 : -12}}
        transition={{duration: 0.3, ease: [0.16, 1, 0.3, 1]}}
        style={{pointerEvents: isReview ? 'auto' : 'none'}}
      >
        <div className="pt-3 pb-1 flex justify-center">
          <span className="w-11 h-1.5 rounded-full bg-black/15 dark:bg-white/25" aria-hidden="true" />
        </div>
        <div className="flex items-center justify-between px-5 pt-2 pb-2">
          <div className="w-9 flex items-center justify-start">
            {onBack && (
              <button
                type="button"
                onPointerDown={(e) => e.stopPropagation()}
                onClick={onBack}
                aria-label="Back"
                className="w-9 h-9 rounded-full bg-black/[0.06] dark:bg-white/[0.08] hover:bg-black/[0.1] dark:hover:bg-white/[0.14] text-[#111113] dark:text-white/90 inline-flex items-center justify-center backdrop-blur-md transition-all active:scale-90 cursor-pointer"
              >
                <ArrowLeft className="w-4 h-4" />
              </button>
            )}
          </div>

          <span className="text-[13px] font-medium tracking-[-0.01em] text-[#52525B] dark:text-white/75">
            {reviewTitle}
          </span>

          <div className="w-9 flex items-center justify-end">
            {onClose && (
              <button
                type="button"
                onPointerDown={(e) => e.stopPropagation()}
                onClick={onClose}
                aria-label="Close"
                className="w-9 h-9 rounded-full bg-black/[0.06] dark:bg-white/[0.08] hover:bg-black/[0.1] dark:hover:bg-white/[0.14] text-[#111113] dark:text-white/90 inline-flex items-center justify-center backdrop-blur-md transition-all active:scale-90 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            )}
          </div>
        </div>
      </motion.div>

      {/* Review Content */}
      <motion.div
        className="relative z-20 flex-1 flex flex-col items-center justify-center px-6 -mt-4"
        animate={{
          opacity: isReview ? Math.max(0.18, 1 - Math.max(0, dragLift) * 0.92) : 0,
          scale: isReview ? 1 - Math.max(0, dragLift) * 0.08 : 0.9,
          y: isReview ? -Math.max(0, dragLift) * 20 : -28,
        }}
        transition={phase === 'dragging' ? {duration: 0.05} : {duration: 0.36, ease: [0.16, 1, 0.3, 1]}}
        style={{pointerEvents: isReview ? 'auto' : 'none'}}
      >
        <div className="w-[54px] h-[54px] rounded-full bg-white dark:bg-white/[0.08] border border-black/[0.08] dark:border-white/[0.14] shadow-[0_12px_34px_rgba(0,0,0,0.08)] dark:shadow-[0_12px_34px_rgba(0,0,0,0.5)] flex items-center justify-center mb-4 text-lg font-bold tracking-tight backdrop-blur-md overflow-hidden">
          {badgeContent}
        </div>

        <p className="text-[13px] font-medium text-[#71717A] dark:text-white/55 tracking-[-0.01em]">{eyebrow}</p>

        <div className="mt-1.5 font-display font-bold tracking-[-0.04em] leading-none tabular-nums flex items-baseline justify-center">
          <span className="text-[52px] text-[#111113] dark:text-white">
            {targetParts.symbol}
            {targetParts.whole}
          </span>
          {targetParts.decimals && (
            <span className="text-[34px] text-black/30 dark:text-white/45 font-semibold">
              {targetParts.decimals}
            </span>
          )}
        </div>

        {noteText && (
          <p className="mt-2.5 text-[13px] font-medium text-[#52525B] dark:text-white/60 max-w-[260px] truncate">
            {noteText}
          </p>
        )}

        {rows.length > 0 && (
          <div className="mt-6 w-full max-w-[320px] rounded-[20px] bg-white/85 dark:bg-white/[0.045] border border-black/[0.08] dark:border-white/[0.09] backdrop-blur-xl divide-y divide-black/[0.06] dark:divide-white/[0.07] px-4 shadow-[0_8px_28px_rgba(0,0,0,0.04)] dark:shadow-none">
            {rows.map((row) => (
              <div
                key={row.label}
                className="flex items-center justify-between gap-4 py-3 text-[13px]"
              >
                <span className="text-[#71717A] dark:text-white/45 shrink-0">{row.label}</span>
                <span className="font-medium text-[#111113] dark:text-white/95 truncate text-right">{row.value}</span>
              </div>
            ))}
          </div>
        )}
      </motion.div>

      {/* Bottom Lift-to-Add Handle & Label */}
      <motion.div
        className="relative z-30 pb-10 pt-2 flex flex-col items-center gap-3 shrink-0"
        animate={{opacity: isReview ? 1 : 0, scale: isReview ? 1 : 0.65}}
        transition={{duration: 0.28, ease: [0.16, 1, 0.3, 1]}}
        style={{pointerEvents: isReview ? 'auto' : 'none'}}
      >
        <motion.p
          className="text-[12px] font-medium tracking-[0.01em] text-[#3F3F46] dark:text-white/80 dark:drop-shadow-[0_1px_10px_rgba(0,0,0,0.6)]"
          animate={{
            y: phase === 'dragging' ? Math.max(-maxHandleTravel * 0.28, -dragLift * 54) : 0,
            opacity: disabled ? 0.35 : readyToRelease ? 1 : 0.85,
          }}
          transition={phase === 'dragging' ? {duration: 0.04} : {duration: 0.25}}
        >
          {disabled ? 'Enter an amount' : readyToRelease ? releaseLabel : label}
        </motion.p>

        <motion.div
          animate={{
            x: dragX * 24,
            y: -Math.max(0, dragLift) * maxHandleTravel,
            scale: readyToRelease ? 1.09 : phase === 'dragging' ? 1.04 : 1,
          }}
          transition={
            phase === 'dragging'
              ? {type: 'spring', stiffness: 520, damping: 34, mass: 0.55}
              : {type: 'spring', stiffness: 300, damping: 24}
          }
          className="relative flex items-center justify-center"
        >
          {!disabled && isReview && (
            <motion.span
              aria-hidden="true"
              className="pointer-events-none absolute w-[74px] h-[74px] rounded-full"
              animate={{scale: [0.95, 1.18, 0.95], opacity: [0.32, 0.58, 0.32]}}
              transition={{duration: 2.2, repeat: Infinity, ease: 'easeInOut'}}
              style={{
                background: isDark
                  ? `radial-gradient(circle, rgba(255,255,255,0.75) 0%, rgba(${palette.glowRgb},0.38) 55%, transparent 78%)`
                  : `radial-gradient(circle, rgba(15,23,42,0.22) 0%, rgba(${palette.glowRgb},0.22) 55%, transparent 78%)`,
                filter: 'blur(10px)',
              }}
            />
          )}

          <button
            type="button"
            disabled={disabled || isLit}
            onPointerDown={handlePointerDown}
            onPointerMove={handlePointerMove}
            onPointerUp={handlePointerUp}
            onPointerCancel={handlePointerUp}
            onKeyDown={(e) => {
              if (e.key === 'Enter' || e.key === ' ') {
                e.preventDefault();
                triggerLaunch();
              }
            }}
            onClick={() => {
              if (!didMoveRef.current && !confirmedRef.current) {
                triggerLaunch();
              }
            }}
            aria-label={ariaLabel ?? label}
            className={`relative z-10 w-[58px] h-[58px] rounded-full bg-[#111113] text-white dark:bg-white dark:text-[#0A0A0C] flex items-center justify-center touch-none cursor-grab active:cursor-grabbing shadow-[0_8px_28px_rgba(17,17,19,0.22)] dark:shadow-[0_8px_32px_rgba(255,255,255,0.42)] transition-opacity ${
              disabled ? 'opacity-35 cursor-not-allowed' : ''
            }`}
          >
            <ArrowUp
              className={`w-5 h-5 transition-transform duration-200 ${readyToRelease ? '-translate-y-0.5' : ''}`}
              strokeWidth={2.5}
            />
          </button>
        </motion.div>
      </motion.div>

      {/* Launch Orb & Settled Confirmation Overlay */}
      <AnimatePresence>
        {isLit && (
          <motion.div
            key="aurora-success-stage"
            className="pointer-events-auto absolute inset-0 z-40 flex flex-col items-center justify-center px-6 text-center"
            initial={{opacity: 0}}
            animate={{opacity: 1}}
            transition={{duration: 0.28}}
          >
            <div className="relative h-20 w-20 flex items-center justify-center mb-3">
              <motion.div
                aria-hidden="true"
                className="absolute rounded-full"
                initial={{y: 220, scale: 1.15, opacity: 1}}
                animate={
                  phase === 'sending'
                    ? {y: -48, scale: 1.35, opacity: 1}
                    : {y: 0, scale: 0.4, opacity: 0}
                }
                transition={{
                  y: {duration: 0.58, ease: [0.16, 1, 0.3, 1]},
                  scale: {duration: 0.45, ease: [0.16, 1, 0.3, 1]},
                  opacity: {duration: 0.36, ease: 'easeOut'},
                }}
                style={{
                  width: 58,
                  height: 58,
                  background: isDark
                    ? `radial-gradient(circle, #FFFFFF 0%, rgba(${palette.glowRgb}, 0.85) 45%, transparent 76%)`
                    : `radial-gradient(circle, rgba(15,23,42,0.55) 0%, rgba(${palette.glowRgb}, 0.42) 48%, transparent 78%)`,
                  filter: 'blur(10px)',
                }}
              />

              {(phase === 'counting' || phase === 'done') && (
                <motion.div
                  aria-hidden="true"
                  className="absolute w-16 h-16 rounded-full"
                  initial={{opacity: 0, scale: 0.5}}
                  animate={{opacity: 0.45, scale: 1.25}}
                  transition={{duration: 0.5, ease: [0.16, 1, 0.3, 1]}}
                  style={{
                    background: `radial-gradient(circle, ${palette.check} 0%, transparent 72%)`,
                    filter: 'blur(14px)',
                  }}
                />
              )}

              {(phase === 'counting' || phase === 'done') && (
                <svg
                  viewBox="0 0 40 40"
                  className="relative z-10 w-12 h-12"
                  fill="none"
                  aria-hidden="true"
                  style={{color: palette.check}}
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
                  transition={{duration: 0.25}}
                  className="flex flex-col items-center gap-1"
                >
                  <p className="text-[14px] font-medium text-[#111113]/90 dark:text-white/90 tracking-[-0.01em]">
                    {sendingText ?? `Adding ${targetParts.symbol}${targetParts.whole}${targetParts.decimals}`}
                  </p>
                  {noteText && (
                    <p className="text-[12px] text-[#71717A] dark:text-white/50 truncate max-w-[240px]">{noteText}</p>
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

                  <motion.p
                    initial={{opacity: 0}}
                    animate={{opacity: 1}}
                    transition={{delay: 0.16, duration: 0.3}}
                    className="mt-2.5 text-[13px] font-medium text-[#52525B] dark:text-white/65 max-w-[260px] truncate"
                  >
                    {doneSubtitle}
                  </motion.p>

                  {doneTimestamp && (
                    <motion.p
                      initial={{opacity: 0}}
                      animate={{opacity: 1}}
                      transition={{delay: 0.24, duration: 0.3}}
                      className="mt-0.5 text-[11px] text-[#71717A] dark:text-white/40 tabular-nums"
                    >
                      {doneTimestamp}
                    </motion.p>
                  )}

                  <div className="mt-8 flex flex-col items-center gap-3">
                    <motion.button
                      type="button"
                      whileTap={{scale: 0.95}}
                      onClick={() => onDone?.()}
                      initial={{opacity: 0, y: 14, scale: 0.92}}
                      animate={{
                        opacity: phase === 'done' ? 1 : 0,
                        y: phase === 'done' ? 0 : 12,
                        scale: phase === 'done' ? 1 : 0.92,
                      }}
                      transition={{duration: 0.36, ease: [0.16, 1, 0.3, 1]}}
                      style={{pointerEvents: phase === 'done' ? 'auto' : 'none'}}
                      className="h-11 px-10 rounded-full bg-[#111113] text-white dark:bg-white dark:text-[#0A0A0C] text-[14px] font-bold tracking-[-0.01em] shadow-[0_8px_24px_rgba(0,0,0,0.16)] dark:shadow-[0_8px_28px_rgba(255,255,255,0.22)] cursor-pointer"
                    >
                      Done
                    </motion.button>
                    {onViewReceipt && (
                      <motion.button
                        type="button"
                        whileTap={{scale: 0.95}}
                        onClick={onViewReceipt}
                        initial={{opacity: 0}}
                        animate={{opacity: phase === 'done' ? 0.72 : 0}}
                        transition={{delay: 0.14, duration: 0.3}}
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
    </div>
  );
};
