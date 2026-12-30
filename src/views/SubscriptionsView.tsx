import React, {useMemo, useState} from 'react';
import {Check, Pause, Play, Plus, Users} from 'lucide-react';
import {BRAND_TONES, CATEGORIES} from '../data/categories';
import type {Account, AppSettings, Subscription, WorkspaceMode} from '../types';
import {
  computeSubscriptionTotals,
  daysUntilDate,
  formatCurrency,
  formatDaysCountdown,
  nextSubscriptionToRenew,
  splitCurrencyParts,
} from '../utils/finance';
import {RuneCompanion} from '../components/RuneMark';
import {ServiceLogo} from '../components/ServiceLogo';

interface SubscriptionsViewProps {
  subscriptions: Subscription[];
  accounts: Account[];
  settings: AppSettings;
  workspace?: WorkspaceMode;
  onOpenAddSubscription: () => void;
  onEditSubscription: (sub: Subscription) => void;
  onPaySubscription: (sub: Subscription) => void;
  onTogglePause: (subId: string) => void;
}

type SubFilter = 'all' | 'active' | 'due' | 'paused';

export const SubscriptionsView: React.FC<SubscriptionsViewProps> = ({
  subscriptions,
  accounts,
  settings,
  workspace = 'personal',
  onOpenAddSubscription,
  onEditSubscription,
  onPaySubscription,
  onTogglePause,
}) => {
  const [period, setPeriod] = useState<'monthly' | 'yearly'>('monthly');
  const [filter, setFilter] = useState<SubFilter>('all');

  const totals = useMemo(() => computeSubscriptionTotals(subscriptions), [subscriptions]);
  const spotlight = useMemo(() => nextSubscriptionToRenew(subscriptions), [subscriptions]);
  const accountNameById = new Map(accounts.map((a) => [a.id, a.name]));

  const heroAmount = period === 'monthly' ? totals.monthlyTotal : totals.yearlyTotal;
  const parts = splitCurrencyParts(heroAmount, settings.currency, false);

  const filteredSubs = useMemo(() => {
    return subscriptions
      .filter((s) => {
        if (filter === 'active') return s.status === 'active';
        if (filter === 'paused') return s.status === 'paused';
        if (filter === 'due') return s.status === 'active' && daysUntilDate(s.nextBillingDate) <= 7;
        return true;
      })
      .sort((a, b) => {
        if (a.status !== b.status) return a.status === 'active' ? -1 : 1;
        return daysUntilDate(a.nextBillingDate) - daysUntilDate(b.nextBillingDate);
      });
  }, [subscriptions, filter]);

  return (
    <div className="flex flex-col gap-5 animate-view-in">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="font-display text-3xl font-bold tracking-[-0.03em] text-[#18181B] dark:text-[#FAFAFA]">
            {workspace === 'family' ? 'Shared subscriptions' : 'Subscriptions'}
          </h1>
          <p className="text-sm text-[#6E6E77] dark:text-[#9E9EA7] mt-0.5 tabular-nums">
            {totals.activeCount} active · {totals.dueSoonCount} due within 7 days
          </p>
        </div>

        <button
          type="button"
          onClick={onOpenAddSubscription}
          className="h-10 px-4 rounded-full bg-[#FFB800] hover:bg-[#FFC426] text-[#0A0A0C] text-xs font-semibold inline-flex items-center gap-1.5 shadow-[0_6px_16px_rgba(255,184,0,0.2)] transition-all active:scale-[0.98] cursor-pointer"
        >
          <Plus className="w-4 h-4" strokeWidth={2.5} />
          Add subscription
        </button>
      </div>

      {/* Clean 2-column summary without nested card clutter */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-stretch">
        <section className="lg:col-span-7 rounded-[28px] bg-white dark:bg-[#111116] border border-[#E6E6E0]/75 dark:border-[#232329] p-6 sm:p-7 flex flex-col justify-between">
          <div className="flex items-center justify-between gap-3 mb-5">
            <span className="text-sm font-medium text-[#6E6E77] dark:text-[#9E9EA7]">
              Recurring total
            </span>
            <div className="inline-flex p-1 rounded-full bg-[#EFEFEB] dark:bg-[#1E1E24]">
              <button
                type="button"
                onClick={() => setPeriod('monthly')}
                className={`h-8 px-3.5 rounded-full text-xs font-semibold transition-all cursor-pointer ${
                  period === 'monthly'
                    ? 'bg-white dark:bg-[#2E2E37] text-[#18181B] dark:text-[#FAFAFA] shadow-xs'
                    : 'text-[#6E6E77] dark:text-[#9E9EA7]'
                }`}
              >
                Monthly
              </button>
              <button
                type="button"
                onClick={() => setPeriod('yearly')}
                className={`h-8 px-3.5 rounded-full text-xs font-semibold transition-all cursor-pointer ${
                  period === 'yearly'
                    ? 'bg-white dark:bg-[#2E2E37] text-[#18181B] dark:text-[#FAFAFA] shadow-xs'
                    : 'text-[#6E6E77] dark:text-[#9E9EA7]'
                }`}
              >
                Yearly
              </button>
            </div>
          </div>

          <div className="flex items-end justify-between gap-4">
            <div>
              <div className="flex items-baseline gap-0.5 font-display font-bold tracking-[-0.035em] tabular-nums leading-none">
                <span className="text-[44px] sm:text-[52px] text-[#18181B] dark:text-[#FAFAFA]">
                  {parts.symbol}
                  {parts.whole}
                </span>
                {parts.decimals && (
                  <span className="text-[28px] sm:text-[32px] text-[#A1A1AA] dark:text-[#666670]">
                    {parts.decimals}
                  </span>
                )}
              </div>
              <p className="text-xs text-[#6E6E77] dark:text-[#9E9EA7] mt-2.5 tabular-nums">
                {period === 'monthly'
                  ? `${formatCurrency(totals.yearlyTotal, settings.currency, {hide: false})} projected per year`
                  : `${formatCurrency(totals.monthlyTotal, settings.currency, {hide: false})} averaged per month`}
              </p>
            </div>
            <RuneCompanion
              pose="watch"
              className="w-20 h-18 shrink-0 text-[#18181B] dark:text-[#F4F4F5] hidden sm:block"
            />
          </div>
        </section>

        {/* Upcoming Renewal Spotlight */}
        {spotlight ? (
          <section className="lg:col-span-5 rounded-[28px] bg-[#EFEFEB] dark:bg-[#19191F] p-6 flex flex-col justify-between">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-3 min-w-0">
                <ServiceLogo
                  name={spotlight.name}
                  size="md"
                  customLogoUrl={spotlight.customLogoUrl}
                  fallbackInitial={spotlight.brandInitial}
                  fallbackBg={BRAND_TONES[spotlight.brandTone ?? 'orange'].bg}
                  fallbackFg={BRAND_TONES[spotlight.brandTone ?? 'orange'].text}
                />
                <div className="min-w-0">
                  <p className="text-[11px] font-semibold uppercase tracking-[0.06em] text-[#6E6E77] dark:text-[#9E9EA7]">
                    Up next
                  </p>
                  <p className="text-sm font-bold text-[#18181B] dark:text-[#FAFAFA] truncate">
                    {spotlight.name}
                  </p>
                </div>
              </div>
              <span className="text-xs font-semibold text-[#B45309] dark:text-[#FFB800] tabular-nums whitespace-nowrap">
                {formatDaysCountdown(daysUntilDate(spotlight.nextBillingDate))}
              </span>
            </div>

            <div className="my-5">
              <h2 className="font-display text-2xl font-bold tracking-[-0.025em] leading-tight text-[#18181B] dark:text-[#FAFAFA]">
                {formatCurrency(spotlight.amount, settings.currency, {hide: false})}{' '}
                <span className="text-[#6E6E77] dark:text-[#9E9EA7] text-lg font-medium">
                  /{spotlight.cycle === 'yearly' ? 'yr' : spotlight.cycle === 'weekly' ? 'wk' : 'mo'}
                </span>
              </h2>
              <p className="text-xs text-[#6E6E77] dark:text-[#9E9EA7] mt-1">
                {CATEGORIES[spotlight.category].label} · Due {spotlight.nextBillingDate}
              </p>
            </div>

            <button
              type="button"
              onClick={() => onPaySubscription(spotlight)}
              className="w-full h-11 rounded-full bg-[#18181B] dark:bg-[#FAFAFA] text-white dark:text-[#18181B] text-sm font-semibold inline-flex items-center justify-center gap-2 hover:opacity-90 active:scale-[0.98] transition-all cursor-pointer"
            >
              <Check className="w-4 h-4" strokeWidth={2.5} />
              Mark paid &amp; advance
            </button>
          </section>
        ) : (
          <section className="lg:col-span-5 rounded-[28px] bg-[#EFEFEB] dark:bg-[#19191F] p-6 flex flex-col items-center justify-center text-center">
            <RuneCompanion pose="happy" className="w-16 h-16 mb-2 text-[#18181B] dark:text-[#FAFAFA]" />
            <p className="font-display text-base font-bold text-[#18181B] dark:text-[#FAFAFA]">
              No active renewals
            </p>
            <p className="text-xs text-[#6E6E77] dark:text-[#9E9EA7] mt-1">
              Add a recurring bill to stay ahead of every renewal.
            </p>
          </section>
        )}
      </div>

      {/* Minimal filter tabs */}
      <div className="inline-flex items-center gap-1 p-1 rounded-full bg-[#EFEFEB] dark:bg-[#1A1A1F] self-start overflow-x-auto max-w-full no-scrollbar">
        {(
          [
            {id: 'all', label: 'All', count: subscriptions.length},
            {id: 'active', label: 'Active', count: totals.activeCount},
            {id: 'due', label: 'Due soon', count: totals.dueSoonCount},
            {id: 'paused', label: 'Paused', count: totals.pausedCount},
          ] as Array<{id: SubFilter; label: string; count: number}>
        ).map((tab) => {
          const active = filter === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => setFilter(tab.id)}
              className={`h-9 px-4 rounded-full text-xs font-semibold inline-flex items-center gap-1.5 transition-all whitespace-nowrap cursor-pointer ${
                active
                  ? 'bg-white dark:bg-[#2A2A32] text-[#18181B] dark:text-[#FAFAFA] shadow-xs'
                  : 'text-[#6E6E77] dark:text-[#9E9EA7] hover:text-[#18181B] dark:hover:text-[#FAFAFA]'
              }`}
            >
              <span>{tab.label}</span>
              <span className="tabular-nums opacity-60">{tab.count}</span>
            </button>
          );
        })}
      </div>

      {/* Clean open subscription rows */}
      {filteredSubs.length === 0 ? (
        <div className="rounded-[26px] bg-white dark:bg-[#111116] border border-[#E6E6E0]/75 dark:border-[#232329] py-12 px-6 text-center flex flex-col items-center">
          <RuneCompanion pose="calm" className="w-16 h-16 mb-2 text-[#18181B] dark:text-[#FAFAFA]" />
          <p className="text-sm font-semibold text-[#18181B] dark:text-[#FAFAFA]">
            Nothing in this view
          </p>
          <p className="text-xs text-[#6E6E77] dark:text-[#9E9EA7] mt-1">
            Switch filters or add a new subscription.
          </p>
        </div>
      ) : (
        <div className="rounded-[26px] bg-white dark:bg-[#111116] border border-[#E6E6E0]/75 dark:border-[#232329] divide-y divide-[#F0F0EC] dark:divide-[#232329] px-4 sm:px-6">
          {filteredSubs.map((sub) => {
            const days = daysUntilDate(sub.nextBillingDate);
            const isPaused = sub.status === 'paused';
            const dueSoon = !isPaused && days <= 5;
            const tone = BRAND_TONES[sub.brandTone ?? 'ink'];
            const accName = accountNameById.get(sub.accountId);

            return (
              <div
                key={sub.id}
                className={`py-4 flex items-center gap-3.5 transition-opacity ${
                  isPaused ? 'opacity-60' : ''
                }`}
              >
                <button
                  type="button"
                  onClick={() => onEditSubscription(sub)}
                  className="flex items-center gap-3.5 min-w-0 flex-1 text-left cursor-pointer"
                  aria-label={`Edit ${sub.name} subscription`}
                >
                  <ServiceLogo
                    name={sub.name}
                    size="md"
                    customLogoUrl={sub.customLogoUrl}
                    fallbackInitial={sub.brandInitial}
                    fallbackBg={tone.bg}
                    fallbackFg={tone.text}
                  />
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-2 min-w-0">
                      <p className="text-[15px] font-semibold text-[#18181B] dark:text-[#FAFAFA] truncate">
                        {sub.name}
                      </p>
                      {sub.sharedWithFamily && (
                        <Users
                          className="w-3.5 h-3.5 text-[#FFB800] shrink-0"
                          aria-label="Shared with family"
                        />
                      )}
                    </div>
                    <p className="text-xs text-[#6E6E77] dark:text-[#9E9EA7] truncate mt-0.5 tabular-nums">
                      <span className={dueSoon ? 'text-[#B45309] dark:text-[#FFB800] font-medium' : ''}>
                        {isPaused ? 'Paused' : formatDaysCountdown(days)}
                      </span>
                      <span aria-hidden="true"> · </span>
                      <span className="capitalize">{sub.cycle}</span>
                      {accName && (
                        <>
                          <span className="hidden sm:inline" aria-hidden="true"> · </span>
                          <span className="hidden sm:inline">{accName}</span>
                        </>
                      )}
                    </p>
                  </div>
                </button>

                <div className="flex items-center gap-2 shrink-0">
                  <div className="text-right mr-1">
                    <p className="text-[15px] font-semibold tabular-nums text-[#18181B] dark:text-[#FAFAFA]">
                      {formatCurrency(sub.amount, settings.currency, {hide: false})}
                    </p>
                    <p className="text-[11px] text-[#6E6E77] dark:text-[#9E9EA7]">
                      /{sub.cycle === 'yearly' ? 'yr' : sub.cycle === 'weekly' ? 'wk' : 'mo'}
                    </p>
                  </div>

                  <div className="flex items-center justify-end gap-1.5 w-[80px] shrink-0">
                    {!isPaused && (
                      <button
                        type="button"
                        onClick={() => onPaySubscription(sub)}
                        className="h-9 w-9 rounded-full bg-[#F3F3EF] dark:bg-[#1E1E24] hover:bg-[#18181B] hover:text-white dark:hover:bg-[#FAFAFA] dark:hover:text-[#18181B] text-[#18181B] dark:text-[#FAFAFA] inline-flex items-center justify-center transition-colors cursor-pointer"
                        aria-label={`Mark ${sub.name} as paid`}
                        title="Mark paid"
                      >
                        <Check className="w-4 h-4" strokeWidth={2.3} />
                      </button>
                    )}

                    <button
                      type="button"
                      onClick={() => onTogglePause(sub.id)}
                      className={
                        isPaused
                          ? 'h-9 w-full rounded-full bg-[#F3F3EF] dark:bg-[#1E1E24] hover:bg-[#18181B] hover:text-white dark:hover:bg-[#FAFAFA] dark:hover:text-[#18181B] text-[#18181B] dark:text-[#FAFAFA] text-xs font-semibold inline-flex items-center justify-center gap-1 transition-colors cursor-pointer'
                          : 'h-9 w-9 rounded-full bg-[#F3F3EF] dark:bg-[#1E1E24] hover:bg-[#E6E6DF] dark:hover:bg-[#2A2A32] text-[#6E6E77] dark:text-[#A1A1AA] inline-flex items-center justify-center transition-colors cursor-pointer'
                      }
                      aria-label={isPaused ? `Resume ${sub.name}` : `Pause ${sub.name}`}
                      title={isPaused ? 'Resume' : 'Pause'}
                    >
                      {isPaused ? (
                        <>
                          <Play className="w-3 h-3" />
                          <span>Resume</span>
                        </>
                      ) : (
                        <Pause className="w-3.5 h-3.5" />
                      )}
                    </button>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
};
