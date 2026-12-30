import React from 'react';
import {motion} from 'framer-motion';
import type {CurrencyCode, Transaction} from '../types';
import {formatCurrency} from '../utils/finance';
import {CategoryIcon} from './CategoryIcon';
import {ServiceLogo, matchServiceBrand} from './ServiceLogo';

interface TransactionRowProps {
  transaction: Transaction;
  currency: CurrencyCode;
  hideBalances: boolean;
  onSelect: (transaction: Transaction) => void;
  /** Kept optional for caller compatibility */
  accountName?: string;
  /** Optional family member attribution when shared with family */
  member?: {firstName: string; color: string} | null;
  /** Explicitly show attribution even for owner's own shared entries */
  showMemberBadge?: boolean;
}

/**
 * Format timestamp exactly like FamPay History: "4:27PM, 20 Apr"
 */
function formatFamPayTimestamp(dateISO: string, timeHHmm?: string): string {
  const [y, m, d] = dateISO.split('-').map(Number);
  const dt = new Date(y || 2026, (m || 1) - 1, d || 1);
  const datePart = dt.toLocaleDateString('en-GB', {day: 'numeric', month: 'short'});

  if (!timeHHmm) return datePart;
  const [hhRaw, mmRaw] = timeHHmm.split(':').map(Number);
  if (!Number.isFinite(hhRaw) || !Number.isFinite(mmRaw)) return datePart;
  const suffix = hhRaw >= 12 ? 'PM' : 'AM';
  const hour12 = hhRaw % 12 === 0 ? 12 : hhRaw % 12;
  const mins = String(mmRaw).padStart(2, '0');
  return `${hour12}:${mins}${suffix}, ${datePart}`;
}

export const TransactionRow: React.FC<TransactionRowProps> = ({
  transaction,
  currency,
  hideBalances,
  onSelect,
  member,
  showMemberBadge = false,
}) => {
  const isIncome = transaction.type === 'income';
  const signedAmount = isIncome ? transaction.amount : -transaction.amount;
  const matchedBrand = matchServiceBrand(transaction.title);
  const timestamp = formatFamPayTimestamp(transaction.date, transaction.time);

  const trimmedNote = transaction.note?.trim();
  const hasDistinctNote =
    Boolean(trimmedNote) &&
    trimmedNote!.toLowerCase() !== transaction.title.trim().toLowerCase();

  const shouldShowMember = Boolean(
    member && (showMemberBadge || transaction.sharedWithFamily || transaction.workspace === 'family'),
  );

  return (
    <motion.button
      type="button"
      whileTap={{scale: 0.985}}
      transition={{type: 'spring', stiffness: 480, damping: 32}}
      onClick={() => onSelect(transaction)}
      className="w-full min-w-0 py-3.5 px-1 flex items-center gap-3.5 text-left rounded-2xl hover:bg-black/[0.03] dark:hover:bg-white/[0.04] transition-colors cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#FFB800]"
      aria-label={`Edit ${transaction.title}, ${formatCurrency(signedAmount, currency, {signed: true})}`}
    >
      {/* 46px Circular avatar container matching FamPay History */}
      <div className="relative w-[46px] h-[46px] rounded-full shrink-0 bg-[#EFEFEB] dark:bg-[#17171B] border border-black/[0.05] dark:border-white/[0.07] flex items-center justify-center overflow-hidden">
        {matchedBrand ? (
          <ServiceLogo name={transaction.title} size="md" />
        ) : (
          <CategoryIcon category={transaction.category} size="md" />
        )}
      </div>

      {/* Title + exact "4:27PM, 20 Apr" timestamp + subtle family member attribution */}
      <div className="min-w-0 flex-1">
        <p className="text-[15px] font-medium text-[#111113] dark:text-[#FAFAFA] truncate leading-snug tracking-[-0.01em]">
          {transaction.title}
        </p>
        <p className="text-[13px] text-[#71717A] dark:text-[#7A7A83] truncate mt-0.5 tabular-nums flex items-center gap-1.5">
          {shouldShowMember && member && (
            <span className="inline-flex items-center gap-1 shrink-0 font-medium text-[#52525B] dark:text-[#A1A1AA]">
              <span
                className="w-1.5 h-1.5 rounded-full shrink-0"
                style={{backgroundColor: member.color}}
                aria-hidden="true"
              />
              {member.firstName}
            </span>
          )}
          {shouldShowMember && member && <span aria-hidden="true">·</span>}
          <span className="truncate">
            {timestamp}
            {hasDistinctNote ? ` · ${trimmedNote}` : ''}
          </span>
        </p>
      </div>

      {/* Crisp right-aligned signed amount: green for income, white for expense */}
      <p
        className={`shrink-0 text-[15px] font-semibold tabular-nums whitespace-nowrap tracking-[-0.015em] ${
          isIncome ? 'text-[#16A34A] dark:text-[#22C55E]' : 'text-[#111113] dark:text-[#FFFFFF]'
        }`}
      >
        {isIncome ? '+' : '−'}
        {formatCurrency(Math.abs(transaction.amount), currency, {hide: hideBalances})}
      </p>
    </motion.button>
  );
};
