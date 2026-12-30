import React, {useEffect, useRef, useState} from 'react';
import type {PointerEvent} from 'react';
import {
  AnimatePresence,
  motion,
  useDragControls,
  useMotionValue,
  useTransform,
} from 'framer-motion';
import {Check, Search, X} from 'lucide-react';
import {CURRENCIES} from '../data/categories';
import type {CurrencyCode} from '../types';

interface CurrencyOption {
  code: CurrencyCode;
  name: string;
  symbol: string;
}

const CURRENCY_OPTIONS: CurrencyOption[] = [
  {code: 'USD', name: 'Dollar', symbol: CURRENCIES.USD.symbol},
  {code: 'EUR', name: 'Euro', symbol: CURRENCIES.EUR.symbol},
  {code: 'INR', name: 'Rupee', symbol: CURRENCIES.INR.symbol},
  {code: 'GBP', name: 'Pound', symbol: CURRENCIES.GBP.symbol},
  {code: 'JPY', name: 'Yen', symbol: CURRENCIES.JPY.symbol},
  {code: 'CAD', name: 'Canadian Dollar', symbol: CURRENCIES.CAD.symbol},
  {code: 'AUD', name: 'Australian Dollar', symbol: CURRENCIES.AUD.symbol},
];

const wrap = (n: number) =>
  ((n % CURRENCY_OPTIONS.length) + CURRENCY_OPTIONS.length) % CURRENCY_OPTIONS.length;

interface CurrencyWheelSheetProps {
  open: boolean;
  value: CurrencyCode;
  onClose: () => void;
  onSelect: (code: CurrencyCode) => void;
}

/**
 * Semicircular momentum-driven currency wheel inside a draggable bottom sheet.
 * Synced cleanly with Rune's Light/Dark theme & Electric Amber (#FFB800) accent.
 */
export const CurrencyWheelSheet: React.FC<CurrencyWheelSheetProps> = ({
  open,
  value,
  onClose,
  onSelect,
}) => {
  const initialIndex = Math.max(
    0,
    CURRENCY_OPTIONS.findIndex((c) => c.code === value),
  );
  const [position, setPosition] = useState(initialIndex);
  const [query, setQuery] = useState('');

  const filteredOptions = CURRENCY_OPTIONS.filter((c) => {
    const q = query.trim().toLowerCase();
    if (!q) return true;
    return (
      c.name.toLowerCase().includes(q) ||
      c.code.toLowerCase().includes(q) ||
      c.symbol.toLowerCase().includes(q)
    );
  });

  const currentRef = useRef(initialIndex);
  const frameRef = useRef(0);
  const draggingRef = useRef(false);
  const lastYRef = useRef(0);
  const lastTimeRef = useRef(0);
  const velocityRef = useRef(0);
  const lastDetentRef = useRef(initialIndex);
  const svgRef = useRef<SVGSVGElement>(null);

  const dragControls = useDragControls();
  const sheetY = useMotionValue(0);
  const backdropOpacity = useTransform(sheetY, [0, 300], [1, 0]);
  const handleScaleX = useTransform(sheetY, [0, 160], [1, 1.3]);

  const selected = CURRENCY_OPTIONS[wrap(Math.round(position))];

  const update = (nextVal: number) => {
    currentRef.current = nextVal;
    setPosition(nextVal);
    const rounded = Math.round(nextVal);
    if (rounded !== lastDetentRef.current) {
      lastDetentRef.current = rounded;
      try {
        navigator.vibrate?.(5);
      } catch {
        // Optional subtle detent
      }
    }
  };

  const snap = (target: number) => {
    cancelAnimationFrame(frameRef.current);
    const animate = () => {
      const distance = target - currentRef.current;
      if (Math.abs(distance) < 0.002) {
        update(target);
        return;
      }
      update(currentRef.current + distance * 0.14);
      frameRef.current = requestAnimationFrame(animate);
    };
    frameRef.current = requestAnimationFrame(animate);
  };

  useEffect(() => {
    if (!open) return;
    sheetY.set(0);
    const idx = Math.max(
      0,
      CURRENCY_OPTIONS.findIndex((c) => c.code === value),
    );
    currentRef.current = idx;
    lastDetentRef.current = idx;
    setPosition(idx);
    setQuery('');
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    document.body.style.overflow = 'hidden';
    return () => {
      window.removeEventListener('keydown', onKey);
      document.body.style.overflow = '';
      cancelAnimationFrame(frameRef.current);
    };
  }, [open, value, onClose, sheetY]);

  useEffect(() => {
    if (!open) return;
    const el = svgRef.current;
    if (!el) return;
    const onWheel = (e: WheelEvent) => {
      e.preventDefault();
      snap(Math.round(currentRef.current) + (e.deltaY > 0 ? 1 : -1));
    };
    el.addEventListener('wheel', onWheel, {passive: false});
    return () => {
      el.removeEventListener('wheel', onWheel);
      cancelAnimationFrame(frameRef.current);
    };
  }, [open]);

  const handlePointerDown = (e: PointerEvent<SVGSVGElement>) => {
    cancelAnimationFrame(frameRef.current);
    draggingRef.current = true;
    lastYRef.current = e.clientY;
    lastTimeRef.current = performance.now();
    velocityRef.current = 0;
    try {
      e.currentTarget.setPointerCapture(e.pointerId);
    } catch {
      // Ignore synthetic events
    }
  };

  const handlePointerMove = (e: PointerEvent<SVGSVGElement>) => {
    if (!draggingRef.current) return;
    const now = performance.now();
    const delta = lastYRef.current - e.clientY;
    const dt = Math.max(now - lastTimeRef.current, 1);
    const movement = delta / 48;

    velocityRef.current = velocityRef.current * 0.65 + (movement / dt) * 16 * 0.35;
    update(currentRef.current + movement);
    lastYRef.current = e.clientY;
    lastTimeRef.current = now;
  };

  const handlePointerUp = () => {
    if (!draggingRef.current) return;
    draggingRef.current = false;
    const momentum =
      performance.now() - lastTimeRef.current > 100
        ? 0
        : Math.max(-3, Math.min(3, velocityRef.current * 6));
    snap(Math.round(currentRef.current + momentum));
  };

  const visibleItems = Array.from({length: 9}, (_, i) => Math.floor(position) - 4 + i);

  const handleConfirm = () => {
    onSelect(selected.code);
    onClose();
  };

  return (
    <AnimatePresence>
      {open && (
        <div
          className="fixed inset-0 z-50 flex items-end sm:items-center justify-center p-0 sm:p-4"
          role="dialog"
          aria-modal="true"
          aria-label="Choose currency"
        >
          <motion.div
            key="currency-wheel-backdrop"
            initial={{opacity: 0}}
            animate={{opacity: 1}}
            exit={{opacity: 0}}
            transition={{duration: 0.22}}
            style={{opacity: backdropOpacity}}
            onClick={onClose}
            className="absolute inset-0 bg-black/45 dark:bg-black/70 backdrop-blur-md"
          />

          <motion.div
            key="currency-wheel-panel"
            initial={{y: '100%'}}
            animate={{y: 0}}
            exit={{y: '100%'}}
            transition={{type: 'spring', stiffness: 360, damping: 35, mass: 0.9}}
            drag="y"
            dragListener={false}
            dragControls={dragControls}
            dragConstraints={{top: 0, bottom: 0}}
            dragElastic={{top: 0.03, bottom: 0.85}}
            style={{y: sheetY}}
            onDragEnd={(_, info) => {
              if (info.offset.y > 110 || info.velocity.y > 420) {
                onClose();
              }
            }}
            className="relative z-10 w-full sm:max-w-[420px] rounded-t-[36px] sm:rounded-[34px] bg-[#F7F7F5] dark:bg-[#0B0B0F] text-[#111113] dark:text-white border-t sm:border border-black/[0.08] dark:border-white/[0.1] shadow-[0_-24px_80px_rgba(0,0,0,0.22)] dark:shadow-[0_-24px_80px_rgba(0,0,0,0.72)] overflow-hidden flex flex-col select-none"
          >
            {/* Draggable top handle + editorial header */}
            <div
              onPointerDown={(e) => dragControls.start(e)}
              className="touch-none cursor-grab active:cursor-grabbing px-6 pt-3 pb-1 shrink-0"
            >
              <div className="flex justify-center pb-3">
                <motion.span
                  style={{scaleX: handleScaleX}}
                  className="w-11 h-1.5 rounded-full bg-black/15 dark:bg-white/25"
                  aria-hidden="true"
                />
              </div>

              <div className="flex items-start justify-between gap-3">
                <div>
                  <h2 className="font-display text-[24px] font-bold tracking-[-0.03em] leading-tight">
                    Choose currency.
                  </h2>
                  <p className="text-[13px] text-[#71717A] dark:text-white/50 mt-0.5">
                    Spin to make it yours.
                  </p>
                </div>

                <button
                  type="button"
                  onPointerDown={(e) => e.stopPropagation()}
                  onClick={onClose}
                  aria-label="Close"
                  className="w-9 h-9 rounded-full bg-black/[0.06] dark:bg-white/[0.08] hover:bg-black/[0.1] dark:hover:bg-white/[0.14] text-[#111113] dark:text-white inline-flex items-center justify-center cursor-pointer shrink-0 transition-colors"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
            </div>

            {/* Search bar */}
            <div className="px-6 pt-2 pb-1 shrink-0">
              <div className="relative">
                <Search className="w-4 h-4 text-[#71717A] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  type="text"
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                  placeholder="Search currency, code, or symbol…"
                  aria-label="Search currency"
                  className="w-full h-10 pl-10 pr-9 rounded-full bg-black/[0.05] dark:bg-white/[0.08] text-[13px] text-[#111113] dark:text-white placeholder:text-[#71717A] focus:outline-none focus:ring-2 focus:ring-[#FFB800]"
                />
                {query && (
                  <button
                    type="button"
                    onClick={() => setQuery('')}
                    aria-label="Clear search"
                    className="absolute right-2.5 top-1/2 -translate-y-1/2 w-6 h-6 rounded-full inline-flex items-center justify-center text-[#71717A] hover:text-[#111113] dark:hover:text-white cursor-pointer"
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                )}
              </div>
            </div>

            {/* Filtered search results list OR semicircular momentum SVG currency dial */}
            {query.trim() ? (
              <div className="px-5 py-3 h-[300px] overflow-y-auto no-scrollbar flex flex-col gap-1.5">
                {filteredOptions.length === 0 ? (
                  <p className="text-sm text-[#71717A] text-center py-12">
                    No currencies match &ldquo;{query.trim()}&rdquo;.
                  </p>
                ) : (
                  filteredOptions.map((opt) => {
                    const isCurrent = selected.code === opt.code;
                    return (
                      <button
                        key={opt.code}
                        type="button"
                        onClick={() => {
                          onSelect(opt.code);
                          onClose();
                        }}
                        className={`w-full px-4 py-3 rounded-2xl flex items-center justify-between gap-3 text-left transition-colors cursor-pointer ${
                          isCurrent
                            ? 'bg-[#FFF6D6] dark:bg-[#2A220A] border border-[#FFB800]/60'
                            : 'bg-white dark:bg-[#14141A] border border-black/[0.05] dark:border-white/[0.07] hover:border-[#FFB800]/40'
                        }`}
                      >
                        <div className="flex items-center gap-3 min-w-0">
                          <span className="w-9 h-9 rounded-xl bg-black/[0.05] dark:bg-white/[0.08] font-display font-bold text-base inline-flex items-center justify-center shrink-0">
                            {opt.symbol}
                          </span>
                          <div className="min-w-0">
                            <p className="text-[14px] font-bold truncate">{opt.name}</p>
                            <p className="text-[11px] text-[#71717A]">{opt.code}</p>
                          </div>
                        </div>
                        {isCurrent && <Check className="w-4 h-4 text-[#B45309] dark:text-[#FFB800] shrink-0" />}
                      </button>
                    );
                  })
                )}
              </div>
            ) : (
            <div className="relative w-full py-2 flex items-center justify-center overflow-hidden">
              <svg
                ref={svgRef}
                viewBox="0 0 360 320"
                className="w-full max-w-[380px] h-[300px] touch-none cursor-ns-resize outline-none text-[#111113] dark:text-white"
                onPointerDown={handlePointerDown}
                onPointerMove={handlePointerMove}
                onPointerUp={handlePointerUp}
                onPointerCancel={() => {
                  draggingRef.current = false;
                  snap(Math.round(currentRef.current));
                }}
                tabIndex={0}
                role="spinbutton"
                aria-label="Currency wheel"
                aria-valuemin={0}
                aria-valuemax={CURRENCY_OPTIONS.length - 1}
                aria-valuenow={wrap(Math.round(position))}
                aria-valuetext={`${selected.name}, ${selected.code}`}
                onKeyDown={(e) => {
                  if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
                    e.preventDefault();
                    snap(Math.round(currentRef.current) + (e.key === 'ArrowDown' ? 1 : -1));
                  } else if (e.key === 'Enter') {
                    e.preventDefault();
                    handleConfirm();
                  }
                }}
              >
                {/* Subtle semicircular arc track */}
                <path
                  d="M 0 20 A 140 140 0 0 1 0 300"
                  fill="none"
                  stroke="currentColor"
                  strokeOpacity={0.1}
                  strokeWidth={1.5}
                />

                {/* Fixed amber selection dot */}
                <circle cx="140" cy="160" r="3.5" fill="#FFB800" />

                {visibleItems.map((index) => {
                  const distance = index - position;
                  const angle = distance * 0.46;
                  if (Math.abs(angle) > 1.42) return null;

                  const currency = CURRENCY_OPTIONS[wrap(index)];
                  const emphasis = Math.max(0, 1 - Math.abs(distance));

                  const radius = 158;
                  const x = Math.cos(angle) * radius;
                  const y = 160 + Math.sin(angle) * radius;
                  const opacity = Math.max(0.14, 1 - Math.abs(distance) * 0.3);
                  const fontSize = 18 + emphasis * 10;

                  return (
                    <g
                      key={index}
                      transform={`translate(${x}, ${y}) rotate(${distance * 15})`}
                      opacity={opacity}
                      onClick={(ev) => {
                        ev.stopPropagation();
                        snap(index);
                      }}
                      className="cursor-pointer"
                    >
                      <text
                        dominantBaseline="middle"
                        fontSize={fontSize}
                        fontWeight={emphasis > 0.5 ? 700 : 400}
                        fill="currentColor"
                        className="font-display"
                        style={{letterSpacing: '-0.02em'}}
                      >
                        {currency.name}{' '}
                        <tspan fill={emphasis > 0.5 ? '#FFB800' : 'currentColor'}>
                          {currency.symbol}
                        </tspan>
                      </text>
                    </g>
                  );
                })}
              </svg>
            </div>
            )}

            {/* Bottom amber CTA matching Rune style */}
            <div className="px-6 pt-1 pb-[max(1.5rem,env(safe-area-inset-bottom))] shrink-0 flex flex-col gap-2">
              <div className="text-center text-[12px] font-medium text-[#71717A] dark:text-white/45 mb-1 tabular-nums">
                Selected: <strong className="text-[#111113] dark:text-white">{selected.code}</strong> ·{' '}
                {selected.name} ({selected.symbol})
              </div>
              <motion.button
                type="button"
                whileTap={{scale: 0.97}}
                onClick={handleConfirm}
                className="w-full h-[54px] rounded-full bg-[#FFB800] hover:bg-[#FFC426] text-[#0A0A0C] text-[15px] font-bold tracking-[-0.01em] transition-colors cursor-pointer"
              >
                Continue
              </motion.button>
            </div>
          </motion.div>
        </div>
      )}
    </AnimatePresence>
  );
};
