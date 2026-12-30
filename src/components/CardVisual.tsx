import React from 'react';
import {Snowflake, Wifi} from 'lucide-react';
import type {Account, CurrencyCode} from '../types';
import {formatCurrency} from '../utils/finance';

interface CardVisualProps {
  account: Account;
  balance: number;
  currency: CurrencyCode;
  hideBalances: boolean;
  compact?: boolean;
}

export const GLOSSY_CARD_STYLES: Record<
  Account['theme'],
  {base: string; chipGold: boolean}
> = {
  sky: {
    base: 'linear-gradient(135deg, #1E3A5F 0%, #0F1E33 48%, #070D17 100%)',
    chipGold: false,
  },
  peach: {
    base: 'linear-gradient(135deg, #4A3312 0%, #261B0B 48%, #0E0A05 100%)',
    chipGold: true,
  },
  sage: {
    base: 'linear-gradient(135deg, #143A2A 0%, #0C2118 50%, #060F0B 100%)',
    chipGold: false,
  },
  slate: {
    base: 'linear-gradient(135deg, #2B2D36 0%, #16171C 50%, #09090C 100%)',
    chipGold: false,
  },
  ink: {
    base: 'linear-gradient(135deg, #26262C 0%, #121216 48%, #050507 100%)',
    chipGold: true,
  },
};

const MetallicChip: React.FC<{id: string; gold?: boolean; compact?: boolean}> = ({
  id,
  gold = false,
  compact = false,
}) => (
  <svg
    viewBox="0 0 38 28"
    className={compact ? 'w-[30px] h-[22px]' : 'w-[36px] h-[27px]'}
    fill="none"
    aria-hidden="true"
  >
    <defs>
      <linearGradient id={id} x1="0" y1="0" x2="38" y2="28">
        <stop offset="0%" stopColor={gold ? '#FDE68A' : '#E4E4E7'} />
        <stop offset="50%" stopColor={gold ? '#D97706' : '#A1A1AA'} />
        <stop offset="100%" stopColor={gold ? '#FEF08A' : '#D4D4D8'} />
      </linearGradient>
    </defs>
    <rect
      x="0.75"
      y="0.75"
      width="36.5"
      height="26.5"
      rx="5.5"
      fill={`url(#${id})`}
      stroke="rgba(255,255,255,0.4)"
      strokeWidth="1"
    />
    <path
      d="M1 10.5h11M1 17.5h11M26 10.5h11M26 17.5h11M12 1v26M26 1v26M12 14h14"
      stroke="rgba(0,0,0,0.36)"
      strokeWidth="1.05"
    />
  </svg>
);

const CardNetworkMark: React.FC<{network: Account['network']}> = ({network}) => {
  if (network === 'Mastercard') {
    return (
      <span className="inline-flex items-center" aria-label="Mastercard">
        <span className="w-5 h-5 rounded-full bg-[#EB001B]/95" />
        <span className="w-5 h-5 -ml-2 rounded-full bg-[#F79E1B]/90" />
      </span>
    );
  }
  if (network === 'Cash') {
    return (
      <span className="text-[10px] font-bold tracking-[0.14em] uppercase text-white/60">
        CASH
      </span>
    );
  }
  return (
    <span className="font-display italic text-[17px] font-bold tracking-[-0.04em] text-white/90">
      VISA
    </span>
  );
};

export const CardVisual: React.FC<CardVisualProps> = ({
  account,
  balance,
  currency,
  hideBalances,
  compact = false,
}) => {
  const style = GLOSSY_CARD_STYLES[account.theme] ?? GLOSSY_CARD_STYLES.ink;
  const cardType =
    account.kind === 'Credit' ? 'CREDIT' : account.kind === 'Cash' ? 'WALLET' : 'DEBIT';
  const chipGradId = `cardChip-${account.id}-${compact ? 'sm' : 'lg'}`;

  return (
    <div
      style={{
        background: style.base,
        boxShadow:
          'inset 0 1px 0 rgba(255,255,255,0.42), inset 0 -1px 0 rgba(0,0,0,0.4), 0 16px 36px rgba(0,0,0,0.28)',
      }}
      className={`relative overflow-hidden border border-white/[0.18] text-white aspect-[1.586/1] ${
        compact ? 'rounded-[20px] p-4' : 'rounded-[24px] p-5 sm:p-6'
      } flex flex-col justify-between select-none transition-all duration-200 ${
        account.frozen ? 'opacity-65 grayscale-[0.45]' : ''
      }`}
    >
      {/* Glossy laminated glass highlight matching TopCardPullTray */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0"
        style={{
          background:
            'linear-gradient(122deg, rgba(255,255,255,0.25) 0%, rgba(255,255,255,0.06) 28%, transparent 46%, rgba(255,255,255,0.08) 78%, rgba(255,255,255,0.16) 100%)',
        }}
      />

      {/* Top row: EMV chip + contactless waves + type */}
      <div className="relative z-10 flex items-start justify-between gap-2">
        <div className="flex items-center gap-2">
          <MetallicChip id={chipGradId} gold={style.chipGold} compact={compact} />
          <Wifi
            className={`${compact ? 'w-3.5 h-3.5' : 'w-4 h-4'} text-white/55 rotate-90`}
            strokeWidth={2}
          />
        </div>
        <div className="flex items-center gap-1.5">
          {account.frozen && (
            <span className="h-5 px-2 rounded-full bg-sky-400/25 text-sky-200 text-[9px] font-bold uppercase tracking-[0.06em] inline-flex items-center gap-1">
              <Snowflake className="w-2.5 h-2.5" />
              Frozen
            </span>
          )}
          <span className="text-[10px] font-bold tracking-[0.16em] text-white/75 uppercase">
            {cardType}
          </span>
        </div>
      </div>

      {/* Masked card number */}
      <div className="relative z-10 mt-auto mb-1.5">
        <p
          className={`${
            compact ? 'text-[12px]' : 'text-[13px] sm:text-[14px]'
          } font-medium tracking-[0.16em] text-white/78 tabular-nums`}
        >
          {account.last4 !== '0000' ? `•••• •••• •••• ${account.last4}` : 'PERSONAL CASH'}
        </p>
      </div>

      {/* Bottom row: Name + balance + Visa/Mastercard/CASH mark */}
      <div className="relative z-10 flex items-end justify-between gap-2">
        <div className="min-w-0">
          <p
            className={`${
              compact ? 'text-[11px]' : 'text-[12px]'
            } font-medium text-white/60 truncate leading-tight`}
          >
            {account.name}
          </p>
          <p
            className={`font-display ${
              compact ? 'text-[16px]' : 'text-[19px] sm:text-[21px]'
            } font-bold tabular-nums tracking-[-0.02em] text-white leading-tight mt-0.5`}
          >
            {formatCurrency(balance, currency, {hide: hideBalances})}
          </p>
        </div>
        <CardNetworkMark network={account.network} />
      </div>
    </div>
  );
};
