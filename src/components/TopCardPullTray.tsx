import React, {useCallback, useEffect, useRef, useState} from 'react';
import {
  animate,
  motion,
  useMotionValue,
  useTransform,
  type MotionValue,
} from 'framer-motion';
import {Wifi} from 'lucide-react';
import type {Account, CurrencyCode} from '../types';
import {formatCurrency} from '../utils/finance';

export const CARD_TRAY_HEIGHT = 340;
const CARD_WIDTH = 264;
const CARD_GAP = 16;
const CARD_STEP = CARD_WIDTH + CARD_GAP;

interface TopCardPullTrayProps {
  open: boolean;
  /** Single continuous GPU-composited vertical position: -CARD_TRAY_HEIGHT -> 0 */
  trayY: MotionValue<number>;
  theme?: 'light' | 'dark';
  accounts: Account[];
  accountBalances: Record<string, number>;
  currency: CurrencyCode;
  hideBalances: boolean;
  onSelectCard: (account: Account) => void;
  onAddCard?: () => void;
  onClose: () => void;
  onOpen: () => void;
}

const GLOSSY_CARD_STYLES: Record<
  Account['theme'],
  {base: string; glow: string; chipGold: boolean}
> = {
  sky: {
    base: 'linear-gradient(135deg, #1E3A5F 0%, #0F1E33 48%, #070D17 100%)',
    glow: 'rgba(56, 189, 248, 0.36)',
    chipGold: false,
  },
  peach: {
    base: 'linear-gradient(135deg, #4A3312 0%, #261B0B 48%, #0E0A05 100%)',
    glow: 'rgba(255, 184, 0, 0.38)',
    chipGold: true,
  },
  sage: {
    base: 'linear-gradient(135deg, #143A2A 0%, #0C2118 50%, #060F0B 100%)',
    glow: 'rgba(52, 211, 153, 0.34)',
    chipGold: false,
  },
  slate: {
    base: 'linear-gradient(135deg, #2B2D36 0%, #16171C 50%, #09090C 100%)',
    glow: 'rgba(161, 161, 170, 0.28)',
    chipGold: false,
  },
  ink: {
    base: 'linear-gradient(135deg, #26262C 0%, #121216 48%, #050507 100%)',
    glow: 'rgba(255, 255, 255, 0.22)',
    chipGold: true,
  },
};

const CardChip: React.FC<{gold?: boolean}> = ({gold = false}) => (
  <svg viewBox="0 0 38 28" className="w-[34px] h-[25px]" fill="none" aria-hidden="true">
    <defs>
      <linearGradient id={gold ? 'liquidChipGold' : 'liquidChipSilver'} x1="0" y1="0" x2="38" y2="28">
        <stop offset="0%" stopColor={gold ? '#FDE68A' : '#E4E4E7'} />
        <stop offset="50%" stopColor={gold ? '#D97706' : '#A1A1AA'} />
        <stop offset="100%" stopColor={gold ? '#FEF08A' : '#D4D4D8'} />
      </linearGradient>
    </defs>
    <rect
      x="0.75"
      y="0.75"
      width="36.5"
      height="26.5"
      rx="5.5"
      fill={`url(#${gold ? 'liquidChipGold' : 'liquidChipSilver'})`}
      stroke="rgba(255,255,255,0.4)"
      strokeWidth="1"
    />
    <path
      d="M1 10.5h11M1 17.5h11M26 10.5h11M26 17.5h11M12 1v26M26 1v26M12 14h14"
      stroke="rgba(0,0,0,0.36)"
      strokeWidth="1.05"
    />
  </svg>
);

const NetworkMark: React.FC<{network: Account['network']}> = ({network}) => {
  if (network === 'Mastercard') {
    return (
      <span className="inline-flex items-center" aria-label="Mastercard">
        <span className="w-5 h-5 rounded-full bg-[#EB001B]/95" />
        <span className="w-5 h-5 -ml-2 rounded-full bg-[#F79E1B]/90" />
      </span>
    );
  }
  if (network === 'Cash') {
    return (
      <span className="text-[10px] font-bold tracking-[0.14em] uppercase text-white/60">
        CASH
      </span>
    );
  }
  return (
    <span className="font-display italic text-[17px] font-bold tracking-[-0.04em] text-white/90">
      VISA
    </span>
  );
};

interface CarouselCardItemProps {
  acc: Account;
  idx: number;
  carouselX: MotionValue<number>;
  balance: number;
  currency: CurrencyCode;
  hideBalances: boolean;
  isCentered: boolean;
  trayOpen: boolean;
  onPress: () => void;
}

const CarouselCardItem: React.FC<CarouselCardItemProps> = ({
  acc,
  idx,
  carouselX,
  balance,
  currency,
  hideBalances,
  isCentered,
  trayOpen,
  onPress,
}) => {
  const style = GLOSSY_CARD_STYLES[acc.theme] ?? GLOSSY_CARD_STYLES.ink;
  const cardType = acc.kind === 'Credit' ? 'CREDIT' : acc.kind === 'Cash' ? 'WALLET' : 'DEBIT';

  // Continuous real-time distance from center in card-step units (GPU-only scale + opacity for silky 120fps)
  const distFromCenter = useTransform(carouselX, (x) => (idx * CARD_STEP + x) / CARD_STEP);
  const scale = useTransform(distFromCenter, [-1.5, 0, 1.5], [0.88, 1, 0.88]);
  const opacity = useTransform(distFromCenter, [-1.6, -1, 0, 1, 1.6], [0.35, 0.68, 1, 0.68, 0.35]);

  return (
    <motion.button
      type="button"
      data-card="true"
      onClick={onPress}
      whileTap={{scale: 0.96}}
      style={{
        width: CARD_WIDTH,
        scale,
        opacity,
        background: style.base,
        boxShadow: isCentered
          ? 'inset 0 1px 0 rgba(255,255,255,0.38), 0 18px 36px rgba(0,0,0,0.30)'
          : 'inset 0 1px 0 rgba(255,255,255,0.18), 0 8px 18px rgba(0,0,0,0.18)',
      }}
      className="shrink-0 aspect-[1.586/1] rounded-[22px] p-4.5 text-left flex flex-col justify-between relative overflow-hidden cursor-pointer border border-white/[0.18]"
    >
      {/* Glossy laminated glass highlight */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0"
        style={{
          background:
            'linear-gradient(122deg, rgba(255,255,255,0.25) 0%, rgba(255,255,255,0.06) 28%, transparent 46%, rgba(255,255,255,0.08) 78%, rgba(255,255,255,0.16) 100%)',
        }}
      />

      {/* Specular sheen sweep when centered */}
      {isCentered && trayOpen && (
        <motion.div
          aria-hidden="true"
          key={`sheen-${acc.id}`}
          initial={{x: '-130%'}}
          animate={{x: '170%'}}
          transition={{duration: 1.25, ease: [0.22, 1, 0.36, 1]}}
          className="pointer-events-none absolute inset-y-0 -left-1/2 w-[55%] -skew-x-18"
          style={{
            background:
              'linear-gradient(90deg, transparent 0%, rgba(255,255,255,0.24) 50%, transparent 100%)',
            filter: 'blur(6px)',
          }}
        />
      )}

      <div className="relative z-10 flex items-start justify-between">
        <div className="flex items-center gap-2">
          <CardChip gold={style.chipGold} />
          <Wifi className="w-4 h-4 text-white/55 rotate-90" strokeWidth={2} />
        </div>
        <span className="text-[10px] font-bold tracking-[0.16em] text-white/75 uppercase">
          {cardType}
        </span>
      </div>

      <div className="relative z-10 mt-auto mb-1.5">
        <p className="text-[13px] font-medium tracking-[0.16em] text-white/78 tabular-nums">
          {acc.last4 !== '0000' ? `•••• •••• •••• ${acc.last4}` : 'PERSONAL CASH'}
        </p>
      </div>

      <div className="relative z-10 flex items-end justify-between gap-2">
        <div className="min-w-0">
          <p className="text-[11px] font-medium text-white/58 truncate leading-tight">
            {acc.name}
          </p>
          <p className="font-display text-[17px] font-bold tabular-nums tracking-[-0.02em] text-white leading-tight mt-0.5">
            {formatCurrency(balance, currency, {hide: hideBalances})}
          </p>
        </div>
        <NetworkMark network={acc.network} />
      </div>
    </motion.button>
  );
};

/**
 * Floating feathered-blur liquid card pull tray:
 * - Zero solid box cutoff — stacked progressive masked blur fades seamlessly into the app below
 * - True Framer Motion spring horizontal carousel with velocity-aware auto-centering on release
 * - Continuous real-time scale, tilt, and opacity interpolation as you swipe across cards
 * - Continuous 1:1 vertical drag tracking with gentle overshoot bump
 */
export const TopCardPullTray: React.FC<TopCardPullTrayProps> = ({
  open,
  trayY,
  theme = 'dark',
  accounts,
  accountBalances,
  currency,
  onSelectCard,
  onAddCard,
  onClose,
  onOpen,
}) => {
  const isLight = theme === 'light';
  const [centerIndex, setCenterIndex] = useState(0);
  const [isVisible, setIsVisible] = useState(open);

  const carouselX = useMotionValue(0);
  const hDragStartRef = useRef<{x: number; y: number} | null>(null);
  const didSwipeHRef = useRef(false);

  const vDragStartYRef = useRef<number | null>(null);
  const vStartTrayYRef = useRef<number>(0);
  const vLastMoveRef = useRef<{t: number; y: number}>({t: 0, y: 0});
  const vVelRef = useRef<number>(0);

  // Smooth liquid progress (0..1) from vertical tray position
  const progress = useTransform(trayY, [-CARD_TRAY_HEIGHT, 0], [0, 1], {clamp: true});
  const backdropOpacity = useTransform(progress, [0, 1], [0, 1]);
  const trayOpacity = useTransform(progress, [0, 0.14, 1], [0, 0.96, 1]);

  useEffect(() => {
    const unsub = trayY.on('change', (val) => {
      setIsVisible(val > -CARD_TRAY_HEIGHT + 2);
    });
    return unsub;
  }, [trayY]);

  const snapToCard = useCallback(
    (idx: number) => {
      const clamped = Math.max(0, Math.min(accounts.length - 1, idx));
      setCenterIndex(clamped);
      animate(carouselX, -clamped * CARD_STEP, {
        type: 'spring',
        stiffness: 320,
        damping: 29,
        mass: 0.78,
      });
    },
    [accounts.length, carouselX],
  );

  useEffect(() => {
    if (open) {
      setIsVisible(true);
      snapToCard(0);
      try {
        navigator.vibrate?.(10);
      } catch {
        // Optional subtle bump
      }
      animate(trayY, 0, {
        type: 'spring',
        stiffness: 310,
        damping: 24, // silky liquid overshoot settle
        mass: 0.82,
      });
      document.body.style.overflow = 'hidden';
      const onKey = (e: KeyboardEvent) => {
        if (e.key === 'Escape') onClose();
        if (e.key === 'ArrowRight') snapToCard(centerIndex + 1);
        if (e.key === 'ArrowLeft') snapToCard(centerIndex - 1);
      };
      window.addEventListener('keydown', onKey);
      return () => {
        window.removeEventListener('keydown', onKey);
        document.body.style.overflow = '';
      };
    } else {
      animate(trayY, -CARD_TRAY_HEIGHT, {
        type: 'spring',
        stiffness: 400,
        damping: 36,
        mass: 0.72,
      });
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, trayY, onClose]);

  const handleCloseDragStart = (clientY: number) => {
    vDragStartYRef.current = clientY;
    vStartTrayYRef.current = trayY.get();
    vLastMoveRef.current = {t: performance.now(), y: clientY};
    vVelRef.current = 0;
  };

  const handleCloseDragMove = (clientY: number) => {
    if (vDragStartYRef.current === null) return;
    const dy = clientY - vDragStartYRef.current;
    const now = performance.now();
    const dt = Math.max(1, now - vLastMoveRef.current.t);
    vVelRef.current = (clientY - vLastMoveRef.current.y) / dt;
    vLastMoveRef.current = {t: now, y: clientY};

    const raw = vStartTrayYRef.current + dy;
    const next = raw > 0 ? raw * 0.2 : Math.max(-CARD_TRAY_HEIGHT, raw);
    trayY.set(next);
  };

  const handleCloseDragEnd = () => {
    if (vDragStartYRef.current === null) return;
    vDragStartYRef.current = null;
    if (trayY.get() < -72 || vVelRef.current < -0.45) {
      onClose();
    } else {
      onOpen();
      animate(trayY, 0, {
        type: 'spring',
        stiffness: 340,
        damping: 25,
        mass: 0.8,
      });
    }
  };

  return (
    <div
      className={`fixed inset-0 z-50 ${isVisible ? 'pointer-events-auto' : 'pointer-events-none'}`}
      aria-hidden={!isVisible}
      onTouchStart={(e) => {
        if (!open || !e.touches[0]) return;
        // Always allow swiping UP from anywhere on the lower blurred backdrop to close!
        const el = e.target as HTMLElement | null;
        if (el?.closest('[data-card="true"]') || el?.closest('[data-carousel-area="true"]')) return;
        handleCloseDragStart(e.touches[0].clientY);
      }}
      onTouchMove={(e) => {
        if (!open || !e.touches[0]) return;
        handleCloseDragMove(e.touches[0].clientY);
      }}
      onTouchEnd={handleCloseDragEnd}
      onTouchCancel={handleCloseDragEnd}
    >
      {/* ── Lightweight GPU-composited scrim + soft blur (zero lag on Android WebView!) ── */}
      <motion.div
        aria-hidden="true"
        onClick={onClose}
        onPointerDown={(e) => {
          if (e.pointerType !== 'touch') handleCloseDragStart(e.clientY);
        }}
        onPointerMove={(e) => {
          if (e.pointerType !== 'touch') handleCloseDragMove(e.clientY);
        }}
        onPointerUp={(e) => {
          if (e.pointerType !== 'touch') handleCloseDragEnd();
        }}
        style={{
          opacity: backdropOpacity,
          backdropFilter: 'blur(10px)',
          WebkitBackdropFilter: 'blur(10px)',
          backgroundColor: isLight ? 'rgba(247, 247, 245, 0.68)' : 'rgba(7, 7, 10, 0.72)',
          willChange: 'opacity',
        }}
        className="absolute inset-0 cursor-pointer touch-none"
      />

      {/* ── FLOATING LIQUID CARD STAGE (GPU translate3d only, dead-center carousel!) ── */}
      <motion.div
        style={{
          y: trayY,
          opacity: trayOpacity,
          willChange: 'transform, opacity',
        }}
        onPointerDown={(e) => {
          if (e.pointerType === 'touch') return;
          if ((e.target as HTMLElement).closest('[data-carousel-area]')) return;
          handleCloseDragStart(e.clientY);
        }}
        onPointerMove={(e) => {
          if (e.pointerType === 'touch') return;
          handleCloseDragMove(e.clientY);
        }}
        onPointerUp={(e) => {
          if (e.pointerType === 'touch') return;
          handleCloseDragEnd();
        }}
        onPointerCancel={(e) => {
          if (e.pointerType === 'touch') return;
          handleCloseDragEnd();
        }}
        className="relative z-10 w-full pt-[max(4.5rem,calc(env(safe-area-inset-top)+3.25rem))] pb-6 select-none"
      >
        {/* IMPORTANT: justify-start (NOT justify-center!) so carouselX=0 puts card 0 DEAD CENTER */}
        <div
          data-carousel-area="true"
          className="relative w-full py-6 -my-4 flex items-center justify-start overflow-x-clip overflow-y-visible touch-none cursor-grab active:cursor-grabbing"
          onTouchStart={(e) => {
            if (!open || !e.touches[0]) return;
            hDragStartRef.current = {x: e.touches[0].clientX, y: e.touches[0].clientY};
            handleCloseDragStart(e.touches[0].clientY);
          }}
          onTouchMove={(e) => {
            if (!open || !e.touches[0] || !hDragStartRef.current) return;
            const dx = Math.abs(e.touches[0].clientX - hDragStartRef.current.x);
            const dy = e.touches[0].clientY - hDragStartRef.current.y;
            // If user pulls UP straight over the cards, smoothly close the tray!
            if (dy < -14 && Math.abs(dy) > dx * 1.15) {
              handleCloseDragMove(e.touches[0].clientY);
            }
          }}
          onTouchEnd={() => {
            hDragStartRef.current = null;
            handleCloseDragEnd();
          }}
        >
          {accounts.length === 0 ? (
            <div className="w-full px-6 flex justify-center">
              <div className={`w-full max-w-[320px] px-7 py-7 text-center rounded-[28px] border shadow-[0_18px_50px_rgba(0,0,0,0.12)] ${isLight ? 'bg-white border-black/[0.08] text-[#111113]' : 'bg-[#121218] border-white/[0.12] text-white'}`}>
                <p className="font-display text-[18px] font-bold tracking-[-0.02em]">No cards added yet</p>
                <p className={`text-[12px] mt-1.5 max-w-[26ch] mx-auto ${isLight ? 'text-[#71717A]' : 'text-white/60'}`}>
                  Add a debit card, credit card, or cash wallet to swipe and log instantly.
                </p>
                {onAddCard && (
                  <button
                    type="button"
                    onClick={() => {
                      onClose();
                      onAddCard();
                    }}
                    className="mt-4 h-10 px-6 rounded-full bg-[#FFB800] hover:bg-[#FFC426] text-[#0A0A0C] text-[13px] font-bold cursor-pointer active:scale-95 transition-transform"
                  >
                    + Add card
                  </button>
                )}
              </div>
            </div>
          ) : (
          <motion.div
            drag="x"
            dragConstraints={{
              left: -(Math.max(0, accounts.length - 1) * CARD_STEP),
              right: 0,
            }}
            dragElastic={0.16}
            dragMomentum={false}
            style={{
              x: carouselX,
              gap: CARD_GAP,
              paddingLeft: `calc(50vw - ${CARD_WIDTH / 2}px)`,
              paddingRight: `calc(50vw - ${CARD_WIDTH / 2}px)`,
            }}
            onDragStart={(_, info) => {
              hDragStartRef.current = {x: info.point.x, y: info.point.y};
              didSwipeHRef.current = false;
            }}
            onDrag={(_, info) => {
              if (hDragStartRef.current !== null && Math.abs(info.point.x - hDragStartRef.current.x) > 8) {
                didSwipeHRef.current = true;
              }
            }}
            onDragEnd={(_, info) => {
              hDragStartRef.current = null;
              const currentX = carouselX.get();
              const projectedX = currentX + info.velocity.x * 0.22;
              const rawIdx = Math.round(-projectedX / CARD_STEP);
              const clamped = Math.max(0, Math.min(accounts.length - 1, rawIdx));
              if (clamped !== centerIndex) {
                try {
                  navigator.vibrate?.(6);
                } catch {
                  // Optional
                }
              }
              snapToCard(clamped);
            }}
            className="flex items-center shrink-0"
          >
            {accounts.map((acc, idx) => (
              <CarouselCardItem
                key={acc.id}
                acc={acc}
                idx={idx}
                carouselX={carouselX}
                balance={accountBalances[acc.id] ?? 0}
                currency={currency}
                hideBalances={false}
                isCentered={idx === centerIndex}
                trayOpen={open}
                onPress={() => {
                  if (didSwipeHRef.current) {
                    didSwipeHRef.current = false;
                    return;
                  }
                  // Single-click directly enters the tapped card!
                  onSelectCard(acc);
                }}
              />
            ))}
          </motion.div>
          )}
        </div>

        {/* Minimal indicator dots + whisper-quiet up-dismiss bar synced with theme */}
        <div
          onClick={onClose}
          className="mt-2 flex flex-col items-center gap-3 cursor-pointer"
        >
          <div className="flex items-center gap-1.5" aria-hidden="true">
            {accounts.map((acc, idx) => (
              <span
                key={acc.id}
                className={`h-1 rounded-full transition-all duration-200 ${
                  idx === centerIndex
                    ? isLight
                      ? 'w-4 bg-[#111113]'
                      : 'w-4 bg-white'
                    : isLight
                    ? 'w-1 bg-black/25'
                    : 'w-1 bg-white/30'
                }`}
              />
            ))}
          </div>
          <span
            className={`w-10 h-1 rounded-full ${isLight ? 'bg-black/25' : 'bg-white/30'}`}
            aria-hidden="true"
          />
        </div>
      </motion.div>
    </div>
  );
};
