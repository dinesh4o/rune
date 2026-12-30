import React, {useState} from 'react';
import {ArrowLeft, ArrowRight, Pencil, Plus, Snowflake} from 'lucide-react';
import type {Account, AppSettings, Transaction} from '../types';
import {formatCurrency, getCurrentMonthKey} from '../utils/finance';
import {CardVisual} from '../components/CardVisual';
import {TransactionRow} from '../components/TransactionRow';

interface CardsViewProps {
  accounts: Account[];
  accountBalances: Record<string, number>;
  transactions: Transaction[];
  settings: AppSettings;
  onToggleFreeze: (accountId: string) => void;
  onOpenAddAccount: () => void;
  onEditAccount?: (account: Account) => void;
  onOpenAddTransaction: (type: 'expense' | 'income', accountId?: string) => void;
  onEditTransaction: (tx: Transaction) => void;
}

export const CardsView: React.FC<CardsViewProps> = ({
  accounts,
  accountBalances,
  transactions,
  settings,
  onToggleFreeze,
  onOpenAddAccount,
  onEditAccount,
  onOpenAddTransaction,
  onEditTransaction,
}) => {
  const [activeIndex, setActiveIndex] = useState(0);
  const safeIndex = activeIndex < accounts.length ? activeIndex : 0;
  const current = accounts[safeIndex];
  const monthKey = getCurrentMonthKey();

  const cardTx = current
    ? transactions
        .filter((tx) => tx.accountId === current.id)
        .sort((a, b) => {
          if (a.date !== b.date) return b.date.localeCompare(a.date);
          return (b.time ?? '').localeCompare(a.time ?? '');
        })
    : [];

  const cardMonthlySpend = current
    ? cardTx
        .filter((tx) => tx.type === 'expense' && tx.date.startsWith(monthKey))
        .reduce((sum, tx) => sum + tx.amount, 0)
    : 0;

  const prevCard = () => setActiveIndex((i) => (i - 1 + accounts.length) % accounts.length);
  const nextCard = () => setActiveIndex((i) => (i + 1) % accounts.length);

  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="font-display text-3xl font-bold tracking-[-0.03em] text-[#18181B] dark:text-[#FAFAFA]">
            My cards
          </h1>
          <p className="text-sm text-[#6E6E77] dark:text-[#9E9EA7] mt-0.5 tabular-nums">
            {accounts.length} {accounts.length === 1 ? 'account' : 'accounts'} tracked locally
          </p>
        </div>

        <button
          type="button"
          onClick={onOpenAddAccount}
          className="h-10 px-4 rounded-full bg-[#FFB800] hover:bg-[#FFC426] text-[#0A0A0C] text-xs font-semibold inline-flex items-center gap-1.5 transition-colors cursor-pointer"
        >
          <Plus className="w-4 h-4" strokeWidth={2.5} />
          Add account
        </button>
      </div>

      {!current ? (
        <section className="rounded-[30px] bg-white dark:bg-[#111116] border border-black/[0.06] dark:border-[#232329] px-6 py-16 flex flex-col items-center text-center">
          <div className="w-16 h-16 rounded-[22px] bg-[#FFF6D6] dark:bg-[#2A220A] text-[#B45309] dark:text-[#FFB800] inline-flex items-center justify-center mb-4">
            <Plus className="w-7 h-7" strokeWidth={2.4} />
          </div>
          <h2 className="font-display text-2xl font-bold tracking-[-0.025em]">
            No cards added yet
          </h2>
          <p className="text-sm text-[#71717A] dark:text-[#9E9EA7] mt-1.5 max-w-[36ch]">
            Add your debit card, credit card, savings vault, or cash wallet in 4 quick steps.
          </p>
          <button
            type="button"
            onClick={onOpenAddAccount}
            className="mt-6 h-11 px-6 rounded-full bg-[#FFB800] hover:bg-[#FFC426] text-[#0A0A0C] text-sm font-bold inline-flex items-center gap-1.5 cursor-pointer"
          >
            <Plus className="w-4 h-4" strokeWidth={2.5} />
            Add your first card
          </button>
        </section>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
          {/* Vellio-inspired Card Stage */}
          <section className="lg:col-span-5 rounded-[30px] bg-white dark:bg-[#111116] border border-[#E6E6E0]/70 dark:border-[#232329] p-6">
            <CardVisual
              account={current}
              balance={accountBalances[current.id] ?? 0}
              currency={settings.currency}
              hideBalances={false}
            />

            <div className="flex items-center justify-between mt-5">
              <button
                type="button"
                onClick={prevCard}
                className="w-10 h-10 rounded-full bg-[#F3F3EF] dark:bg-[#1E1E24] hover:bg-[#E7E7E1] dark:hover:bg-[#2A2A32] text-[#18181B] dark:text-[#FAFAFA] inline-flex items-center justify-center transition-colors cursor-pointer"
                aria-label="Previous card"
              >
                <ArrowLeft className="w-4 h-4" />
              </button>

              <div className="flex items-center gap-1.5">
                {accounts.map((acc, idx) => (
                  <button
                    key={acc.id}
                    type="button"
                    onClick={() => setActiveIndex(idx)}
                    aria-label={`Select ${acc.name}`}
                    className={`h-2 rounded-full transition-all cursor-pointer ${
                      idx === safeIndex
                        ? 'w-6 bg-[#18181B] dark:bg-[#FAFAFA]'
                        : 'w-2 bg-[#D4D4CD] dark:bg-[#3A3A44]'
                    }`}
                  />
                ))}
              </div>

              <button
                type="button"
                onClick={nextCard}
                className="w-10 h-10 rounded-full bg-[#F3F3EF] dark:bg-[#1E1E24] hover:bg-[#E7E7E1] dark:hover:bg-[#2A2A32] text-[#18181B] dark:text-[#FAFAFA] inline-flex items-center justify-center transition-colors cursor-pointer"
                aria-label="Next card"
              >
                <ArrowRight className="w-4 h-4" />
              </button>
            </div>

            <div className="text-center mt-5">
              <h2 className="font-display text-2xl font-bold text-[#18181B] dark:text-[#FAFAFA]">
                {current.name}
              </h2>
              <p className="text-xs text-[#6E6E77] dark:text-[#9E9EA7] mt-1 tabular-nums">
                {current.network} {current.kind !== 'Cash' ? `•• ${current.last4}` : ''} · {current.kind}
                {current.frozen ? ' · Frozen' : ''}
              </p>
            </div>

            <div className="mt-5 grid grid-cols-3 gap-2.5">
              <button
                type="button"
                onClick={() => onOpenAddTransaction('expense', current.id)}
                className="h-11 rounded-full bg-[#18181B] dark:bg-[#FAFAFA] text-white dark:text-[#18181B] text-xs font-semibold hover:opacity-90 active:scale-[0.98] transition-all cursor-pointer"
              >
                Log expense
              </button>
              <button
                type="button"
                onClick={() => onToggleFreeze(current.id)}
                className={`h-11 rounded-full text-xs font-semibold inline-flex items-center justify-center gap-1.5 transition-all cursor-pointer ${
                  current.frozen
                    ? 'bg-[#FFB800] text-[#0A0A0C] hover:bg-[#FFB800]'
                    : 'bg-[#F3F3EF] dark:bg-[#1E1E24] text-[#18181B] dark:text-[#FAFAFA] hover:bg-[#E7E7E1] dark:hover:bg-[#2A2A32]'
                }`}
              >
                <Snowflake className="w-3.5 h-3.5" />
                {current.frozen ? 'Unfreeze' : 'Freeze'}
              </button>
              {onEditAccount && (
                <button
                  type="button"
                  onClick={() => onEditAccount(current)}
                  className="h-11 rounded-full bg-[#F3F3EF] dark:bg-[#1E1E24] text-[#18181B] dark:text-[#FAFAFA] hover:bg-[#E7E7E1] dark:hover:bg-[#2A2A32] text-xs font-semibold inline-flex items-center justify-center gap-1.5 transition-all cursor-pointer"
                >
                  <Pencil className="w-3.5 h-3.5" />
                  Edit
                </button>
              )}
            </div>
          </section>

          {/* Right column: monthly spend + transactions on this account */}
          <div className="lg:col-span-7 flex flex-col gap-5">
            <div className="grid grid-cols-2 gap-3">
              <div className="rounded-[24px] bg-white dark:bg-[#111116] border border-[#E6E6E0]/70 dark:border-[#232329] p-5">
                <p className="text-xs text-[#6E6E77] dark:text-[#9E9EA7]">Spent this month</p>
                <p className="font-display text-2xl font-bold tabular-nums text-[#18181B] dark:text-[#FAFAFA] mt-1">
                  {formatCurrency(cardMonthlySpend, settings.currency, {hide: false})}
                </p>
              </div>
              <div className="rounded-[24px] bg-white dark:bg-[#111116] border border-[#E6E6E0]/70 dark:border-[#232329] p-5">
                <p className="text-xs text-[#6E6E77] dark:text-[#9E9EA7]">
                  {current.monthlyLimit ? 'Monthly limit' : 'Opening balance'}
                </p>
                <p className="font-display text-2xl font-bold tabular-nums text-[#18181B] dark:text-[#FAFAFA] mt-1">
                  {formatCurrency(
                    current.monthlyLimit ?? current.openingBalance,
                    settings.currency,
                    {hide: false},
                  )}
                </p>
              </div>
            </div>

            <section className="rounded-[28px] bg-white dark:bg-[#111116] border border-[#E6E6E0]/70 dark:border-[#232329] p-6">
              <h2 className="font-display text-lg font-bold tracking-tight text-[#18181B] dark:text-[#FAFAFA] mb-3">
                Recent on {current.name}
              </h2>
              {cardTx.length === 0 ? (
                <p className="text-sm text-[#6E6E77] dark:text-[#9E9EA7] py-6 text-center">
                  No activity logged on this account yet.
                </p>
              ) : (
                <div className="divide-y divide-[#F0F0EC] dark:divide-[#232329]">
                  {cardTx.slice(0, 8).map((tx) => (
                    <TransactionRow
                      key={tx.id}
                      transaction={tx}
                      currency={settings.currency}
                      hideBalances={false}
                      onSelect={onEditTransaction}
                    />
                  ))}
                </div>
              )}
            </section>
          </div>
        </div>
      )}

      {/* Compact all accounts grid on desktop/mobile */}
      {accounts.length > 0 && (
        <section>
          <h2 className="text-xs font-semibold tracking-wide text-[#6E6E77] dark:text-[#9E9EA7] mb-3 px-1">
            All accounts
          </h2>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
            {accounts.map((acc, idx) => (
              <button
                key={acc.id}
                type="button"
                onClick={() => setActiveIndex(idx)}
                className={`rounded-[20px] p-1 text-left transition-all cursor-pointer ${
                  idx === safeIndex
                    ? 'ring-2 ring-[#FFB800] ring-offset-2 ring-offset-[#F7F7F5] dark:ring-offset-[#0A0A0C]'
                    : 'opacity-85 hover:opacity-100'
                }`}
              >
                <CardVisual
                  account={acc}
                  balance={accountBalances[acc.id] ?? 0}
                  currency={settings.currency}
                  hideBalances={false}
                  compact
                />
              </button>
            ))}
          </div>
        </section>
      )}
    </div>
  );
};
