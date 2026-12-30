import test from 'node:test';
import assert from 'node:assert/strict';
import {
  advanceBillingDate,
  computeAccountBalances,
  computeCategoryBreakdown,
  computeMonthlySummary,
  computeSubscriptionTotals,
  computeTotalBalance,
  daysUntilDate,
  filterTransactions,
  groupTransactionsByDate,
  nextSubscriptionToRenew,
  parseBackupJson,
  splitCurrencyParts,
  transactionsToCsv,
  validateSubscriptionInput,
  validateTransactionInput,
} from './finance';
import type {Account, CategoryBudget, Subscription, Transaction} from '../types';

const sampleAccounts: Account[] = [
  {
    id: 'a1',
    name: 'Checking',
    kind: 'Debit',
    last4: '1234',
    network: 'Visa',
    openingBalance: 1000,
    theme: 'sky',
  },
  {
    id: 'a2',
    name: 'Card',
    kind: 'Credit',
    last4: '5678',
    network: 'Mastercard',
    openingBalance: 500,
    theme: 'peach',
  },
];

const sampleTransactions: Transaction[] = [
  {
    id: 't1',
    title: 'Coffee',
    amount: 5.75,
    type: 'expense',
    category: 'dining',
    accountId: 'a1',
    date: '2026-12-29',
    time: '09:00',
  },
  {
    id: 't2',
    title: 'Paycheck',
    amount: 2000,
    type: 'income',
    category: 'salary',
    accountId: 'a1',
    date: '2026-12-15',
    time: '08:00',
  },
  {
    id: 't3',
    title: 'Spotify',
    amount: 12.99,
    type: 'expense',
    category: 'entertainment',
    accountId: 'a2',
    date: '2026-12-29',
    time: '10:30',
    subscriptionId: 's1',
  },
];

const sampleSubs: Subscription[] = [
  {
    id: 's1',
    name: 'Spotify',
    amount: 12,
    cycle: 'monthly',
    category: 'entertainment',
    accountId: 'a2',
    nextBillingDate: '2026-12-31',
    status: 'active',
  },
  {
    id: 's2',
    name: 'Prime',
    amount: 120,
    cycle: 'yearly',
    category: 'shopping',
    accountId: 'a2',
    nextBillingDate: '2027-02-01',
    status: 'active',
  },
  {
    id: 's3',
    name: 'Gym',
    amount: 40,
    cycle: 'monthly',
    category: 'health',
    accountId: 'a1',
    nextBillingDate: '2026-12-30',
    status: 'paused',
  },
];

test('computeAccountBalances and computeTotalBalance compute accurate running totals', () => {
  const balances = computeAccountBalances(sampleAccounts, sampleTransactions);
  assert.equal(balances.a1, 2994.25);
  assert.equal(balances.a2, 487.01);
  assert.equal(computeTotalBalance(sampleAccounts, sampleTransactions), 3481.26);
});

test('splitCurrencyParts separates whole and fractional decimals and respects hide flag', () => {
  assert.deepEqual(splitCurrencyParts(7854.43, 'USD'), {
    sign: '',
    symbol: '$',
    whole: '7,854',
    decimals: '.43',
  });
  assert.deepEqual(splitCurrencyParts(150, 'JPY'), {
    sign: '',
    symbol: '¥',
    whole: '150',
    decimals: '',
  });
  assert.deepEqual(splitCurrencyParts(99.5, 'EUR', true), {
    sign: '',
    symbol: '€',
    whole: '••••',
    decimals: '',
  });
});

test('computeMonthlySummary aggregates income, expenses, net, and savingsRate', () => {
  const summary = computeMonthlySummary(sampleTransactions, '2026-12');
  assert.equal(summary.income, 2000);
  assert.equal(summary.expenses, 18.74);
  assert.equal(summary.net, 1981.26);
  assert.equal(summary.savingsRate, 99);
  assert.equal(summary.count, 3);
});

test('computeSubscriptionTotals normalizes yearly/monthly and ignores paused', () => {
  const ref = new Date(2026, 11, 29);
  const totals = computeSubscriptionTotals(sampleSubs, ref);
  assert.equal(totals.activeCount, 2);
  assert.equal(totals.pausedCount, 1);
  assert.equal(totals.monthlyTotal, 22);
  assert.equal(totals.yearlyTotal, 264);
  assert.equal(totals.dueSoonCount, 1);
  assert.equal(nextSubscriptionToRenew(sampleSubs, ref)?.id, 's1');
});

test('advanceBillingDate clamps month-end and leap-year dates safely', () => {
  assert.equal(advanceBillingDate('2026-01-31', 'monthly'), '2026-02-28');
  assert.equal(advanceBillingDate('2026-12-15', 'monthly'), '2027-01-15');
  assert.equal(advanceBillingDate('2024-02-29', 'yearly'), '2025-02-28');
  assert.equal(advanceBillingDate('2026-12-29', 'weekly'), '2027-01-05');
});

test('daysUntilDate calculates whole calendar days accurately', () => {
  const ref = new Date(2026, 11, 29);
  assert.equal(daysUntilDate('2026-12-29', ref), 0);
  assert.equal(daysUntilDate('2026-12-31', ref), 2);
  assert.equal(daysUntilDate('2026-12-28', ref), -1);
});

test('computeCategoryBreakdown calculates spend shares and budget caps', () => {
  const budgets: CategoryBudget[] = [
    {category: 'dining', limit: 20},
    {category: 'entertainment', limit: 10},
  ];
  const rows = computeCategoryBreakdown(sampleTransactions, budgets, '2026-12');
  assert.equal(rows[0].category, 'entertainment');
  assert.equal(rows[0].spent, 12.99);
  assert.equal(rows[0].budgetPercent, 100);
  assert.equal(rows[1].category, 'dining');
  assert.equal(rows[1].spent, 5.75);
  assert.equal(rows[1].budgetPercent, 29);
});

test('filterTransactions and groupTransactionsByDate narrow and order items', () => {
  const filtered = filterTransactions(sampleTransactions, {query: 'spot', type: 'sub'});
  assert.equal(filtered.length, 1);
  assert.equal(filtered[0].title, 'Spotify');

  const groups = groupTransactionsByDate(sampleTransactions, new Date(2026, 11, 29));
  assert.equal(groups.length, 2);
  assert.equal(groups[0].label, 'Today');
  assert.equal(groups[0].items[0].id, 't3'); // later time first
});

test('validation rejects blank names, non-positive amounts, and bad dates', () => {
  assert.equal(validateTransactionInput({title: '  ', amount: 10, date: '2026-12-29'}).valid, false);
  assert.equal(validateTransactionInput({title: 'Lunch', amount: '0', date: '2026-12-29'}).valid, false);
  assert.equal(validateTransactionInput({title: 'Lunch', amount: '14.50', date: '2026-12-29'}).parsedAmount, 14.5);

  assert.equal(validateSubscriptionInput({name: '', amount: 9, nextBillingDate: '2026-12-30'}).valid, false);
  assert.equal(validateSubscriptionInput({name: 'iCloud', amount: -1, nextBillingDate: '2026-12-30'}).valid, false);
  assert.equal(validateSubscriptionInput({name: 'iCloud', amount: '9.99', nextBillingDate: 'bad'}).valid, false);
  assert.equal(validateSubscriptionInput({name: 'iCloud', amount: '9.99', nextBillingDate: '2027-01-01'}).valid, true);
});

test('transactionsToCsv and parseBackupJson round-trip safely', () => {
  const csv = transactionsToCsv(sampleTransactions, sampleAccounts);
  assert.match(csv, /^Date,Title,Type,Amount,Category,Account,Note/);
  assert.match(csv, /"Spotify","expense","12.99"/);

  const validJson = JSON.stringify({
    transactions: sampleTransactions,
    subscriptions: sampleSubs,
    accounts: sampleAccounts,
    budgets: [],
    settings: {
      currency: 'USD',
      hideBalances: false,
      theme: 'light',
      userName: 'Maya',
      monthlyBudget: 2500,
      weekStartsOn: 'monday',
    },
  });
  const parsed = parseBackupJson(validJson);
  assert.ok(parsed);
  assert.equal(parsed.transactions.length, 3);
  assert.equal(parseBackupJson('not json'), null);
});
