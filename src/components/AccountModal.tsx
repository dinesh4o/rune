import React, {useEffect, useState} from 'react';
import {AnimatePresence, motion} from 'framer-motion';
import {ArrowLeft, Banknote, Check, CreditCard, Landmark, Trash2, Wallet} from 'lucide-react';
import {CURRENCIES} from '../data/categories';
import type {Account, AccountTheme, CurrencyCode, WorkspaceMode} from '../types';
import {CardVisual} from './CardVisual';
import {ModalSheet} from './ModalSheet';

interface AccountModalProps {
  open: boolean;
  onClose: () => void;
  currency: CurrencyCode;
  defaultWorkspace?: WorkspaceMode;
  initialAccount?: Account | null;
  onSave: (account: Omit<Account, 'id'>, existingId?: string) => void;
  onDelete?: (accountId: string) => void;
}

const KINDS: Array<{
  id: Account['kind'];
  title: string;
  desc: string;
  icon: React.ComponentType<{className?: string; strokeWidth?: number}>;
}> = [
  {id: 'Debit', title: 'Debit card', desc: 'Checking & daily bank spend', icon: CreditCard},
  {id: 'Credit', title: 'Credit card', desc: 'Track billing & monthly cap', icon: CreditCard},
  {id: 'Savings', title: 'Savings account', desc: 'Emergency funds & vaults', icon: Landmark},
  {id: 'Cash', title: 'Cash wallet', desc: 'Pocket cash & physical notes', icon: Banknote},
];

const THEMES: Array<{id: AccountTheme; label: string; bg: string}> = [
  {id: 'sky', label: 'Midnight', bg: 'linear-gradient(135deg,#0F172A,#1E293B)'},
  {id: 'peach', label: 'Bronze', bg: 'linear-gradient(135deg,#3A2A1A,#5C452C)'},
  {id: 'sage', label: 'Emerald', bg: 'linear-gradient(135deg,#0B2E26,#134E4A)'},
  {id: 'slate', label: 'Graphite', bg: 'linear-gradient(135deg,#27272A,#3F3F46)'},
  {id: 'ink', label: 'Obsidian', bg: 'linear-gradient(135deg,#09090B,#18181B)'},
];

const TOTAL_STEPS = 4;

export const AccountModal: React.FC<AccountModalProps> = ({
  open,
  onClose,
  currency,
  defaultWorkspace = 'personal',
  initialAccount,
  onSave,
  onDelete,
}) => {
  const isEditing = Boolean(initialAccount);
  const [step, setStep] = useState(1);
  const [direction, setDirection] = useState<1 | -1>(1);
  const [kind, setKind] = useState<Account['kind']>('Debit');
  const [name, setName] = useState('');
  const [network, setNetwork] = useState<Account['network']>('Visa');
  const [last4, setLast4] = useState('');
  const [openingBalance, setOpeningBalance] = useState('');
  const [monthlyLimit, setMonthlyLimit] = useState('');
  const [theme, setTheme] = useState<AccountTheme>('sky');
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    if (!open) return;
    setDirection(1);
    setConfirmDelete(false);
    setError('');
    if (initialAccount) {
      setStep(2);
      setKind(initialAccount.kind);
      setName(initialAccount.name);
      setNetwork(initialAccount.network === 'Cash' ? 'Visa' : initialAccount.network);
      setLast4(initialAccount.last4 === '0000' ? '' : initialAccount.last4);
      setOpeningBalance(String(initialAccount.openingBalance ?? 0));
      setMonthlyLimit(initialAccount.monthlyLimit ? String(initialAccount.monthlyLimit) : '');
      setTheme(initialAccount.theme);
    } else {
      setStep(1);
      setKind('Debit');
      setName('');
      setNetwork('Visa');
      setLast4('');
      setOpeningBalance('');
      setMonthlyLimit('');
      setTheme('sky');
    }
  }, [open, initialAccount]);

  const go = (next: number) => {
    setError('');
    setDirection(next >= step ? 1 : -1);
    setStep(next);
  };

  const handleNext = () => {
    if (step === 1) {
      if (kind === 'Cash' && !name) setName('Pocket Cash');
      go(2);
      return;
    }
    if (step === 2) {
      if (!name.trim()) {
        setError('Enter a card or wallet name.');
        return;
      }
      go(3);
      return;
    }
    if (step === 3) {
      const bal = openingBalance.trim() === '' ? 0 : Number(openingBalance);
      if (!Number.isFinite(bal)) {
        setError('Enter a valid balance amount.');
        return;
      }
      go(4);
      return;
    }
    handleFinish();
  };

  const handleFinish = () => {
    const bal = openingBalance.trim() === '' ? 0 : Number(openingBalance);
    const limitNum = monthlyLimit.trim() ? Number(monthlyLimit) : undefined;
    onSave(
      {
        name: name.trim() || `${kind} Account`,
        kind,
        network: kind === 'Cash' ? 'Cash' : network,
        last4: kind === 'Cash' ? '0000' : last4.replace(/\D/g, '').slice(-4).padStart(4, '0'),
        openingBalance: Math.round(bal * 100) / 100,
        theme,
        frozen: initialAccount?.frozen,
        monthlyLimit: limitNum && Number.isFinite(limitNum) && limitNum > 0 ? limitNum : undefined,
        workspace: initialAccount?.workspace ?? defaultWorkspace,
      },
      initialAccount?.id,
    );
    onClose();
  };

  const previewAccount: Account = {
    id: 'preview',
    name: name.trim() || (kind === 'Cash' ? 'Pocket Cash' : `My ${kind}`),
    kind,
    network: kind === 'Cash' ? 'Cash' : network,
    last4: kind === 'Cash' ? '0000' : (last4.replace(/\D/g, '').slice(-4) || '4242').padStart(4, '0'),
    openingBalance: Number(openingBalance) || 0,
    theme,
    monthlyLimit: Number(monthlyLimit) || undefined,
    workspace: defaultWorkspace,
  };

  const titles = [
    'What are you adding?',
    'Name & card details',
    'Starting balance',
    'Pick a card finish',
  ];

  return (
    <ModalSheet
      open={open}
      onClose={onClose}
      title={isEditing ? 'Edit card or wallet' : 'Add card or wallet'}
      maxWidthClass="max-w-[520px]"
    >
      <div className="flex flex-col gap-5">
        {/* Progress bar & Back */}
        <div className="flex items-center gap-3">
          {step > 1 ? (
            <button
              type="button"
              onClick={() => go(step - 1)}
              aria-label="Previous step"
              className="w-8 h-8 rounded-full bg-black/[0.05] dark:bg-white/[0.08] inline-flex items-center justify-center cursor-pointer shrink-0"
            >
              <ArrowLeft className="w-4 h-4" />
            </button>
          ) : (
            <span className="w-8 h-8 rounded-full bg-[#FFF6D6] dark:bg-[#2A220A] text-[#B45309] dark:text-[#FFB800] inline-flex items-center justify-center shrink-0">
              <Wallet className="w-4 h-4" />
            </span>
          )}

          <div className="flex-1 flex items-center gap-1.5">
            {Array.from({length: TOTAL_STEPS}).map((_, i) => (
              <div
                key={i}
                className="flex-1 h-1.5 rounded-full bg-black/[0.07] dark:bg-white/[0.1] overflow-hidden"
              >
                <motion.div
                  initial={false}
                  animate={{scaleX: i + 1 <= step ? 1 : 0}}
                  transition={{duration: 0.28, ease: [0.16, 1, 0.3, 1]}}
                  style={{transformOrigin: 'left'}}
                  className="w-full h-full bg-[#FFB800]"
                />
              </div>
            ))}
          </div>

          <span className="text-[11px] font-bold text-[#71717A] tabular-nums shrink-0">
            {step}/{TOTAL_STEPS}
          </span>
        </div>

        {/* Live card preview (always crisp & responsive) */}
        <div className="max-w-[300px] w-full mx-auto">
          <CardVisual
            account={previewAccount}
            balance={Number(openingBalance) || 0}
            currency={currency}
            hideBalances={false}
            compact
          />
        </div>

        {/* Animated step body */}
        <div className="min-h-[180px] flex flex-col">
          <h3 className="font-display text-[20px] font-bold tracking-[-0.025em] mb-3.5 text-center">
            {titles[step - 1]}
          </h3>

          <AnimatePresence mode="wait" initial={false} custom={direction}>
            <motion.div
              key={`acc-step-${step}`}
              custom={direction}
              initial={{opacity: 0, x: direction > 0 ? 24 : -24}}
              animate={{opacity: 1, x: 0}}
              exit={{opacity: 0, x: direction > 0 ? -24 : 24}}
              transition={{duration: 0.22, ease: [0.16, 1, 0.3, 1]}}
              className="flex flex-col gap-3"
            >
              {step === 1 && (
                <div className="grid grid-cols-2 gap-2.5">
                  {KINDS.map((item) => {
                    const Icon = item.icon;
                    const active = kind === item.id;
                    return (
                      <button
                        key={item.id}
                        type="button"
                        onClick={() => {
                          setKind(item.id);
                          setError('');
                        }}
                        className={`p-3.5 rounded-[20px] border text-left transition-all cursor-pointer flex flex-col gap-2 ${
                          active
                            ? 'bg-[#FFF6D6] dark:bg-[#2A220A] border-[#FFB800] text-[#111113] dark:text-white'
                            : 'bg-black/[0.03] dark:bg-white/[0.04] border-black/[0.06] dark:border-white/[0.08] hover:border-black/[0.14]'
                        }`}
                      >
                        <div className="flex items-center justify-between">
                          <Icon className={`w-5 h-5 ${active ? 'text-[#B45309] dark:text-[#FFB800]' : 'text-[#71717A]'}`} />
                          {active && <Check className="w-4 h-4 text-[#B45309] dark:text-[#FFB800]" strokeWidth={2.8} />}
                        </div>
                        <div>
                          <p className="text-[13px] font-bold">{item.title}</p>
                          <p className="text-[11px] text-[#71717A] dark:text-white/55 mt-0.5 leading-snug">
                            {item.desc}
                          </p>
                        </div>
                      </button>
                    );
                  })}
                </div>
              )}

              {step === 2 && (
                <>
                  <input
                    type="text"
                    value={name}
                    onChange={(e) => {
                      setName(e.target.value);
                      setError('');
                    }}
                    placeholder={kind === 'Cash' ? 'Pocket Cash' : 'HDFC Millennia, Chase Sapphire…'}
                    aria-label="Account name"
                    autoFocus
                    className="w-full h-12 px-4 rounded-2xl bg-black/[0.04] dark:bg-white/[0.07] border border-black/[0.08] dark:border-white/[0.1] focus:border-[#FFB800] text-[15px] focus:outline-none"
                  />

                  {kind !== 'Cash' && (
                    <div className="grid grid-cols-2 gap-3">
                      <div className="flex flex-col gap-1.5">
                        <span className="text-[11px] font-semibold text-[#71717A] px-1">Network</span>
                        <div className="grid grid-cols-2 p-1 rounded-2xl bg-black/[0.04] dark:bg-white/[0.07]">
                          {(['Visa', 'Mastercard'] as const).map((net) => (
                            <button
                              key={net}
                              type="button"
                              onClick={() => setNetwork(net)}
                              className={`h-9 rounded-xl text-xs font-bold transition-all cursor-pointer ${
                                network === net
                                  ? 'bg-[#111113] text-white dark:bg-[#FFB800] dark:text-[#0A0A0C]'
                                  : 'text-[#71717A]'
                              }`}
                            >
                              {net === 'Mastercard' ? 'Master' : net}
                            </button>
                          ))}
                        </div>
                      </div>

                      <div className="flex flex-col gap-1.5">
                        <span className="text-[11px] font-semibold text-[#71717A] px-1">Last 4 digits</span>
                        <input
                          type="text"
                          inputMode="numeric"
                          maxLength={4}
                          value={last4}
                          onChange={(e) => setLast4(e.target.value.replace(/\D/g, '').slice(0, 4))}
                          placeholder="4821"
                          className="w-full h-11 px-4 rounded-2xl bg-black/[0.04] dark:bg-white/[0.07] border border-black/[0.08] dark:border-white/[0.1] focus:border-[#FFB800] text-[15px] tabular-nums focus:outline-none"
                        />
                      </div>
                    </div>
                  )}
                </>
              )}

              {step === 3 && (
                <>
                  <div className="flex items-baseline justify-center gap-1 py-2 font-display font-bold tabular-nums">
                    <span className="text-[28px] text-[#71717A]">{CURRENCIES[currency].symbol}</span>
                    <input
                      type="number"
                      inputMode="decimal"
                      step="0.01"
                      value={openingBalance}
                      onChange={(e) => {
                        setOpeningBalance(e.target.value);
                        setError('');
                      }}
                      placeholder="0"
                      autoFocus
                      className="w-[180px] bg-transparent text-center text-[44px] leading-none focus:outline-none [appearance:textfield] [&::-webkit-outer-spin-button]:appearance-none [&::-webkit-inner-spin-button]:appearance-none"
                    />
                  </div>
                  <label className="block">
                    <span className="text-[11px] font-semibold text-[#71717A] px-1">
                      Monthly spending limit (optional)
                    </span>
                    <input
                      type="number"
                      inputMode="decimal"
                      value={monthlyLimit}
                      onChange={(e) => setMonthlyLimit(e.target.value)}
                      placeholder={`e.g. ${currency === 'INR' ? '25000' : '2000'}`}
                      className="mt-1.5 w-full h-11 px-4 rounded-2xl bg-black/[0.04] dark:bg-white/[0.07] border border-black/[0.08] dark:border-white/[0.1] focus:border-[#FFB800] text-sm tabular-nums focus:outline-none"
                    />
                  </label>
                </>
              )}

              {step === 4 && (
                <div className="grid grid-cols-5 gap-2.5 pt-2">
                  {THEMES.map((t) => {
                    const active = theme === t.id;
                    return (
                      <button
                        key={t.id}
                        type="button"
                        onClick={() => setTheme(t.id)}
                        className="flex flex-col items-center gap-1.5 cursor-pointer"
                      >
                        <span
                          className={`w-full aspect-[1.45/1] rounded-xl border border-white/15 inline-flex items-center justify-center transition-transform ${
                            active ? 'ring-2 ring-[#FFB800] ring-offset-2 ring-offset-white dark:ring-offset-[#0D0D12] scale-105' : ''
                          }`}
                          style={{background: t.bg}}
                        >
                          {active && <Check className="w-4 h-4 text-white" strokeWidth={2.8} />}
                        </span>
                        <span className={`text-[11px] font-semibold ${active ? 'text-[#111113] dark:text-white' : 'text-[#71717A]'}`}>
                          {t.label}
                        </span>
                      </button>
                    );
                  })}
                </div>
              )}
            </motion.div>
          </AnimatePresence>
        </div>

        {error && (
          <p className="text-xs font-semibold text-rose-500 text-center" role="alert">
            {error}
          </p>
        )}

        <motion.button
          type="button"
          whileTap={{scale: 0.97}}
          onClick={handleNext}
          className="w-full h-12 rounded-full bg-[#FFB800] hover:bg-[#FFC426] text-[#0A0A0C] text-[15px] font-bold cursor-pointer transition-colors"
        >
          {step === TOTAL_STEPS ? (isEditing ? 'Save changes' : 'Add card') : 'Continue'}
        </motion.button>

        {isEditing && initialAccount && onDelete && (
          <div className="pt-1 flex justify-center">
            {confirmDelete ? (
              <div className="w-full flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setConfirmDelete(false)}
                  className="flex-1 h-10 rounded-full bg-black/[0.06] dark:bg-white/[0.08] text-xs font-semibold cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  onClick={() => {
                    onDelete(initialAccount.id);
                    onClose();
                  }}
                  className="flex-1 h-10 rounded-full bg-rose-500 hover:bg-rose-600 text-white text-xs font-bold inline-flex items-center justify-center gap-1.5 cursor-pointer"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                  Confirm delete
                </button>
              </div>
            ) : (
              <button
                type="button"
                onClick={() => setConfirmDelete(true)}
                className="h-9 px-4 rounded-full text-xs font-semibold text-rose-500 hover:bg-rose-500/10 inline-flex items-center gap-1.5 cursor-pointer transition-colors"
              >
                <Trash2 className="w-3.5 h-3.5" />
                Delete card
              </button>
            )}
          </div>
        )}
      </div>
    </ModalSheet>
  );
};
