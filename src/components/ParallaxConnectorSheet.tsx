import React, {useEffect, useRef, useState} from 'react';
import {
  AnimatePresence,
  motion,
  useDragControls,
  useMotionValue,
  useTransform,
} from 'framer-motion';
import {Check, Loader2, X} from 'lucide-react';
import {ServiceLogo} from './ServiceLogo';

export interface ParallaxToolItem {
  id: string;
  name: string;
  /** Used by ServiceLogo to match brand SVG */
  logoName: string;
  subtitle?: string;
  /** Ambient bottom glow color when this item is centered */
  glowColor: string;
  /** Whether already added/connected */
  active?: boolean;
  /** Whether currently connecting/working */
  busy?: boolean;
  /** Right button label when not active */
  actionLabel?: string;
  /** Right button label when active */
  activeLabel?: string;
}

interface ParallaxConnectorSheetProps {
  open: boolean;
  onClose: () => void;
  title: string;
  description: string;
  items: ParallaxToolItem[];
  /** Number of rows shown inside the frosted list card (default 3, matching reference) */
  listLimit?: number;
  /** Footer disclaimer text (e.g. local preview note) */
  footnote?: string;
  /** Bottom full-width glass CTA pill label */
  ctaLabel: string;
  onCtaClick: () => void;
  onItemAction: (item: ParallaxToolItem) => void;
  /** Optional index to spotlight on open */
  initialIndex?: number;
}

/**
 * Pixel-faithful recreation of the Grok "Bring your tools" draggable obsidian sheet:
 * - Curved depth-of-field blurred floating icon arc carousel (interactive tap/swipe!)
 * - Soft ambient glow hugging the bottom edge tinted to the focused brand color
 * - Crisp frosted translucent list rows with animated Add / Connect -> Added ✓ pills
 * - Smooth spring drag-down-to-dismiss top handle & live dimmed backdrop
 */
export const ParallaxConnectorSheet: React.FC<ParallaxConnectorSheetProps> = ({
  open,
  onClose,
  title,
  description,
  items,
  listLimit = 3,
  footnote,
  ctaLabel,
  onCtaClick,
  onItemAction,
  initialIndex = 0,
}) => {
  const [focusIdx, setFocusIdx] = useState(initialIndex);
  const autoPausedRef = useRef(false);
  const swipeStartXRef = useRef<number | null>(null);

  const dragControls = useDragControls();
  const y = useMotionValue(0);
  const backdropOpacity = useTransform(y, [0, 320], [1, 0]);
  const handleScaleX = useTransform(y, [0, 160], [1, 1.3]);

  useEffect(() => {
    if (!open) return;
    y.set(0);
    setFocusIdx(Math.min(initialIndex, Math.max(0, items.length - 1)));
    autoPausedRef.current = false;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    document.body.style.overflow = 'hidden';
    return () => {
      window.removeEventListener('keydown', onKey);
      document.body.style.overflow = '';
    };
  }, [open, onClose, y, initialIndex, items.length]);

  // Subtle living carousel rotation until user interacts
  useEffect(() => {
    if (!open || items.length < 3) return;
    const id = window.setInterval(() => {
      if (autoPausedRef.current) return;
      setFocusIdx((cur) => (cur + 1) % items.length);
    }, 2800);
    return () => window.clearInterval(id);
  }, [open, items.length]);

  const focusedItem = items[focusIdx] ?? items[0];
  const glowColor = focusedItem?.glowColor ?? 'rgba(139, 92, 246, 0.55)';

  // Build ordered visible list starting gently around the active items (default first listLimit)
  const visibleRows = items.slice(0, listLimit);

  // Wrap-around signed offset for smooth circular arc (-2, -1, 0, +1, +2)
  const getArcOffset = (idx: number): number => {
    const n = items.length;
    if (n === 0) return 0;
    let diff = idx - focusIdx;
    while (diff > n / 2) diff -= n;
    while (diff < -n / 2) diff += n;
    return diff;
  };

  const handleArcPointerDown = (e: React.PointerEvent) => {
    swipeStartXRef.current = e.clientX;
    autoPausedRef.current = true;
  };

  const handleArcPointerUp = (e: React.PointerEvent) => {
    if (swipeStartXRef.current === null || items.length < 2) return;
    const dx = e.clientX - swipeStartXRef.current;
    swipeStartXRef.current = null;
    if (Math.abs(dx) > 32) {
      setFocusIdx((cur) => (cur + (dx < 0 ? 1 : -1) + items.length) % items.length);
    }
  };

  return (
    <AnimatePresence>
      {open && (
        <div
          className="fixed inset-0 z-50 flex items-end sm:items-center justify-center p-0 sm:p-4"
          role="dialog"
          aria-modal="true"
          aria-label={title}
        >
          <motion.div
            key="parallax-backdrop"
            initial={{opacity: 0}}
            animate={{opacity: 1}}
            exit={{opacity: 0}}
            transition={{duration: 0.24}}
            style={{opacity: backdropOpacity}}
            onClick={onClose}
            className="absolute inset-0 bg-black/40 dark:bg-black/75 backdrop-blur-md"
          />

          <motion.div
            key="parallax-sheet"
            initial={{y: '100%'}}
            animate={{y: 0}}
            exit={{y: '100%'}}
            transition={{type: 'spring', stiffness: 360, damping: 36, mass: 0.9}}
            drag="y"
            dragListener={false}
            dragControls={dragControls}
            dragConstraints={{top: 0, bottom: 0}}
            dragElastic={{top: 0.03, bottom: 0.85}}
            style={{y}}
            onDragEnd={(_, info) => {
              if (info.offset.y > 110 || info.velocity.y > 420) {
                onClose();
              }
            }}
            className="relative z-10 w-full sm:max-w-[440px] lg:max-w-[540px] max-h-[90dvh] rounded-t-[36px] sm:rounded-[30px] overflow-hidden bg-[#F7F7F5] dark:bg-[#0E0E11] text-[#111113] dark:text-white border-t sm:border border-black/[0.08] dark:border-white/[0.1] shadow-[0_-24px_80px_rgba(0,0,0,0.18)] dark:shadow-[0_-24px_80px_rgba(0,0,0,0.65)] flex flex-col select-none"
          >
            {/* Dynamic bottom-edge ambient aurora wash tinted to centered brand icon */}
            <motion.div
              aria-hidden="true"
              className="pointer-events-none absolute -bottom-24 left-1/2 -translate-x-1/2 w-[125%] h-[240px] rounded-full opacity-25 dark:opacity-55"
              animate={{background: `radial-gradient(ellipse at 50% 70%, ${glowColor} 0%, transparent 72%)`}}
              transition={{duration: 0.65, ease: 'easeOut'}}
              style={{filter: 'blur(40px)'}}
            />

            {/* Top draggable handle + floating circular close × */}
            <div
              onPointerDown={(e) => dragControls.start(e)}
              className="relative z-20 shrink-0 touch-none cursor-grab active:cursor-grabbing lg:cursor-default px-5 pt-3 pb-1"
            >
              <div className="flex justify-center lg:hidden">
                <motion.span
                  style={{scaleX: handleScaleX}}
                  className="w-11 h-1.5 rounded-full bg-black/15 dark:bg-white/25"
                  aria-hidden="true"
                />
              </div>

              <button
                type="button"
                onPointerDown={(e) => e.stopPropagation()}
                onClick={onClose}
                aria-label="Close"
                className="mt-1 w-9 h-9 rounded-full bg-black/[0.06] hover:bg-black/[0.12] dark:bg-white/[0.08] dark:hover:bg-white/[0.15] text-[#111113] dark:text-white/90 inline-flex items-center justify-center active:scale-90 transition-all cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {/* ── DEPTH-OF-FIELD BLURRED PARALLAX ICON ARC CAROUSEL ── */}
            <div
              onPointerDown={handleArcPointerDown}
              onPointerUp={handleArcPointerUp}
              className="relative z-10 h-[146px] flex items-center justify-center overflow-hidden touch-pan-x cursor-grab active:cursor-grabbing shrink-0"
              aria-label="Swipe or tap icons to explore"
            >
              {items.map((item, idx) => {
                const offset = getArcOffset(idx);
                const abs = Math.abs(offset);
                if (abs > 2.5) return null;

                // Exact reference arc geometry: center huge & sharp, outer dropped & blurred
                const tx = offset * 82;
                const ty = abs === 0 ? -6 : abs === 1 ? 14 : 38;
                const scale = abs === 0 ? 1.12 : abs === 1 ? 0.8 : 0.62;
                const blurPx = abs === 0 ? 0 : abs === 1 ? 2.4 : 4.8;
                const opacity = abs === 0 ? 1 : abs === 1 ? 0.68 : 0.3;

                return (
                  <motion.button
                    key={item.id}
                    type="button"
                    onClick={() => {
                      autoPausedRef.current = true;
                      if (idx === focusIdx) {
                        onItemAction(item);
                      } else {
                        setFocusIdx(idx);
                      }
                    }}
                    initial={false}
                    animate={{
                      x: tx,
                      y: ty,
                      scale,
                      opacity,
                      filter: `blur(${blurPx}px)`,
                    }}
                    transition={{type: 'spring', stiffness: 280, damping: 28, mass: 0.9}}
                    style={{zIndex: 20 - abs}}
                    aria-label={item.name}
                    className="absolute flex items-center justify-center cursor-pointer"
                  >
                    <div
                      className={`rounded-[22px] overflow-hidden ${
                        abs === 0 ? 'shadow-[0_14px_34px_rgba(0,0,0,0.18)] dark:shadow-[0_18px_46px_rgba(0,0,0,0.6)]' : ''
                      }`}
                    >
                      <ServiceLogo
                        name={item.logoName}
                        size="xl"
                        fallbackInitial={item.name.charAt(0)}
                        fallbackBg="#18181B"
                        fallbackFg="#FFFFFF"
                      />
                    </div>
                  </motion.button>
                );
              })}
            </div>

            {/* ── CONTENT AREA ── */}
            <div className="relative z-20 flex-1 min-h-0 overflow-y-auto overscroll-contain no-scrollbar px-5 pb-7 flex flex-col">
              <h2 className="font-display text-[21px] font-bold tracking-[-0.025em] text-[#111113] dark:text-white">
                {title}
              </h2>
              <p className="mt-1 text-[13px] leading-relaxed text-[#71717A] dark:text-white/55">
                {description}
              </p>

              {/* Clean list card synced to Light / Dark theme */}
              <div className="mt-5 rounded-[22px] bg-white dark:bg-white/[0.045] border border-black/[0.07] dark:border-white/[0.09] backdrop-blur-xl divide-y divide-black/[0.05] dark:divide-white/[0.07] overflow-hidden">
                {visibleRows.map((item) => (
                  <div
                    key={item.id}
                    className="px-3.5 py-3 flex items-center gap-3"
                  >
                    <ServiceLogo
                      name={item.logoName}
                      size="sm"
                      fallbackInitial={item.name.charAt(0)}
                    />
                    <div className="min-w-0 flex-1">
                      <p className="text-[14px] font-semibold text-[#111113] dark:text-white truncate">
                        {item.name}
                      </p>
                      {item.subtitle && (
                        <p className="text-[11px] text-[#71717A] dark:text-white/45 truncate">
                          {item.subtitle}
                        </p>
                      )}
                    </div>
                    <motion.button
                      type="button"
                      whileTap={{scale: 0.92}}
                      disabled={item.busy}
                      onClick={() => onItemAction(item)}
                      className={`h-8 px-3.5 rounded-full text-[12px] font-semibold shrink-0 inline-flex items-center gap-1.5 transition-all cursor-pointer ${
                        item.active
                          ? 'bg-emerald-500/15 text-emerald-700 dark:bg-emerald-400/20 dark:text-emerald-300 border border-emerald-500/25 dark:border-emerald-400/25'
                          : 'bg-black/[0.06] hover:bg-black/[0.11] text-[#111113] dark:bg-white/[0.1] dark:hover:bg-white/[0.18] dark:text-white border border-black/[0.05] dark:border-white/[0.1]'
                      }`}
                    >
                      {item.busy ? (
                        <Loader2 className="w-3.5 h-3.5 animate-spin" />
                      ) : item.active ? (
                        <>
                          <Check className="w-3 h-3" strokeWidth={3} />
                          {item.activeLabel ?? 'Added'}
                        </>
                      ) : (
                        item.actionLabel ?? 'Add'
                      )}
                    </motion.button>
                  </div>
                ))}
              </div>

              {footnote && (
                <p className="mt-2.5 px-1 text-[11px] text-[#71717A] dark:text-white/40 leading-snug">
                  {footnote}
                </p>
              )}

              {/* Bottom pill CTA synced to theme */}
              <motion.button
                type="button"
                whileTap={{scale: 0.96}}
                onClick={onCtaClick}
                className="mt-5 w-full h-[52px] rounded-full bg-[#111113] hover:bg-[#1E1E24] text-white dark:bg-white/[0.08] dark:hover:bg-white/[0.14] border border-transparent dark:border-white/[0.14] text-[14px] font-semibold backdrop-blur-xl transition-colors cursor-pointer"
              >
                {ctaLabel}
              </motion.button>
            </div>
          </motion.div>
        </div>
      )}
    </AnimatePresence>
  );
};
