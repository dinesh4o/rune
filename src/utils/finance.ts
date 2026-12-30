import {CURRENCIES} from '../data/categories';
import type {
  Account,
  AppState,
  BillingCycle,
  CategoryBudget,
  CategoryId,
  CurrencyCode,
  Subscription,
  Transaction,
} from '../types';

export function getTodayISO(referenceDate: Date = new Date()): string {
  const y = referenceDate.getFullYear();
  const m = String(referenceDate.getMonth() + 1).padStart(2, '0');
  const d = String(referenceDate.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function getCurrentMonthKey(referenceDate: Date = new Date()): string {
  const y = referenceDate.getFullYear();
  const m = String(referenceDate.getMonth() + 1).padStart(2, '0');
  return `${y}-${m}`;
}

export function formatCurrency(
  amount: number,
  currency: CurrencyCode = 'USD',
  options?: {signed?: boolean; hide?: boolean},
): string {
  const meta = CURRENCIES[currency];
  if (options?.hide) {
    return `${meta.symbol}••••`;
  }
  const abs = Math.abs(amount);
  const formatted = abs.toLocaleString('en-US', {
    minimumFractionDigits: meta.decimals,
    maximumFractionDigits: meta.decimals,
  });
  if (options?.signed) {
    if (amount > 0) return `+${meta.symbol}${formatted}`;
    if (amount < 0) return `−${meta.symbol}${formatted}`;
  }
  return amount < 0 ? `−${meta.symbol}${formatted}` : `${meta.symbol}${formatted}`;
}

export function splitCurrencyParts(
  amount: number,
  currency: CurrencyCode = 'USD',
  hide = false,
): {sign: string; symbol: string; whole: string; decimals: string} {
  const meta = CURRENCIES[currency];
  if (hide) {
    return {sign: '', symbol: meta.symbol, whole: '••••', decimals: ''};
  }
  const sign = amount < 0 ? '−' : '';
  const abs = Math.abs(amount);
  const fixed = abs.toFixed(meta.decimals);
  const [rawWhole, rawDec] = fixed.split('.');
  const whole = Number(rawWhole).toLocaleString('en-US');
  return {
    sign,
    symbol: meta.symbol,
    whole,
    decimals: meta.decimals > 0 && rawDec ? `.${rawDec}` : '',
  };
}

export function computeAccountBalances(
  accounts: Account[],
  transactions: Transaction[],
): Record<string, number> {
  const map: Record<string, number> = {};
  for (const acc of accounts) {
    map[acc.id] = acc.openingBalance;
  }
  for (const tx of transactions) {
    if (map[tx.accountId] === undefined) continue;
    map[tx.accountId] += tx.type === 'income' ? tx.amount : -tx.amount;
  }
  for (const key of Object.keys(map)) {
    map[key] = Math.round(map[key] * 100) / 100;
  }
  return map;
}

export function computeTotalBalance(accounts: Account[], transactions: Transaction[]): number {
  const balances = computeAccountBalances(accounts, transactions);
  const total = Object.values(balances).reduce((sum, val) => sum + val, 0);
  return Math.round(total * 100) / 100;
}

export function computeMonthlySummary(
  transactions: Transaction[],
  monthKey: string,
): {income: number; expenses: number; net: number; savingsRate: number; count: number} {
  let income = 0;
  let expenses = 0;
  let count = 0;
  for (const tx of transactions) {
    if (!tx.date.startsWith(monthKey)) continue;
    count += 1;
    if (tx.type === 'income') {
      income += tx.amount;
    } else {
      expenses += tx.amount;
    }
  }
  income = Math.round(income * 100) / 100;
  expenses = Math.round(expenses * 100) / 100;
  const net = Math.round((income - expenses) * 100) / 100;
  const savingsRate = income > 0 ? Math.max(0, Math.round(((income - expenses) / income) * 100)) : 0;
  return {income, expenses, net, savingsRate, count};
}

export function subscriptionMonthlyEquivalent(sub: Subscription): number {
  if (sub.cycle === 'weekly') return (sub.amount * 52) / 12;
  if (sub.cycle === 'yearly') return sub.amount / 12;
  return sub.amount;
}

export function subscriptionYearlyEquivalent(sub: Subscription): number {
  if (sub.cycle === 'weekly') return sub.amount * 52;
  if (sub.cycle === 'monthly') return sub.amount * 12;
  return sub.amount;
}

export function daysUntilDate(targetISO: string, referenceDate: Date = new Date()): number {
  const [ty, tm, td] = targetISO.split('-').map(Number);
  const target = new Date(ty, (tm || 1) - 1, td || 1);
  const today = new Date(
    referenceDate.getFullYear(),
    referenceDate.getMonth(),
    referenceDate.getDate(),
  );
  const diffMs = target.getTime() - today.getTime();
  return Math.round(diffMs / 86_400_000);
}

export function computeSubscriptionTotals(
  subscriptions: Subscription[],
  referenceDate: Date = new Date(),
): {
  monthlyTotal: number;
  yearlyTotal: number;
  activeCount: number;
  pausedCount: number;
  dueSoonCount: number;
} {
  let monthlyTotal = 0;
  let yearlyTotal = 0;
  let activeCount = 0;
  let pausedCount = 0;
  let dueSoonCount = 0;

  for (const sub of subscriptions) {
    if (sub.status === 'active') {
      activeCount += 1;
      monthlyTotal += subscriptionMonthlyEquivalent(sub);
      yearlyTotal += subscriptionYearlyEquivalent(sub);
      const days = daysUntilDate(sub.nextBillingDate, referenceDate);
      if (days <= 7) dueSoonCount += 1;
    } else {
      pausedCount += 1;
    }
  }

  return {
    monthlyTotal: Math.round(monthlyTotal * 100) / 100,
    yearlyTotal: Math.round(yearlyTotal * 100) / 100,
    activeCount,
    pausedCount,
    dueSoonCount,
  };
}

export function nextSubscriptionToRenew(
  subscriptions: Subscription[],
  referenceDate: Date = new Date(),
): Subscription | null {
  const active = subscriptions
    .filter((s) => s.status === 'active')
    .sort((a, b) => daysUntilDate(a.nextBillingDate, referenceDate) - daysUntilDate(b.nextBillingDate, referenceDate));
  return active[0] ?? null;
}

export function advanceBillingDate(dateISO: string, cycle: BillingCycle): string {
  const [y, m, d] = dateISO.split('-').map(Number);
  if (cycle === 'weekly') {
    const next = new Date(y, m - 1, d + 7);
    return getTodayISO(next);
  }
  if (cycle === 'yearly') {
    const maxDay = new Date(y + 1, m, 0).getDate();
    return `${y + 1}-${String(m).padStart(2, '0')}-${String(Math.min(d, maxDay)).padStart(2, '0')}`;
  }
  const nextMonthIndex = m; // JS 0-indexed next month
  const nextYear = y + Math.floor(nextMonthIndex / 12);
  const nextMonth = (nextMonthIndex % 12) + 1;
  const maxDay = new Date(nextYear, nextMonth, 0).getDate();
  return `${nextYear}-${String(nextMonth).padStart(2, '0')}-${String(Math.min(d, maxDay)).padStart(2, '0')}`;
}

export function formatRelativeDateLabel(dateISO: string, referenceDate: Date = new Date()): string {
  const diff = daysUntilDate(dateISO, referenceDate);
  if (diff === 0) return 'Today';
  if (diff === -1) return 'Yesterday';
  if (diff === 1) return 'Tomorrow';
  const [y, m, d] = dateISO.split('-').map(Number);
  const dt = new Date(y, m - 1, d);
  return dt.toLocaleDateString('en-US', {month: 'short', day: 'numeric'});
}

export function formatDaysCountdown(days: number): string {
  if (days < 0) return `Overdue by ${Math.abs(days)}d`;
  if (days === 0) return 'Due today';
  if (days === 1) return 'Tomorrow';
  return `In ${days} days`;
}

export interface CategoryBreakdownItem {
  category: CategoryId;
  spent: number;
  limit: number;
  sharePercent: number;
  budgetPercent: number;
}

export function computeCategoryBreakdown(
  transactions: Transaction[],
  budgets: CategoryBudget[],
  monthKey: string,
): CategoryBreakdownItem[] {
  const totals = new Map<CategoryId, number>();
  let totalSpent = 0;
  for (const tx of transactions) {
    if (tx.type !== 'expense' || !tx.date.startsWith(monthKey)) continue;
    totals.set(tx.category, (totals.get(tx.category) ?? 0) + tx.amount);
    totalSpent += tx.amount;
  }

  const budgetMap = new Map<CategoryId, number>();
  for (const b of budgets) {
    budgetMap.set(b.category, b.limit);
  }

  const allCats = new Set<CategoryId>([...totals.keys(), ...budgetMap.keys()]);
  const rows: CategoryBreakdownItem[] = [];
  for (const cat of allCats) {
    const spent = Math.round((totals.get(cat) ?? 0) * 100) / 100;
    const limit = budgetMap.get(cat) ?? 0;
    if (spent === 0 && limit === 0) continue;
    rows.push({
      category: cat,
      spent,
      limit,
      sharePercent: totalSpent > 0 ? Math.round((spent / totalSpent) * 100) : 0,
      budgetPercent: limit > 0 ? Math.min(100, Math.round((spent / limit) * 100)) : 0,
    });
  }
  return rows.sort((a, b) => b.spent - a.spent || b.limit - a.limit);
}

export interface MonthlyCashflowPoint {
  monthKey: string;
  label: string;
  income: number;
  expenses: number;
}

export function computeSixMonthCashflow(
  transactions: Transaction[],
  referenceDate: Date = new Date(),
): MonthlyCashflowPoint[] {
  const points: MonthlyCashflowPoint[] = [];
  for (let i = 5; i >= 0; i--) {
    const d = new Date(referenceDate.getFullYear(), referenceDate.getMonth() - i, 1);
    const key = getCurrentMonthKey(d);
    const summary = computeMonthlySummary(transactions, key);
    points.push({
      monthKey: key,
      label: d.toLocaleDateString('en-US', {month: 'short'}),
      income: summary.income,
      expenses: summary.expenses,
    });
  }
  return points;
}

export function filterTransactions(
  transactions: Transaction[],
  opts: {
    query?: string;
    type?: 'all' | 'expense' | 'income' | 'sub';
    category?: CategoryId | 'all';
    accountId?: string | 'all';
    monthKey?: string | 'all';
  },
): Transaction[] {
  const q = (opts.query ?? '').trim().toLowerCase();
  return transactions
    .filter((tx) => {
      if (opts.type === 'expense' && tx.type !== 'expense') return false;
      if (opts.type === 'income' && tx.type !== 'income') return false;
      if (opts.type === 'sub' && !tx.subscriptionId) return false;
      if (opts.category && opts.category !== 'all' && tx.category !== opts.category) return false;
      if (opts.accountId && opts.accountId !== 'all' && tx.accountId !== opts.accountId) return false;
      if (opts.monthKey && opts.monthKey !== 'all' && !tx.date.startsWith(opts.monthKey)) return false;
      if (q) {
        const hay = `${tx.title} ${tx.note ?? ''} ${tx.category}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    })
    .sort((a, b) => {
      if (a.date !== b.date) return b.date.localeCompare(a.date);
      return (b.time ?? '').localeCompare(a.time ?? '');
    });
}

export function groupTransactionsByDate(
  transactions: Transaction[],
  referenceDate: Date = new Date(),
): Array<{date: string; label: string; totalNet: number; items: Transaction[]}> {
  const map = new Map<string, Transaction[]>();
  for (const tx of transactions) {
    const arr = map.get(tx.date) ?? [];
    arr.push(tx);
    map.set(tx.date, arr);
  }
  return Array.from(map.entries())
    .sort(([a], [b]) => b.localeCompare(a))
    .map(([date, items]) => {
      const sorted = items.slice().sort((a, b) => (b.time ?? '').localeCompare(a.time ?? ''));
      const totalNet =
        Math.round(
          sorted.reduce((sum, tx) => sum + (tx.type === 'income' ? tx.amount : -tx.amount), 0) * 100,
        ) / 100;
      return {
        date,
        label: formatRelativeDateLabel(date, referenceDate),
        totalNet,
        items: sorted,
      };
    });
}

export function validateTransactionInput(input: {
  title: string;
  amount: string | number;
  date: string;
}): {valid: boolean; error?: string; parsedAmount?: number} {
  const title = input.title.trim();
  if (!title) return {valid: false, error: 'Please enter a title or merchant.'};
  const num = typeof input.amount === 'number' ? input.amount : Number(input.amount);
  if (!Number.isFinite(num) || num <= 0) {
    return {valid: false, error: 'Enter a valid amount greater than 0.'};
  }
  if (!/^\d{4}-\d{2}-\d{2}$/.test(input.date)) {
    return {valid: false, error: 'Please pick a valid date.'};
  }
  return {valid: true, parsedAmount: Math.round(num * 100) / 100};
}

export function validateSubscriptionInput(input: {
  name: string;
  amount: string | number;
  nextBillingDate: string;
}): {valid: boolean; error?: string; parsedAmount?: number} {
  const name = input.name.trim();
  if (!name) return {valid: false, error: 'Please enter a service name.'};
  const num = typeof input.amount === 'number' ? input.amount : Number(input.amount);
  if (!Number.isFinite(num) || num <= 0) {
    return {valid: false, error: 'Enter a valid recurring amount greater than 0.'};
  }
  if (!/^\d{4}-\d{2}-\d{2}$/.test(input.nextBillingDate)) {
    return {valid: false, error: 'Please choose the next renewal date.'};
  }
  return {valid: true, parsedAmount: Math.round(num * 100) / 100};
}

export function transactionsToCsv(transactions: Transaction[], accounts: Account[]): string {
  const accountMap = new Map(accounts.map((a) => [a.id, a.name]));
  const escape = (val: string) => `"${val.replace(/"/g, '""')}"`;
  const header = ['Date', 'Title', 'Type', 'Amount', 'Category', 'Account', 'Note'];
  const rows = transactions
    .slice()
    .sort((a, b) => b.date.localeCompare(a.date))
    .map((tx) =>
      [
        tx.date,
        tx.title,
        tx.type,
        tx.amount.toFixed(2),
        tx.category,
        accountMap.get(tx.accountId) ?? tx.accountId,
        tx.note ?? '',
      ]
        .map(escape)
        .join(','),
    );
  return [header.join(','), ...rows].join('\n');
}

export function parseBackupJson(raw: string): AppState | null {
  try {
    const parsed = JSON.parse(raw) as Partial<AppState>;
    if (
      !parsed ||
      !Array.isArray(parsed.transactions) ||
      !Array.isArray(parsed.subscriptions) ||
      !Array.isArray(parsed.accounts) ||
      !parsed.settings
    ) {
      return null;
    }
    return {
      transactions: parsed.transactions,
      subscriptions: parsed.subscriptions,
      accounts: parsed.accounts,
      budgets: Array.isArray(parsed.budgets) ? parsed.budgets : [],
      settings: parsed.settings,
      profile: (parsed as AppState).profile,
      family: (parsed as AppState).family,
      referral: (parsed as AppState).referral,
      feedbackLog: Array.isArray((parsed as AppState).feedbackLog) ? (parsed as AppState).feedbackLog : [],
    } as AppState;
  } catch {
    return null;
  }
}
