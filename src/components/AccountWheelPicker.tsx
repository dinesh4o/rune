import React, {useRef} from 'react';
import {motion} from 'framer-motion';
import {ChevronsUpDown} from 'lucide-react';
import type {Account, CurrencyCode} from '../types';
import {formatCurrency} from '../utils/finance';

interface AccountWheelPickerProps {
  accounts: Account[];
  accountBalances: Record<string, number>;
  selectedAccountId: string;
  currency: CurrencyCode;
  onChange: (accountId: string) => void;
}

const ROW_HEIGHT = 38;

/**
 * Exact vertical iOS-style rolling drum account selector:
 * - Active centered row: crisp bright white name + inline muted balance + ↕ icon
 * - Neighboring rows above/below: softly scaled, dimmed, and faded out via edge mask
 * - Drag up/down, scroll wheel, or tap neighbor rows for buttery spring-driven rolling
 */
export const AccountWheelPicker: React.FC<AccountWheelPickerProps> = ({
  accounts,
  accountBalances,
  selectedAccountId,
  currency,
  onChange,
}) => {
  const dragStartYRef = useRef<number | null>(null);
  const startIdxRef = useRef<number>(0);
  const lastWheelRef = useRef<number>(0);

  const selectedIndex = Math.max(
    0,
    accounts.findIndex((a) => a.id === selectedAccountId),
  );

  const selectByIndex = (nextIdx: number) => {
    const clamped = Math.max(0, Math.min(accounts.length - 1, nextIdx));
    if (clamped !== selectedIndex && accounts[clamped]) {
      onChange(accounts[clamped].id);
      try {
        navigator.vibrate?.(6);
      } catch {
        // Optional subtle detent haptic
      }
    }
  };

  const handlePointerDown = (e: React.PointerEvent) => {
    dragStartYRef.current = e.clientY;
    startIdxRef.current = selectedIndex;
    try {
      e.currentTarget.setPointerCapture(e.pointerId);
    } catch {
      // Ignore synthetic events
    }
  };

  const handlePointerMove = (e: React.PointerEvent) => {
    if (dragStartYRef.current === null) return;
    const dy = e.clientY - dragStartYRef.current;
    // Pulling UP (negative dy) advances to next account; pulling DOWN goes to previous
    const stepDelta = Math.round(-dy / 30);
    selectByIndex(startIdxRef.current + stepDelta);
  };

  const handlePointerUp = () => {
    dragStartYRef.current = null;
  };

  const handleWheel = (e: React.WheelEvent) => {
    const now = performance.now();
    if (now - lastWheelRef.current < 130) return;
    if (Math.abs(e.deltaY) < 10) return;
    lastWheelRef.current = now;
    selectByIndex(selectedIndex + (e.deltaY > 0 ? 1 : -1));
  };

  if (accounts.length === 0) return null;

  return (
    <div
      onPointerDown={handlePointerDown}
      onPointerMove={handlePointerMove}
      onPointerUp={handlePointerUp}
      onPointerCancel={handlePointerUp}
      onWheel={handleWheel}
      role="listbox"
      aria-label="Choose account"
      className="relative w-full h-[116px] flex items-center justify-center overflow-hidden touch-none cursor-ns-resize select-none px-6"
      style={{
        maskImage:
          'linear-gradient(to bottom, transparent 0%, rgba(0,0,0,0.6) 18%, black 38%, black 62%, rgba(0,0,0,0.6) 82%, transparent 100%)',
        WebkitMaskImage:
          'linear-gradient(to bottom, transparent 0%, rgba(0,0,0,0.6) 18%, black 38%, black 62%, rgba(0,0,0,0.6) 82%, transparent 100%)',
      }}
    >
      {/* Rolling drum items centered on selectedIndex */}
      {accounts.map((acc, idx) => {
        const offset = idx - selectedIndex;
        const abs = Math.abs(offset);
        if (abs > 2) return null;

        const isActive = offset === 0;
        const bal = accountBalances[acc.id] ?? 0;
        const shortName = acc.name.replace(/\s+(Debit|Credit|Vault|Cash)$/i, '');

        return (
          <motion.button
            key={acc.id}
            type="button"
            role="option"
            aria-selected={isActive}
            onClick={(e) => {
              e.stopPropagation();
              selectByIndex(idx);
            }}
            initial={false}
            animate={{
              y: offset * ROW_HEIGHT,
              scale: isActive ? 1 : abs === 1 ? 0.93 : 0.85,
              opacity: isActive ? 1 : abs === 1 ? 0.36 : 0.12,
              rotateX: offset * -18,
            }}
            transition={{
              type: 'spring',
              stiffness: 380,
              damping: 32,
              mass: 0.72,
            }}
            style={{
              transformPerspective: 500,
            }}
            className="absolute inset-x-0 mx-auto h-[38px] max-w-[320px] flex items-center justify-center gap-2 cursor-pointer whitespace-nowrap"
          >
            <span
              className={`text-[15px] tracking-[-0.01em] ${
                isActive
                  ? 'font-semibold text-[#111113] dark:text-white'
                  : 'font-medium text-[#111113]/75 dark:text-white/80'
              }`}
            >
              {shortName}
              {acc.last4 !== '0000' && (
                <span
                  className={
                    isActive
                      ? 'text-[#111113]/75 dark:text-white/90 font-medium'
                      : 'text-[#111113]/50 dark:text-white/60'
                  }
                >
                  {' '}
                  ·· {acc.last4}
                </span>
              )}
            </span>

            {isActive && (
              <span className="text-[13px] font-medium text-[#71717A] dark:text-white/45 tabular-nums ml-0.5">
                {formatCurrency(bal, currency)}
              </span>
            )}
          </motion.button>
        );
      })}

      {/* Right-aligned subtle ↕ indicator anchored to center row */}
      <ChevronsUpDown
        aria-hidden="true"
        className="pointer-events-none absolute right-6 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-[#71717A] dark:text-white/45"
        strokeWidth={2}
      />
    </div>
  );
};
