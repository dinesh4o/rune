import React, {useState} from 'react';
import {motion} from 'framer-motion';
import {
  ArrowRight,
  BarChart3,
  Check,
  Cloud,
  CreditCard,
  Minus,
  Plus,
  ReceiptText,
  Repeat,
  ShieldCheck,
  Users,
} from 'lucide-react';
import type {CurrencyCode, PlanTier} from '../types';

interface PlansViewProps {
  currentPlan: PlanTier;
  currency?: CurrencyCode;
  onSelectPlan: (plan: PlanTier) => void;
  onOpenFamily?: () => void;
}

type BillingPeriod = 'monthly' | 'yearly';

interface NumericPrices {
  symbol: string;
  individualMonthly: number;
  individualYearly: number;
  familyMonthly: number;
  familyYearly: number;
  extraSeatMonthly: number;
  extraSeatYearly: number;
  decimals: number;
}

function getNumericPrices(currency: CurrencyCode = 'INR'): NumericPrices {
  if (currency === 'USD') {
    return {symbol: '$', individualMonthly: 3.99, individualYearly: 3.19, familyMonthly: 7.99, familyYearly: 6.39, extraSeatMonthly: 1.99, extraSeatYearly: 1.59, decimals: 2};
  }
  if (currency === 'EUR') {
    return {symbol: '€', individualMonthly: 3.99, individualYearly: 3.19, familyMonthly: 7.49, familyYearly: 5.99, extraSeatMonthly: 1.99, extraSeatYearly: 1.59, decimals: 2};
  }
  if (currency === 'GBP') {
    return {symbol: '£', individualMonthly: 3.49, individualYearly: 2.79, familyMonthly: 6.99, familyYearly: 5.59, extraSeatMonthly: 1.79, extraSeatYearly: 1.39, decimals: 2};
  }
  if (currency === 'CAD') {
    return {symbol: 'CA$', individualMonthly: 4.99, individualYearly: 3.99, familyMonthly: 9.99, familyYearly: 7.99, extraSeatMonthly: 2.49, extraSeatYearly: 1.99, decimals: 2};
  }
  if (currency === 'AUD') {
    return {symbol: 'A$', individualMonthly: 5.49, individualYearly: 4.39, familyMonthly: 10.99, familyYearly: 8.79, extraSeatMonthly: 2.49, extraSeatYearly: 1.99, decimals: 2};
  }
  if (currency === 'JPY') {
    return {symbol: '¥', individualMonthly: 480, individualYearly: 380, familyMonthly: 980, familyYearly: 780, extraSeatMonthly: 250, extraSeatYearly: 200, decimals: 0};
  }
  return {symbol: '₹', individualMonthly: 149, individualYearly: 119, familyMonthly: 299, familyYearly: 239, extraSeatMonthly: 79, extraSeatYearly: 63, decimals: 0};
}

function fmt(amount: number, p: NumericPrices): string {
  if (p.decimals === 0) return `${p.symbol}${Math.round(amount).toLocaleString('en-IN')}`;
  return `${p.symbol}${amount.toFixed(2)}`;
}

const INCLUDED_FAMILY_SEATS = 4;
const MAX_EXTRA_SEATS = 6; // up to 10 total seats

interface RowSpec {
  label: string;
  icon: React.ComponentType<{className?: string; strokeWidth?: number}>;
  free: string | boolean;
  pro: string | boolean;
  family: string | boolean;
}

export const PlansView: React.FC<PlansViewProps> = ({
  currentPlan,
  currency = 'INR',
  onSelectPlan,
  onOpenFamily,
}) => {
  const [billing, setBilling] = useState<BillingPeriod>('monthly');
  const [extraSeats, setExtraSeats] = useState(0);
  const p = getNumericPrices(currency);

  const indPrice = billing === 'yearly' ? p.individualYearly : p.individualMonthly;
  const famBase = billing === 'yearly' ? p.familyYearly : p.familyMonthly;
  const seatUnit = billing === 'yearly' ? p.extraSeatYearly : p.extraSeatMonthly;
  const famTotal = famBase + extraSeats * seatUnit;
  const totalSeats = INCLUDED_FAMILY_SEATS + extraSeats;

  const rows: RowSpec[] = [
    {label: 'Entries per month', icon: ReceiptText, free: '50', pro: 'Unlimited', family: 'Unlimited'},
    {label: 'Cards & wallets', icon: CreditCard, free: '2', pro: 'Unlimited', family: 'Unlimited'},
    {label: 'Active subscriptions', icon: Repeat, free: '3', pro: 'Unlimited', family: 'Unlimited'},
    {
      label: 'Member seats',
      icon: Users,
      free: '1',
      pro: '1',
      family: extraSeats > 0 ? `${totalSeats} (${INCLUDED_FAMILY_SEATS} + ${extraSeats})` : `${INCLUDED_FAMILY_SEATS} included`,
    },
    {label: 'CSV & JSON backup', icon: ShieldCheck, free: true, pro: true, family: true},
    {label: 'Google Drive & cloud sync', icon: Cloud, free: false, pro: true, family: true},
    {label: 'Custom caps & trends', icon: BarChart3, free: false, pro: true, family: true},
    {label: 'Shared family ledger & goals', icon: Users, free: false, pro: false, family: true},
  ];

  const renderCell = (val: string | boolean, onDark = false) => {
    if (typeof val === 'boolean') {
      return val ? (
        <Check
          className={`w-4 h-4 ${onDark ? 'text-white' : 'text-[#111113] dark:text-white'}`}
          strokeWidth={2.4}
        />
      ) : (
        <span className={onDark ? 'text-white/40' : 'text-[#A1A1AA]'}>—</span>
      );
    }
    return (
      <span
        className={`text-[13px] font-bold tabular-nums ${
          onDark ? 'text-white' : 'text-[#111113] dark:text-white'
        }`}
      >
        {val}
      </span>
    );
  };

  return (
    <div className="flex flex-col gap-6 pb-10 max-w-[1040px] mx-auto animate-view-in">
      {/* Header matching attached comparison reference */}
      <header className="flex flex-col lg:flex-row lg:items-end justify-between gap-5 pt-2">
        <div>
          <p className="text-[12px] font-semibold text-[#71717A] dark:text-[#8E8E98] tracking-[0.02em]">
            Pricing
          </p>
          <h1 className="mt-1.5 font-display text-[32px] sm:text-[44px] font-bold tracking-[-0.038em] leading-[1.04] text-[#111113] dark:text-white">
            Simple pricing
            <br />
            as your tracking grows.
          </h1>
        </div>

        <div className="flex flex-col lg:items-end gap-3">
          <p className="text-[13px] text-[#71717A] dark:text-[#9E9EA7] lg:text-right max-w-[300px] leading-relaxed">
            Start free with generous limits, then choose Individual or Family with optional extra seats.
          </p>

          <div className="inline-flex items-center p-1 rounded-full bg-white dark:bg-[#14141A] border border-black/[0.08] dark:border-white/[0.1] self-start lg:self-end">
            {(['monthly', 'yearly'] as const).map((period) => {
              const active = billing === period;
              return (
                <button
                  key={period}
                  type="button"
                  onClick={() => setBilling(period)}
                  className={`relative z-10 h-8 px-4 rounded-full text-[12px] font-semibold inline-flex items-center gap-1.5 transition-colors cursor-pointer ${
                    active ? 'text-[#111113] dark:text-[#0A0A0C]' : 'text-[#71717A] dark:text-[#8E8E98]'
                  }`}
                >
                  {active && (
                    <motion.span
                      layoutId="rune-pricing-billing"
                      transition={{type: 'spring', stiffness: 460, damping: 32}}
                      className="absolute inset-0 rounded-full bg-[#F4F4F0] dark:bg-[#FFB800]"
                    />
                  )}
                  <span className="relative z-10 capitalize">{period}</span>
                  {period === 'yearly' && (
                    <span className="relative z-10 text-[10px] font-bold px-1.5 py-0.5 rounded-full bg-[#2563EB]/12 text-[#2563EB] dark:bg-[#0A0A0C]/15 dark:text-[#0A0A0C]">
                      Save 20%
                    </span>
                  )}
                </button>
              );
            })}
          </div>
        </div>
      </header>

      {/* ── DESKTOP: Exact Comparison Table Layout from Reference ── */}
      <section className="hidden lg:block pt-4">
        <div className="grid grid-cols-[1.2fr_1fr_1.05fr_1fr] items-stretch">
          {/* Column headers */}
          <div className="pb-6 pr-4 flex items-start pt-2">
            <span className="text-[12px] font-semibold text-[#71717A] dark:text-[#8E8E98]">
              All plans
            </span>
          </div>

          {/* Free Header */}
          <div className="px-6 pt-5 pb-6 flex flex-col">
            <span className="text-[13px] font-bold text-[#111113] dark:text-white">Free</span>
            <div className="mt-2 flex items-baseline gap-1 font-display tabular-nums">
              <span className="text-[36px] font-bold tracking-[-0.035em] leading-none">
                {p.symbol}0
              </span>
              <span className="text-[12px] text-[#71717A]">/month</span>
            </div>
            <p className="mt-1.5 text-[12px] text-[#71717A] leading-snug">
              Everyday tracking with starter limits.
            </p>
          </div>

          {/* Individual Header — Highlighted Blue-Slate Gradient Card */}
          <div
            className="px-6 pt-5 pb-6 rounded-t-[24px] text-white flex flex-col shadow-[0_-10px_40px_rgba(30,58,95,0.22)]"
            style={{
              background: 'linear-gradient(180deg, #4F7296 0%, #37577A 100%)',
            }}
          >
            <div className="flex items-center justify-between gap-2">
              <span className="text-[13px] font-bold">Individual</span>
              <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-white/18 text-white">
                Popular
              </span>
            </div>
            <div className="mt-2 flex items-baseline gap-1 font-display tabular-nums">
              <span className="text-[36px] font-bold tracking-[-0.035em] leading-none">
                {fmt(indPrice, p)}
              </span>
              <span className="text-[12px] text-white/70">/month</span>
            </div>
            <p className="mt-1.5 text-[12px] text-white/80 leading-snug">
              Unlimited solo tracking, cloud sync &amp; trends.
            </p>
          </div>

          {/* Family Header */}
          <div className="px-6 pt-5 pb-6 flex flex-col">
            <span className="text-[13px] font-bold text-[#111113] dark:text-white">Family</span>
            <div className="mt-2 flex items-baseline gap-1 font-display tabular-nums">
              <span className="text-[36px] font-bold tracking-[-0.035em] leading-none">
                {fmt(famTotal, p)}
              </span>
              <span className="text-[12px] text-[#71717A]">/month</span>
            </div>
            <p className="mt-1.5 text-[12px] text-[#71717A] leading-snug">
              Up to {INCLUDED_FAMILY_SEATS} members · +{fmt(seatUnit, p)}/extra seat.
            </p>
            {/* Compact extra seat stepper */}
            <div className="mt-3 inline-flex items-center gap-2 self-start rounded-full bg-black/[0.045] dark:bg-white/[0.08] p-0.5">
              <button
                type="button"
                onClick={() => setExtraSeats((n) => Math.max(0, n - 1))}
                disabled={extraSeats === 0}
                aria-label="Remove extra seat"
                className="w-6 h-6 rounded-full bg-white dark:bg-[#1E1E28] inline-flex items-center justify-center disabled:opacity-40 cursor-pointer"
              >
                <Minus className="w-3 h-3" />
              </button>
              <span className="text-[11px] font-bold tabular-nums px-1">
                {totalSeats} seats
              </span>
              <button
                type="button"
                onClick={() => setExtraSeats((n) => Math.min(MAX_EXTRA_SEATS, n + 1))}
                disabled={extraSeats === MAX_EXTRA_SEATS}
                aria-label="Add extra seat"
                className="w-6 h-6 rounded-full bg-white dark:bg-[#1E1E28] inline-flex items-center justify-center disabled:opacity-40 cursor-pointer"
              >
                <Plus className="w-3 h-3" />
              </button>
            </div>
          </div>

          {/* Comparison rows */}
          {rows.map((row) => {
            const Icon = row.icon;
            return (
              <React.Fragment key={row.label}>
                <div className="py-3.5 pr-4 border-t border-black/[0.07] dark:border-white/[0.08] flex items-center gap-2.5 text-[13px] text-[#52525B] dark:text-[#B4B4BE]">
                  <Icon className="w-4 h-4 opacity-60 shrink-0" strokeWidth={1.8} />
                  <span>{row.label}</span>
                </div>
                <div className="px-6 py-3.5 border-t border-black/[0.07] dark:border-white/[0.08] flex items-center">
                  {renderCell(row.free)}
                </div>
                <div
                  className="px-6 py-3.5 border-t border-white/[0.14] flex items-center"
                  style={{
                    background: 'linear-gradient(180deg, #325072 0%, #243C5A 100%)',
                  }}
                >
                  {renderCell(row.pro, true)}
                </div>
                <div className="px-6 py-3.5 border-t border-black/[0.07] dark:border-white/[0.08] flex items-center">
                  {renderCell(row.family)}
                </div>
              </React.Fragment>
            );
          })}

          {/* CTA Footer Row */}
          <div className="pt-6 border-t border-black/[0.07] dark:border-white/[0.08]" />
          <div className="px-6 pt-6 pb-4 border-t border-black/[0.07] dark:border-white/[0.08]">
            <button
              type="button"
              onClick={() => onSelectPlan('free')}
              className={`h-10 px-5 rounded-full text-[13px] font-bold inline-flex items-center gap-1.5 cursor-pointer transition-all ${
                currentPlan === 'free'
                  ? 'bg-black/[0.06] dark:bg-white/[0.1] text-[#71717A]'
                  : 'bg-[#111113] dark:bg-white text-white dark:text-[#0A0A0C] hover:opacity-90'
              }`}
            >
              <span>{currentPlan === 'free' ? 'Current plan' : 'Use Free'}</span>
              {currentPlan !== 'free' && <ArrowRight className="w-3.5 h-3.5" />}
            </button>
          </div>
          <div
            className="px-6 pt-6 pb-6 rounded-b-[24px] shadow-[0_24px_50px_rgba(20,40,68,0.28)]"
            style={{
              background: 'linear-gradient(180deg, #213752 0%, #14243A 100%)',
            }}
          >
            <button
              type="button"
              onClick={() => onSelectPlan('pro')}
              className={`h-10 px-5 rounded-full text-[13px] font-bold inline-flex items-center gap-1.5 cursor-pointer transition-all ${
                currentPlan === 'pro'
                  ? 'bg-white/20 text-white'
                  : 'bg-white text-[#111113] hover:bg-white/92'
              }`}
            >
              <span>{currentPlan === 'pro' ? 'Current plan' : 'Choose Individual'}</span>
              {currentPlan !== 'pro' && <ArrowRight className="w-3.5 h-3.5" />}
            </button>
          </div>
          <div className="px-6 pt-6 pb-4 border-t border-black/[0.07] dark:border-white/[0.08] flex flex-col items-start gap-2">
            <button
              type="button"
              onClick={() => onSelectPlan('family')}
              className={`h-10 px-5 rounded-full text-[13px] font-bold inline-flex items-center gap-1.5 cursor-pointer transition-all ${
                currentPlan === 'family'
                  ? 'bg-[#FFB800]/20 text-[#B45309] dark:text-[#FFB800]'
                  : 'bg-[#111113] dark:bg-white text-white dark:text-[#0A0A0C] hover:opacity-90'
              }`}
            >
              <span>{currentPlan === 'family' ? 'Current plan' : 'Choose Family'}</span>
              {currentPlan !== 'family' && <ArrowRight className="w-3.5 h-3.5" />}
            </button>
            {currentPlan === 'family' && onOpenFamily && (
              <button
                type="button"
                onClick={onOpenFamily}
                className="text-[12px] font-semibold text-[#B45309] dark:text-[#FFB800] hover:underline cursor-pointer"
              >
                Manage family seats →
              </button>
            )}
          </div>
        </div>
      </section>

      {/* ── MOBILE: Matching Stacked Layout (Free strip + 2 Paid Choices) ── */}
      <div className="lg:hidden flex flex-col gap-4">
        {/* Highlighted Individual Paid Card (exact gradient look from reference!) */}
        <section
          className="rounded-[26px] p-6 text-white shadow-[0_20px_50px_rgba(20,40,68,0.28)]"
          style={{
            background: 'linear-gradient(165deg, #4F7296 0%, #2B4666 52%, #14243A 100%)',
          }}
        >
          <div className="flex items-center justify-between gap-2">
            <span className="text-[14px] font-bold">Individual</span>
            <span className="text-[10px] font-bold px-2.5 py-0.5 rounded-full bg-white/18">
              Popular
            </span>
          </div>
          <div className="mt-2.5 flex items-baseline gap-1 font-display tabular-nums">
            <span className="text-[40px] font-bold tracking-[-0.035em] leading-none">
              {fmt(indPrice, p)}
            </span>
            <span className="text-[13px] text-white/70">/month</span>
          </div>
          <p className="mt-1.5 text-[13px] text-white/80">
            Unlimited solo tracking, Google Drive backup &amp; trends.
          </p>

          <ul className="mt-5 divide-y divide-white/[0.14] text-[13px]">
            {rows.filter((r) => r.pro !== false).map((r) => (
              <li key={r.label} className="py-2.5 flex items-center justify-between gap-2">
                <span className="text-white/80">{r.label}</span>
                {renderCell(r.pro, true)}
              </li>
            ))}
          </ul>

          <button
            type="button"
            onClick={() => onSelectPlan('pro')}
            className="mt-5 w-full h-11 rounded-full bg-white text-[#111113] text-[14px] font-bold inline-flex items-center justify-center gap-1.5 cursor-pointer"
          >
            <span>{currentPlan === 'pro' ? 'Current plan' : 'Choose Individual'}</span>
            {currentPlan !== 'pro' && <ArrowRight className="w-4 h-4" />}
          </button>
        </section>

        {/* Family Paid Card (Spotify Family model + extra paid seats) */}
        <section className="rounded-[26px] p-6 bg-white dark:bg-[#111116] border border-black/[0.08] dark:border-white/[0.09]">
          <div className="flex items-center justify-between gap-2">
            <span className="text-[14px] font-bold text-[#111113] dark:text-white">Family</span>
            <span className="text-[10px] font-bold px-2.5 py-0.5 rounded-full bg-[#FFF6D6] text-[#B45309] dark:bg-[#2A220A] dark:text-[#FFB800]">
              {INCLUDED_FAMILY_SEATS} seats incl.
            </span>
          </div>
          <div className="mt-2.5 flex items-baseline gap-1 font-display tabular-nums">
            <span className="text-[40px] font-bold tracking-[-0.035em] leading-none text-[#111113] dark:text-white">
              {fmt(famTotal, p)}
            </span>
            <span className="text-[13px] text-[#71717A]">/month</span>
          </div>
          <p className="mt-1.5 text-[13px] text-[#71717A]">
            Shared ledger &amp; goals. Extra seats +{fmt(seatUnit, p)}/seat/mo.
          </p>

          {/* Extra seat selector */}
          <div className="mt-4 rounded-2xl bg-[#F7F7F5] dark:bg-[#181820] px-4 py-2.5 flex items-center justify-between">
            <span className="text-[12px] font-semibold">Total family seats</span>
            <div className="inline-flex items-center gap-2.5">
              <button
                type="button"
                onClick={() => setExtraSeats((n) => Math.max(0, n - 1))}
                disabled={extraSeats === 0}
                className="w-7 h-7 rounded-full bg-white dark:bg-[#262632] inline-flex items-center justify-center disabled:opacity-40 cursor-pointer"
                aria-label="Remove seat"
              >
                <Minus className="w-3.5 h-3.5" />
              </button>
              <span className="text-[14px] font-bold tabular-nums w-5 text-center">{totalSeats}</span>
              <button
                type="button"
                onClick={() => setExtraSeats((n) => Math.min(MAX_EXTRA_SEATS, n + 1))}
                disabled={extraSeats === MAX_EXTRA_SEATS}
                className="w-7 h-7 rounded-full bg-white dark:bg-[#262632] inline-flex items-center justify-center disabled:opacity-40 cursor-pointer"
                aria-label="Add seat"
              >
                <Plus className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>

          <ul className="mt-4 divide-y divide-black/[0.06] dark:divide-white/[0.08] text-[13px]">
            {rows.map((r) => (
              <li key={r.label} className="py-2.5 flex items-center justify-between gap-2">
                <span className="text-[#52525B] dark:text-[#A1A1AA]">{r.label}</span>
                {renderCell(r.family)}
              </li>
            ))}
          </ul>

          <button
            type="button"
            onClick={() => onSelectPlan('family')}
            className="mt-5 w-full h-11 rounded-full bg-[#111113] dark:bg-white text-white dark:text-[#0A0A0C] text-[14px] font-bold inline-flex items-center justify-center gap-1.5 cursor-pointer"
          >
            <span>{currentPlan === 'family' ? 'Current plan' : 'Choose Family'}</span>
            {currentPlan !== 'family' && <ArrowRight className="w-4 h-4" />}
          </button>
        </section>

        {/* Free tier compact summary strip */}
        <section className="rounded-[22px] p-5 bg-white dark:bg-[#111116] border border-black/[0.06] dark:border-white/[0.08] flex items-center justify-between gap-4">
          <div className="min-w-0">
            <p className="font-display text-[17px] font-bold">Free · {p.symbol}0</p>
            <p className="text-[12px] text-[#71717A] mt-0.5">
              50 entries/mo · 2 cards · 3 subscriptions · local backup
            </p>
          </div>
          <button
            type="button"
            onClick={() => onSelectPlan('free')}
            className="h-9 px-4 rounded-full bg-black/[0.06] dark:bg-white/[0.1] text-[12px] font-bold shrink-0 cursor-pointer"
          >
            {currentPlan === 'free' ? 'Active' : 'Use Free'}
          </button>
        </section>
      </div>

      {/* Honest preview disclosure */}
      <div className="rounded-[18px] bg-white dark:bg-[#111116] border border-black/[0.06] dark:border-white/[0.08] px-4 py-3 flex items-center gap-2.5 text-[12px] text-[#71717A] dark:text-[#9E9EA7]">
        <ShieldCheck className="w-4 h-4 text-emerald-500 shrink-0" />
        <span>
          Preview mode — switching plans activates features locally on this account with no real charge.
        </span>
      </div>
    </div>
  );
};
