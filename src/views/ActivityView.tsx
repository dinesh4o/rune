import React, {useMemo, useState} from 'react';
import {AnimatePresence, motion} from 'framer-motion';
import {
  ArrowLeft,
  Download,
  MoreVertical,
  Plus,
  Search,
  SlidersHorizontal,
  X,
} from 'lucide-react';
import {CATEGORIES, EXPENSE_CATEGORIES, INCOME_CATEGORIES} from '../data/categories';
import type {Account, AppSettings, CategoryId, FamilyMember, Transaction} from '../types';
import {filterTransactions, formatCurrency, transactionsToCsv} from '../utils/finance';
import {getMemberColor, resolveTransactionMember} from '../utils/familyHelpers';
import {downloadTextFile} from '../utils/storage';
import {ModalSheet} from '../components/ModalSheet';
import {RuneCompanion} from '../components/RuneMark';
import {TransactionRow} from '../components/TransactionRow';

interface ActivityViewProps {
  transactions: Transaction[];
  accounts: Account[];
  settings: AppSettings;
  familyMembers?: FamilyMember[];
  hasFamilyPlan?: boolean;
  onEditTransaction: (tx: Transaction) => void;
  onOpenAddTransaction: (type: 'expense' | 'income') => void;
  onBack?: () => void;
}

type TypeFilter = 'all' | 'expense' | 'income' | 'sub';

interface MonthGroup {
  key: string; // YYYY-MM
  monthName: string; // April
  year: string; // 2026
  totalSpent: number;
  items: Transaction[];
}

function groupTransactionsByMonth(transactions: Transaction[]): MonthGroup[] {
  const map = new Map<string, Transaction[]>();
  for (const tx of transactions) {
    const key = tx.date.slice(0, 7);
    const arr = map.get(key) ?? [];
    arr.push(tx);
    map.set(key, arr);
  }

  return Array.from(map.entries())
    .sort(([a], [b]) => b.localeCompare(a))
    .map(([key, items]) => {
      const [y, m] = key.split('-').map(Number);
      const dt = new Date(y || 2026, (m || 1) - 1, 1);
      const sorted = items.slice().sort((a, b) => {
        if (a.date !== b.date) return b.date.localeCompare(a.date);
        return (b.time ?? '').localeCompare(a.time ?? '');
      });
      const totalSpent = sorted.reduce(
        (sum, tx) => (tx.type === 'expense' ? sum + tx.amount : sum),
        0,
      );
      return {
        key,
        monthName: dt.toLocaleDateString('en-US', {month: 'long'}),
        year: String(y),
        totalSpent: Math.round(totalSpent * 100) / 100,
        items: sorted,
      };
    });
}

export const ActivityView: React.FC<ActivityViewProps> = ({
  transactions,
  accounts,
  settings,
  familyMembers = [],
  hasFamilyPlan = false,
  onEditTransaction,
  onOpenAddTransaction,
  onBack,
}) => {
  const [query, setQuery] = useState('');
  const [typeFilter, setTypeFilter] = useState<TypeFilter>('all');
  const [categoryFilter, setCategoryFilter] = useState<CategoryId | 'all'>('all');
  const [monthFilter, setMonthFilter] = useState<string>('all');
  const [memberFilter, setMemberFilter] = useState<'all' | 'family' | string>('all');
  const [filtersOpen, setFiltersOpen] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);

  const availableMonths = useMemo(() => {
    const set = new Set(transactions.map((t) => t.date.slice(0, 7)));
    return Array.from(set).sort((a, b) => b.localeCompare(a));
  }, [transactions]);

  const filtered = useMemo(() => {
    const base = filterTransactions(transactions, {
      query,
      type: typeFilter,
      category: categoryFilter,
      monthKey: monthFilter,
    });
    if (!hasFamilyPlan || memberFilter === 'all') return base;
    if (memberFilter === 'family') {
      return base.filter((t) => t.sharedWithFamily === true || t.workspace === 'family');
    }
    return base.filter((t) => t.memberId === memberFilter);
  }, [transactions, query, typeFilter, categoryFilter, monthFilter, hasFamilyPlan, memberFilter]);

  const monthGroups = useMemo(() => groupTransactionsByMonth(filtered), [filtered]);

  const activeFilterCount =
    (query.trim() ? 1 : 0) +
    (typeFilter !== 'all' ? 1 : 0) +
    (categoryFilter !== 'all' ? 1 : 0) +
    (monthFilter !== 'all' ? 1 : 0) +
    (memberFilter !== 'all' ? 1 : 0);

  const handleResetFilters = () => {
    setQuery('');
    setTypeFilter('all');
    setCategoryFilter('all');
    setMonthFilter('all');
    setMemberFilter('all');
  };

  const handleExportCsv = () => {
    const csv = transactionsToCsv(filtered, accounts);
    downloadTextFile(
      `rune-history-${new Date().toISOString().slice(0, 10)}.csv`,
      csv,
      'text/csv;charset=utf-8',
    );
    setMenuOpen(false);
  };

  const formatMonthOption = (monthKey: string) => {
    const [y, m] = monthKey.split('-').map(Number);
    return new Date(y, m - 1, 1).toLocaleDateString('en-US', {month: 'long', year: 'numeric'});
  };

  return (
    <div className="relative flex flex-col min-h-[70dvh] pb-24 max-w-[680px] mx-auto w-full">
      {/* ── EXACT FamPay History Top Bar: Back ← | History | ⋮ Menu ── */}
      <header className="relative flex items-center justify-between py-2 mb-5">
        <button
          type="button"
          onClick={() => onBack?.()}
          aria-label="Back"
          className="w-10 h-10 -ml-2 rounded-full inline-flex items-center justify-center text-[#111113] dark:text-white hover:bg-black/[0.06] dark:hover:bg-white/[0.08] active:scale-90 transition-all cursor-pointer"
        >
          <ArrowLeft className="w-5 h-5" strokeWidth={2.2} />
        </button>

        <h1 className="font-display text-[20px] font-bold tracking-[-0.02em] text-[#111113] dark:text-white">
          History
        </h1>

        <div className="relative">
          <button
            type="button"
            onClick={() => setMenuOpen((v) => !v)}
            aria-label="More options"
            className="w-10 h-10 -mr-2 rounded-full inline-flex items-center justify-center text-[#111113] dark:text-white hover:bg-black/[0.06] dark:hover:bg-white/[0.08] active:scale-90 transition-all cursor-pointer"
          >
            <MoreVertical className="w-5 h-5" strokeWidth={2.2} />
          </button>

          <AnimatePresence>
            {menuOpen && (
              <>
                <div
                  className="fixed inset-0 z-30"
                  onClick={() => setMenuOpen(false)}
                />
                <motion.div
                  initial={{opacity: 0, scale: 0.92, y: -6}}
                  animate={{opacity: 1, scale: 1, y: 0}}
                  exit={{opacity: 0, scale: 0.92, y: -6}}
                  transition={{type: 'spring', stiffness: 450, damping: 30}}
                  className="absolute right-0 top-11 z-40 w-48 rounded-2xl bg-white dark:bg-[#16161C] border border-black/[0.08] dark:border-white/[0.1] shadow-[0_18px_46px_rgba(0,0,0,0.4)] p-1.5"
                >
                  <button
                    type="button"
                    onClick={() => {
                      setMenuOpen(false);
                      onOpenAddTransaction('expense');
                    }}
                    className="w-full px-3 py-2.5 rounded-xl flex items-center gap-2.5 text-[13px] font-semibold text-[#111113] dark:text-white hover:bg-black/[0.05] dark:hover:bg-white/[0.08] cursor-pointer"
                  >
                    <Plus className="w-4 h-4 text-[#FFB800]" />
                    Log entry
                  </button>
                  <button
                    type="button"
                    onClick={handleExportCsv}
                    className="w-full px-3 py-2.5 rounded-xl flex items-center gap-2.5 text-[13px] font-semibold text-[#111113] dark:text-white hover:bg-black/[0.05] dark:hover:bg-white/[0.08] cursor-pointer"
                  >
                    <Download className="w-4 h-4 opacity-75" />
                    Export CSV
                  </button>
                </motion.div>
              </>
            )}
          </AnimatePresence>
        </div>
      </header>

      {/* Clean Family Member / Scope Filter Strip (only shown on active Family plan!) */}
      {hasFamilyPlan && familyMembers.length > 0 && (
        <div className="mb-4 -mx-1 px-1 flex items-center gap-1.5 overflow-x-auto no-scrollbar">
          {[
            {id: 'all', label: 'All', color: undefined as string | undefined},
            {id: 'family', label: 'Family', color: undefined as string | undefined},
            ...familyMembers.map((m, idx) => ({
              id: m.id,
              label: m.name.split(/\s+/)[0] || m.name,
              color: getMemberColor(idx),
            })),
          ].map((chip) => {
            const active = memberFilter === chip.id;
            return (
              <motion.button
                key={chip.id}
                type="button"
                whileTap={{scale: 0.94}}
                onClick={() => setMemberFilter(chip.id)}
                className={`relative z-0 h-8 px-3.5 rounded-full text-[12px] font-semibold whitespace-nowrap shrink-0 inline-flex items-center gap-1.5 transition-colors cursor-pointer ${
                  active
                    ? 'text-[#0A0A0C]'
                    : 'bg-black/[0.045] dark:bg-white/[0.065] text-[#52525B] dark:text-[#A1A1AA] hover:text-[#111113] dark:hover:text-white'
                }`}
              >
                {active && (
                  <motion.span
                    layoutId="history-member-pill"
                    transition={{type: 'spring', stiffness: 460, damping: 32}}
                    className="absolute inset-0 rounded-full bg-[#FFB800]"
                  />
                )}
                {chip.color && (
                  <span
                    className={`relative z-10 w-1.5 h-1.5 rounded-full shrink-0 ${active ? 'ring-1 ring-black/25' : ''}`}
                    style={{backgroundColor: active ? '#0A0A0C' : chip.color}}
                    aria-hidden="true"
                  />
                )}
                <span className="relative z-10">{chip.label}</span>
              </motion.button>
            );
          })}
        </div>
      )}

      {/* Active filter hint strip (only appears if user actually applied filters) */}
      {activeFilterCount > 0 && (
        <div className="mb-4 flex items-center justify-between gap-2 px-1">
          <span className="text-xs font-medium text-[#71717A] dark:text-[#9E9EA7] tabular-nums">
            {filtered.length} {filtered.length === 1 ? 'result' : 'results'} · {activeFilterCount}{' '}
            {activeFilterCount === 1 ? 'filter' : 'filters'} active
          </span>
          <button
            type="button"
            onClick={handleResetFilters}
            className="text-xs font-semibold text-[#FFB800] hover:underline cursor-pointer"
          >
            Clear
          </button>
        </div>
      )}

      {/* ── FLAT MONTHLY SECTIONS (EXACTLY like "April 2026 | ₹1,340" + hairline divider!) ── */}
      {monthGroups.length === 0 ? (
        <div className="py-16 flex flex-col items-center text-center">
          <RuneCompanion pose="calm" className="w-20 h-20 mb-3 text-[#18181B] dark:text-[#F4F4F5]" />
          <p className="font-display text-lg font-bold text-[#111113] dark:text-white">
            No transactions yet
          </p>
          <p className="text-sm text-[#71717A] dark:text-[#8E8E98] mt-1 mb-5">
            {activeFilterCount > 0
              ? 'Try clearing your active filters.'
              : 'Tap + to log your first payment or income.'}
          </p>
          {activeFilterCount > 0 ? (
            <button
              type="button"
              onClick={handleResetFilters}
              className="h-10 px-5 rounded-full bg-white text-[#0A0A0C] text-xs font-bold cursor-pointer"
            >
              Clear filters
            </button>
          ) : (
            <button
              type="button"
              onClick={() => onOpenAddTransaction('expense')}
              className="h-10 px-5 rounded-full bg-[#FFB800] text-[#0A0A0C] text-xs font-bold cursor-pointer"
            >
              Log entry
            </button>
          )}
        </div>
      ) : (
        <div className="flex flex-col gap-7">
          {monthGroups.map((group) => (
            <section key={group.key} className="flex flex-col">
              {/* Month Year left | Total right + crisp hairline divider */}
              <div className="flex items-baseline justify-between gap-3 pb-3 border-b border-black/[0.08] dark:border-white/[0.12]">
                <h2 className="font-display text-[22px] tracking-[-0.025em] leading-none">
                  <span className="font-bold text-[#111113] dark:text-white">
                    {group.monthName}
                  </span>{' '}
                  <span className="font-medium text-[17px] text-[#71717A] dark:text-[#7A7A83]">
                    {group.year}
                  </span>
                </h2>
                <span className="font-display text-[20px] font-bold tabular-nums text-[#111113] dark:text-white leading-none">
                  {formatCurrency(group.totalSpent, settings.currency)}
                </span>
              </div>

              {/* Clean flat list of transactions (no box wrapper!) */}
              <div className="flex flex-col pt-1.5">
                {group.items.map((tx) => {
                  const member = hasFamilyPlan
                    ? resolveTransactionMember(tx, familyMembers)
                    : null;
                  return (
                    <TransactionRow
                      key={tx.id}
                      transaction={tx}
                      currency={settings.currency}
                      hideBalances={false}
                      onSelect={onEditTransaction}
                      member={member}
                    />
                  );
                })}
              </div>
            </section>
          ))}
        </div>
      )}

      {/* ── FLOATING WHITE "Filters" PILL BUTTON (EXACT FamPay match!) ── */}
      <div className="fixed bottom-[78px] lg:bottom-7 left-1/2 -translate-x-1/2 z-30 pointer-events-none">
        <motion.button
          type="button"
          whileTap={{scale: 0.93}}
          onClick={() => setFiltersOpen(true)}
          className="pointer-events-auto h-11 px-5 rounded-full bg-white text-[#0A0A0C] shadow-[0_14px_38px_rgba(0,0,0,0.55)] border border-black/[0.06] inline-flex items-center gap-2 text-[14px] font-semibold tracking-[-0.01em] cursor-pointer"
        >
          <SlidersHorizontal className="w-4 h-4" strokeWidth={2.2} />
          <span>Filters</span>
          {activeFilterCount > 0 && (
            <span className="ml-0.5 min-w-[18px] h-[18px] px-1 rounded-full bg-[#FFB800] text-[#0A0A0C] text-[10px] font-bold inline-flex items-center justify-center tabular-nums">
              {activeFilterCount}
            </span>
          )}
        </motion.button>
      </div>

      {/* Draggable Filters Bottom Sheet */}
      <ModalSheet
        open={filtersOpen}
        onClose={() => setFiltersOpen(false)}
        title="Filters"
      >
        <div className="flex flex-col gap-5">
          {/* Search */}
          <div className="relative">
            <Search className="w-4 h-4 text-[#71717A] absolute left-4 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search merchants or notes..."
              className="w-full h-11 pl-11 pr-10 rounded-full bg-[#F4F4F1] dark:bg-[#181820] border border-transparent focus:border-[#FFB800] text-sm text-[#111113] dark:text-white placeholder:text-[#71717A] focus:outline-none"
            />
            {query && (
              <button
                type="button"
                onClick={() => setQuery('')}
                className="w-7 h-7 rounded-full absolute right-2 top-1/2 -translate-y-1/2 inline-flex items-center justify-center text-[#71717A] cursor-pointer"
                aria-label="Clear search"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            )}
          </div>

          {/* Type pills */}
          <div>
            <p className="text-xs font-semibold text-[#71717A] mb-2">Type</p>
            <div className="flex items-center gap-2 flex-wrap">
              {(
                [
                  {id: 'all', label: 'All'},
                  {id: 'expense', label: 'Expenses'},
                  {id: 'income', label: 'Income'},
                  {id: 'sub', label: 'Recurring'},
                ] as Array<{id: TypeFilter; label: string}>
              ).map((tab) => {
                const active = typeFilter === tab.id;
                return (
                  <button
                    key={tab.id}
                    type="button"
                    onClick={() => setTypeFilter(tab.id)}
                    className={`h-9 px-4 rounded-full text-xs font-semibold transition-all cursor-pointer ${
                      active
                        ? 'bg-[#FFB800] text-[#0A0A0C]'
                        : 'bg-[#F4F4F1] dark:bg-[#181820] text-[#52525B] dark:text-[#D4D4D8]'
                    }`}
                  >
                    {tab.label}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Month */}
          <div>
            <p className="text-xs font-semibold text-[#71717A] mb-2">Month</p>
            <div className="flex items-center gap-2 overflow-x-auto no-scrollbar pb-0.5">
              <button
                type="button"
                onClick={() => setMonthFilter('all')}
                className={`h-9 px-4 rounded-full text-xs font-semibold whitespace-nowrap shrink-0 cursor-pointer ${
                  monthFilter === 'all'
                    ? 'bg-white text-[#0A0A0C]'
                    : 'bg-[#F4F4F1] dark:bg-[#181820] text-[#52525B] dark:text-[#D4D4D8]'
                }`}
              >
                All months
              </button>
              {availableMonths.map((m) => (
                <button
                  key={m}
                  type="button"
                  onClick={() => setMonthFilter(m)}
                  className={`h-9 px-4 rounded-full text-xs font-semibold whitespace-nowrap shrink-0 cursor-pointer ${
                    monthFilter === m
                      ? 'bg-white text-[#0A0A0C]'
                      : 'bg-[#F4F4F1] dark:bg-[#181820] text-[#52525B] dark:text-[#D4D4D8]'
                  }`}
                >
                  {formatMonthOption(m)}
                </button>
              ))}
            </div>
          </div>

          {/* Category */}
          <div>
            <p className="text-xs font-semibold text-[#71717A] mb-2">Category</p>
            <div className="flex items-center gap-1.5 flex-wrap">
              <button
                type="button"
                onClick={() => setCategoryFilter('all')}
                className={`h-8 px-3.5 rounded-full text-xs font-semibold cursor-pointer ${
                  categoryFilter === 'all'
                    ? 'bg-white text-[#0A0A0C]'
                    : 'bg-[#F4F4F1] dark:bg-[#181820] text-[#52525B] dark:text-[#D4D4D8]'
                }`}
              >
                All
              </button>
              {[...EXPENSE_CATEGORIES, ...INCOME_CATEGORIES].map((cat) => (
                <button
                  key={cat}
                  type="button"
                  onClick={() => setCategoryFilter(cat)}
                  className={`h-8 px-3.5 rounded-full text-xs font-semibold cursor-pointer ${
                    categoryFilter === cat
                      ? 'bg-white text-[#0A0A0C]'
                      : 'bg-[#F4F4F1] dark:bg-[#181820] text-[#52525B] dark:text-[#D4D4D8]'
                  }`}
                >
                  {CATEGORIES[cat].label}
                </button>
              ))}
            </div>
          </div>

          {/* Actions */}
          <div className="flex items-center gap-2.5 pt-2">
            <button
              type="button"
              onClick={handleResetFilters}
              className="h-11 px-5 rounded-full bg-black/[0.06] dark:bg-white/[0.08] text-xs font-semibold cursor-pointer"
            >
              Reset
            </button>
            <button
              type="button"
              onClick={() => setFiltersOpen(false)}
              className="flex-1 h-11 rounded-full bg-[#FFB800] text-[#0A0A0C] text-sm font-bold cursor-pointer"
            >
              Show {filtered.length} {filtered.length === 1 ? 'result' : 'results'}
            </button>
          </div>
        </div>
      </ModalSheet>
    </div>
  );
};
