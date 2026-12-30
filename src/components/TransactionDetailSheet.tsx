import React, {useEffect, useMemo, useState} from 'react';
import {
  AnimatePresence,
  motion,
  useDragControls,
  useMotionValue,
  useTransform,
} from 'framer-motion';
import {
  Check,
  Copy,
  CopyPlus,
  Pencil,
  Share2,
  Split,
  Trash2,
  X,
} from 'lucide-react';
import {CATEGORIES} from '../data/categories';
import type {Account, CurrencyCode, SwipeGlowId, Transaction} from '../types';
import {formatCurrency, splitCurrencyParts} from '../utils/finance';
import {AURORA_PALETTES} from './LiquidSwipeConfirm';
import {CategoryIcon} from './CategoryIcon';
import {ServiceLogo, matchServiceBrand} from './ServiceLogo';

interface TransactionDetailSheetProps {
  open: boolean;
  transaction: Transaction | null;
  accounts: Account[];
  accountBalances: Record<string, number>;
  currency: CurrencyCode;
  glowTheme?: SwipeGlowId;
  /** Highlight checkmark badge right after newly adding a transaction */
  justAdded?: boolean;
  /** Optional family member who spent or received this entry */
  paidBy?: {name: string; initials: string; color: string} | null;
  paidByName?: string;
  onClose: () => void;
  onEdit: (tx: Transaction) => void;
  onDelete: (id: string) => void;
  onDuplicate: (tx: Transaction) => void;
  onToggleSplit: (tx: Transaction) => void;
  onToggleFamily: (tx: Transaction) => void;
  onNotify: (msg: string) => void;
}

function formatReceiptDateTime(dateISO: string, timeHHmm?: string): string {
  const [y, m, d] = dateISO.split('-').map(Number);
  const dt = new Date(y || 2026, (m || 1) - 1, d || 1);
  const datePart = dt.toLocaleDateString('en-GB', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  });
  if (!timeHHmm) return datePart;
  return `${datePart} · ${timeHHmm}`;
}

/**
 * OLED Aurora Transaction Receipt & Detail Page:
 * Matches the user's exact glowing confirmation screen aesthetic while giving
 * every transaction genuinely useful actions: Edit, Split Bill (with 50/50 preview),
 * Repeat/Duplicate, Share/Copy Receipt, Family Toggle, and safe 2-tap Delete.
 */
export const TransactionDetailSheet: React.FC<TransactionDetailSheetProps> = ({
  open,
  transaction,
  accounts,
  accountBalances,
  currency,
  glowTheme = 'frost',
  justAdded = false,
  paidBy,
  paidByName,
  onClose,
  onEdit,
  onDelete,
  onDuplicate,
  onToggleSplit,
  onToggleFamily,
  onNotify,
}) => {
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [copied, setCopied] = useState(false);

  const dragControls = useDragControls();
  const y = useMotionValue(0);
  const backdropOpacity = useTransform(y, [0, 320], [1, 0]);
  const handleScaleX = useTransform(y, [0, 160], [1, 1.3]);

  useEffect(() => {
    if (!open) return;
    y.set(0);
    setConfirmDelete(false);
    setCopied(false);
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    document.body.style.overflow = 'hidden';
    return () => {
      window.removeEventListener('keydown', onKey);
      document.body.style.overflow = '';
    };
  }, [open, onClose, y]);

  const effectiveGlowId: SwipeGlowId = useMemo(() => {
    if (!transaction) return glowTheme;
    if (transaction.type === 'income') return 'emerald';
    return glowTheme;
  }, [transaction, glowTheme]);

  const palette = AURORA_PALETTES[effectiveGlowId] ?? AURORA_PALETTES.aurora;

  const account = useMemo(
    () => accounts.find((a) => a.id === transaction?.accountId) ?? accounts[0],
    [accounts, transaction],
  );
  const accountBalance = account ? accountBalances[account.id] ?? 0 : 0;
  const parts = useMemo(
    () => splitCurrencyParts(transaction?.amount ?? 0, currency),
    [transaction, currency],
  );

  const matchedBrand = transaction ? matchServiceBrand(transaction.title) : null;
  const isIncome = transaction?.type === 'income';
  const catLabel = transaction ? CATEGORIES[transaction.category]?.label ?? 'Other' : '';

  const handleShareReceipt = async () => {
    if (!transaction) return;
    const summary = [
      `Rune Receipt`,
      `${isIncome ? 'Received' : 'Paid'}: ${formatCurrency(transaction.amount, currency)}`,
      `Title: ${transaction.title}`,
      transaction.note && transaction.note !== transaction.title ? `Note: ${transaction.note}` : '',
      `Account: ${account?.name ?? 'Account'}`,
      `Date: ${formatReceiptDateTime(transaction.date, transaction.time)}`,
      transaction.split
        ? `Split 50/50: ${formatCurrency(transaction.amount / 2, currency)} each`
        : '',
    ]
      .filter(Boolean)
      .join('\n');

    try {
      if (navigator.share) {
        await navigator.share({title: transaction.title, text: summary});
        return;
      }
      await navigator.clipboard.writeText(summary);
      setCopied(true);
      onNotify('Receipt copied to clipboard');
      window.setTimeout(() => setCopied(false), 1800);
    } catch {
      try {
        await navigator.clipboard.writeText(summary);
        setCopied(true);
        onNotify('Receipt copied to clipboard');
        window.setTimeout(() => setCopied(false), 1800);
      } catch {
        onNotify('Could not copy receipt');
      }
    }
  };

  return (
    <AnimatePresence>
      {open && transaction && (
        <div
          className="fixed inset-0 z-50 flex items-end sm:items-center justify-center p-0 sm:p-4"
          role="dialog"
          aria-modal="true"
          aria-label={`${transaction.title} receipt`}
        >
          <motion.div
            key="tx-detail-backdrop"
            initial={{opacity: 0}}
            animate={{opacity: 1}}
            exit={{opacity: 0}}
            transition={{duration: 0.24}}
            style={{opacity: backdropOpacity}}
            onClick={onClose}
            className="absolute inset-0 bg-black/45 dark:bg-black/80 backdrop-blur-md"
          />

          <motion.div
            key="tx-detail-panel"
            initial={{y: '100%'}}
            animate={{y: 0}}
            exit={{y: '100%'}}
            transition={{type: 'spring', stiffness: 360, damping: 35, mass: 0.9}}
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
            className="relative z-10 w-full h-[94dvh] sm:max-w-[460px] sm:h-auto sm:max-h-[90dvh] rounded-t-[36px] sm:rounded-[34px] overflow-hidden bg-[#F7F7F5] dark:bg-[#09090C] text-[#111113] dark:text-white border-t sm:border border-black/[0.08] dark:border-white/[0.1] shadow-[0_-24px_70px_rgba(0,0,0,0.22)] dark:shadow-[0_-24px_70px_rgba(0,0,0,0.72)] flex flex-col select-none"
          >
            {/* Draggable top handle & header actions */}
            <div
              onPointerDown={(e) => dragControls.start(e)}
              className="relative z-20 shrink-0 touch-none cursor-grab active:cursor-grabbing px-5 pt-3 pb-2"
            >
              <div className="flex justify-center pb-2.5 sm:hidden">
                <motion.span
                  style={{scaleX: handleScaleX}}
                  className="w-11 h-1.5 rounded-full bg-black/15 dark:bg-white/25"
                  aria-hidden="true"
                />
              </div>

              <div className="flex items-center justify-between">
                <button
                  type="button"
                  onPointerDown={(e) => e.stopPropagation()}
                  onClick={onClose}
                  aria-label="Close"
                  className="w-9 h-9 rounded-full bg-black/[0.06] dark:bg-white/[0.08] hover:bg-black/[0.1] dark:hover:bg-white/[0.15] text-[#111113] dark:text-white/90 inline-flex items-center justify-center active:scale-90 transition-all cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>

                <span className="text-[12px] font-semibold tracking-[0.04em] uppercase text-[#71717A] dark:text-white/55">
                  {isIncome ? 'Received' : 'Paid'}
                </span>

                <button
                  type="button"
                  onPointerDown={(e) => e.stopPropagation()}
                  onClick={handleShareReceipt}
                  aria-label="Share or copy receipt"
                  className="w-9 h-9 rounded-full bg-black/[0.06] dark:bg-white/[0.08] hover:bg-black/[0.1] dark:hover:bg-white/[0.15] text-[#111113] dark:text-white/90 inline-flex items-center justify-center active:scale-90 transition-all cursor-pointer"
                >
                  {copied ? (
                    <Copy className="w-4 h-4 text-emerald-500 dark:text-emerald-300" />
                  ) : (
                    <Share2 className="w-4 h-4" />
                  )}
                </button>
              </div>
            </div>

            {/* Scrollable Body */}
            <div className="relative z-20 flex-1 min-h-0 overflow-y-auto overscroll-contain no-scrollbar px-5 pt-3 pb-5 flex flex-col items-center">
              {/* Clean badge / checkmark (no aura glow) */}
              <div className="relative flex items-center justify-center mb-3 mt-2">
                {justAdded ? (
                  <svg
                    viewBox="0 0 40 40"
                    className="w-12 h-12"
                    fill="none"
                    style={{color: palette.check}}
                    aria-hidden="true"
                  >
                    <path
                      d="M9 21.5L16.8 29L31 12"
                      stroke="currentColor"
                      strokeWidth="4.2"
                      strokeLinecap="round"
                      strokeLinejoin="round"
                    />
                  </svg>
                ) : matchedBrand ? (
                  <div className="relative z-10 rounded-2xl overflow-hidden border border-black/[0.08] dark:border-white/15">
                    <ServiceLogo name={transaction.title} size="lg" />
                  </div>
                ) : (
                  <div className="relative z-10 w-14 h-14 rounded-full bg-white dark:bg-white/[0.08] border border-black/[0.08] dark:border-white/[0.15] flex items-center justify-center">
                    <CategoryIcon category={transaction.category} size="md" />
                  </div>
                )}
              </div>

              {/* Bold amount with muted decimals */}
              <div className="font-display font-bold tracking-[-0.04em] leading-none tabular-nums flex items-baseline justify-center">
                <span className="text-[48px] text-[#111113] dark:text-white">
                  {isIncome ? '+' : ''}
                  {parts.symbol}
                  {parts.whole}
                </span>
                {parts.decimals && (
                  <span className="text-[31px] text-black/35 dark:text-white/45 font-semibold">
                    {parts.decimals}
                  </span>
                )}
              </div>

              <p className="mt-2.5 text-[15px] font-semibold text-[#111113] dark:text-white/95 text-center max-w-[280px] truncate">
                {transaction.title}
              </p>

              <p className="mt-1 text-[12px] text-[#71717A] dark:text-white/48 tabular-nums text-center">
                {formatReceiptDateTime(transaction.date, transaction.time)}
              </p>

              {/* Theme-synced details card */}
              <div className="mt-6 w-full rounded-[22px] bg-white dark:bg-white/[0.05] border border-black/[0.06] dark:border-white/[0.09] divide-y divide-black/[0.05] dark:divide-white/[0.07] px-4">
                <div className="flex items-center justify-between gap-3 py-3 text-[13px]">
                  <span className="text-[#71717A] dark:text-white/45">{isIncome ? 'To' : 'From'}</span>
                  <span className="font-semibold text-[#111113] dark:text-white truncate">
                    {account?.name ?? 'Account'}
                    {account?.last4 && account.last4 !== '0000' ? ` ·· ${account.last4}` : ''}
                  </span>
                </div>

                <div className="flex items-center justify-between gap-3 py-3 text-[13px]">
                  <span className="text-[#71717A] dark:text-white/45">Balance now</span>
                  <span className="font-semibold text-[#111113] dark:text-white tabular-nums">
                    {formatCurrency(accountBalance, currency)}
                  </span>
                </div>

                <div className="flex items-center justify-between gap-3 py-3 text-[13px]">
                  <span className="text-[#71717A] dark:text-white/45">Tag</span>
                  <span className="font-semibold text-[#111113] dark:text-white">{catLabel}</span>
                </div>

                {(paidBy || paidByName) && (
                  <div className="flex items-center justify-between gap-3 py-3 text-[13px]">
                    <span className="text-[#71717A] dark:text-white/45">
                      {isIncome ? 'Received by' : 'Spent by'}
                    </span>
                    <span className="inline-flex items-center gap-2 font-semibold text-[#111113] dark:text-white">
                      {paidBy && (
                        <span
                          className="w-5 h-5 rounded-full text-[9px] font-bold text-[#0A0A0C] inline-flex items-center justify-center shrink-0"
                          style={{backgroundColor: paidBy.color}}
                          aria-hidden="true"
                        >
                          {paidBy.initials}
                        </span>
                      )}
                      <span>{paidBy?.name ?? paidByName}</span>
                    </span>
                  </div>
                )}

                {transaction.note && transaction.note.trim().toLowerCase() !== transaction.title.trim().toLowerCase() && (
                  <div className="flex items-center justify-between gap-3 py-3 text-[13px]">
                    <span className="text-[#71717A] dark:text-white/45 shrink-0">Note</span>
                    <span className="font-semibold text-[#111113] dark:text-white/90 truncate text-right">
                      {transaction.note}
                    </span>
                  </div>
                )}

                {transaction.split && (
                  <div className="flex items-center justify-between gap-3 py-3 text-[13px]">
                    <span className="text-[#B45309] dark:text-[#FFB800] font-medium">Split 50/50</span>
                    <span className="font-semibold text-[#B45309] dark:text-[#FFB800] tabular-nums">
                      {formatCurrency(transaction.amount / 2, currency)} each
                    </span>
                  </div>
                )}
              </div>

              {/* Action strip: Edit, Split, Repeat */}
              <div className="mt-5 w-full grid grid-cols-3 gap-2">
                <motion.button
                  type="button"
                  whileTap={{scale: 0.9}}
                  onClick={() => {
                    onClose();
                    onEdit(transaction);
                  }}
                  className="py-2.5 rounded-2xl bg-white dark:bg-white/[0.06] hover:bg-black/[0.03] dark:hover:bg-white/[0.11] border border-black/[0.06] dark:border-white/[0.08] flex flex-col items-center gap-1 cursor-pointer transition-colors"
                >
                  <Pencil className="w-4 h-4 text-[#111113] dark:text-white/85" />
                  <span className="text-[11px] font-medium text-[#52525B] dark:text-white/75">Edit</span>
                </motion.button>

                <motion.button
                  type="button"
                  whileTap={{scale: 0.9}}
                  onClick={() => onToggleSplit(transaction)}
                  className={`py-2.5 rounded-2xl border flex flex-col items-center gap-1 cursor-pointer transition-colors ${
                    transaction.split
                      ? 'bg-[#FFF6D6] dark:bg-[#FFB800]/20 border-[#FFB800]/50 text-[#B45309] dark:text-[#FFB800]'
                      : 'bg-white dark:bg-white/[0.06] hover:bg-black/[0.03] dark:hover:bg-white/[0.11] border-black/[0.06] dark:border-white/[0.08] text-[#111113] dark:text-white/85'
                  }`}
                >
                  <Split className="w-4 h-4" />
                  <span className="text-[11px] font-medium">Split</span>
                </motion.button>

                <motion.button
                  type="button"
                  whileTap={{scale: 0.9}}
                  onClick={() => onDuplicate(transaction)}
                  className="py-2.5 rounded-2xl bg-white dark:bg-white/[0.06] hover:bg-black/[0.03] dark:hover:bg-white/[0.11] border border-black/[0.06] dark:border-white/[0.08] flex flex-col items-center gap-1 cursor-pointer transition-colors"
                >
                  <CopyPlus className="w-4 h-4 text-[#111113] dark:text-white/85" />
                  <span className="text-[11px] font-medium text-[#52525B] dark:text-white/75">Repeat</span>
                </motion.button>
              </div>

              {/* Safe 2-tap Delete link */}
              <div className="mt-4">
                {confirmDelete ? (
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => setConfirmDelete(false)}
                      className="h-8 px-3.5 rounded-full bg-black/[0.06] dark:bg-white/[0.1] text-xs font-semibold text-[#111113] dark:text-white/85 cursor-pointer"
                    >
                      Cancel
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        onDelete(transaction.id);
                        onClose();
                      }}
                      className="h-8 px-4 rounded-full bg-rose-500 text-white text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
                    >
                      <Check className="w-3.5 h-3.5" />
                      Confirm delete
                    </button>
                  </div>
                ) : (
                  <button
                    type="button"
                    onClick={() => setConfirmDelete(true)}
                    className="h-8 px-3 rounded-full text-xs font-medium text-rose-500 dark:text-rose-400/85 hover:bg-rose-500/10 inline-flex items-center gap-1.5 cursor-pointer transition-colors"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                    Delete entry
                  </button>
                )}
              </div>
            </div>

            {/* Bottom theme-synced Done pill */}
            <div className="relative z-20 px-5 pb-7 pt-2 flex justify-center shrink-0">
              <motion.button
                type="button"
                whileTap={{scale: 0.95}}
                onClick={onClose}
                className="w-full max-w-[220px] h-12 rounded-full bg-[#111113] text-white dark:bg-white dark:text-[#0A0A0C] text-[14px] font-bold tracking-[-0.01em] shadow-[0_10px_28px_rgba(0,0,0,0.16)] dark:shadow-[0_10px_30px_rgba(255,255,255,0.2)] cursor-pointer"
              >
                Done
              </motion.button>
            </div>
          </motion.div>
        </div>
      )}
    </AnimatePresence>
  );
};
