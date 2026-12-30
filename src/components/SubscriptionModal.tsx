import React, {useEffect, useMemo, useRef, useState} from 'react';
import {motion} from 'framer-motion';
import {Camera, Check, CreditCard, Trash2, Wallet, X} from 'lucide-react';
import {CATEGORIES, CURRENCIES, EXPENSE_CATEGORIES} from '../data/categories';
import type {Account, BillingCycle, CategoryId, CurrencyCode, Subscription} from '../types';
import {formatCurrency, getTodayISO, validateSubscriptionInput} from '../utils/finance';
import {CategoryIcon} from './CategoryIcon';
import {ModalSheet} from './ModalSheet';
import {ParallaxConnectorSheet, type ParallaxToolItem} from './ParallaxConnectorSheet';
import {ServiceLogo} from './ServiceLogo';

interface SubscriptionModalProps {
  open: boolean;
  onClose: () => void;
  accounts: Account[];
  accountBalances?: Record<string, number>;
  currency: CurrencyCode;
  initialSub?: Subscription | null;
  onSave: (sub: Omit<Subscription, 'id'>, existingId?: string) => void;
  onDelete?: (id: string) => void;
}

interface PresetService {
  id: string;
  name: string;
  amount: string;
  category: CategoryId;
  tone: NonNullable<Subscription['brandTone']>;
  subtitle: string;
  glowColor: string;
}

const PRESET_SERVICES: PresetService[] = [
  {
    id: 'spotify',
    name: 'Spotify',
    amount: '11.99',
    category: 'entertainment',
    tone: 'emerald',
    subtitle: 'Music & podcasts · monthly',
    glowColor: 'rgba(29, 185, 84, 0.5)',
  },
  {
    id: 'netflix',
    name: 'Netflix',
    amount: '15.49',
    category: 'entertainment',
    tone: 'rose',
    subtitle: 'Streaming · monthly',
    glowColor: 'rgba(229, 9, 20, 0.5)',
  },
  {
    id: 'icloud',
    name: 'iCloud+',
    amount: '2.99',
    category: 'software',
    tone: 'blue',
    subtitle: 'Cloud storage · monthly',
    glowColor: 'rgba(54, 147, 243, 0.5)',
  },
  {
    id: 'youtube',
    name: 'YouTube',
    amount: '13.99',
    category: 'entertainment',
    tone: 'rose',
    subtitle: 'Premium · ad-free video',
    glowColor: 'rgba(255, 0, 0, 0.45)',
  },
  {
    id: 'chatgpt',
    name: 'ChatGPT Plus',
    amount: '20.00',
    category: 'software',
    tone: 'emerald',
    subtitle: 'AI assistant · monthly',
    glowColor: 'rgba(13, 148, 136, 0.48)',
  },
  {
    id: 'figma',
    name: 'Figma',
    amount: '15.00',
    category: 'software',
    tone: 'ink',
    subtitle: 'Design tools · monthly',
    glowColor: 'rgba(242, 78, 30, 0.42)',
  },
  {
    id: 'notion',
    name: 'Notion',
    amount: '10.00',
    category: 'software',
    tone: 'ink',
    subtitle: 'Workspace · monthly',
    glowColor: 'rgba(148, 163, 184, 0.36)',
  },
  {
    id: 'amazon',
    name: 'Amazon Prime',
    amount: '139.00',
    category: 'shopping',
    tone: 'amber',
    subtitle: 'Delivery & video · yearly',
    glowColor: 'rgba(255, 153, 0, 0.48)',
  },
];

const AUTO_TONES: Array<NonNullable<Subscription['brandTone']>> = [
  'ink',
  'blue',
  'emerald',
  'amber',
  'violet',
  'rose',
];

function inferTone(name: string): NonNullable<Subscription['brandTone']> {
  let hash = 0;
  for (let i = 0; i < name.length; i += 1) {
    hash = (hash * 31 + name.charCodeAt(i)) | 0;
  }
  return AUTO_TONES[Math.abs(hash) % AUTO_TONES.length];
}

async function resizeLogoFileToDataUrl(file: File): Promise<string> {
  const objectUrl = URL.createObjectURL(file);
  try {
    const img = await new Promise<HTMLImageElement>((resolve, reject) => {
      const el = new Image();
      el.onload = () => resolve(el);
      el.onerror = reject;
      el.src = objectUrl;
    });
    const size = 128;
    const canvas = document.createElement('canvas');
    canvas.width = size;
    canvas.height = size;
    const ctx = canvas.getContext('2d');
    if (!ctx) throw new Error('Canvas unavailable');
    const minSide = Math.min(img.width, img.height);
    const sx = (img.width - minSide) / 2;
    const sy = (img.height - minSide) / 2;
    ctx.drawImage(img, sx, sy, minSide, minSide, 0, 0, size, size);
    return canvas.toDataURL('image/png', 0.9);
  } finally {
    URL.revokeObjectURL(objectUrl);
  }
}

export const SubscriptionModal: React.FC<SubscriptionModalProps> = ({
  open,
  onClose,
  accounts,
  accountBalances = {},
  currency,
  initialSub,
  onSave,
  onDelete,
}) => {
  const [mode, setMode] = useState<'picker' | 'form'>('picker');
  const [name, setName] = useState('');
  const [amount, setAmount] = useState('');
  const [cycle, setCycle] = useState<BillingCycle>('monthly');
  const [category, setCategory] = useState<CategoryId>('software');
  const [accountId, setAccountId] = useState(accounts[0]?.id ?? '');
  const [nextBillingDate, setNextBillingDate] = useState(getTodayISO());
  const [brandTone, setBrandTone] = useState<NonNullable<Subscription['brandTone']>>('ink');
  const [customLogoUrl, setCustomLogoUrl] = useState<string | undefined>(undefined);
  const [note, setNote] = useState('');
  const [error, setError] = useState('');
  const logoFileRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (!open) return;
    setError('');
    if (initialSub) {
      setMode('form');
      setName(initialSub.name);
      setAmount(String(initialSub.amount));
      setCycle(initialSub.cycle);
      setCategory(initialSub.category);
      setAccountId(
        accounts.some((a) => a.id === initialSub.accountId)
          ? initialSub.accountId
          : accounts[0]?.id ?? '',
      );
      setNextBillingDate(initialSub.nextBillingDate);
      setBrandTone(initialSub.brandTone ?? inferTone(initialSub.name));
      setCustomLogoUrl(initialSub.customLogoUrl);
      setNote(initialSub.note ?? '');
    } else {
      const firstActive = accounts.find((a) => !a.frozen) ?? accounts[0];
      setMode('picker');
      setName('');
      setAmount('');
      setCycle('monthly');
      setCategory('software');
      setAccountId(firstActive?.id ?? '');
      setNextBillingDate(getTodayISO());
      setBrandTone('ink');
      setCustomLogoUrl(undefined);
      setNote('');
    }
  }, [open, initialSub, accounts]);

  const pickerItems: ParallaxToolItem[] = useMemo(
    () =>
      PRESET_SERVICES.map((svc) => ({
        id: svc.id,
        name: svc.name,
        logoName: svc.name,
        subtitle: svc.subtitle,
        glowColor: svc.glowColor,
        actionLabel: 'Add',
      })),
    [],
  );

  const handleSelectPreset = (item: ParallaxToolItem) => {
    const preset = PRESET_SERVICES.find((s) => s.id === item.id);
    if (preset) {
      setName(preset.name);
      setAmount(preset.amount);
      setCategory(preset.category);
      setBrandTone(preset.tone);
      setCycle(preset.id === 'amazon' ? 'yearly' : 'monthly');
      setCustomLogoUrl(undefined);
    } else {
      setName(item.name);
    }
    setError('');
    setMode('form');
  };

  const handleLogoUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (!file.type.startsWith('image/')) {
      setError('Choose an image file (PNG, JPG, WebP, or SVG).');
      e.target.value = '';
      return;
    }
    try {
      const dataUrl = await resizeLogoFileToDataUrl(file);
      setCustomLogoUrl(dataUrl);
      setError('');
    } catch {
      setError('Could not read that image. Try another file.');
    } finally {
      e.target.value = '';
    }
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const validation = validateSubscriptionInput({name, amount, nextBillingDate});
    if (!validation.valid || validation.parsedAmount === undefined) {
      setError(validation.error ?? 'Please check the fields.');
      return;
    }
    const cleanName = name.trim();
    onSave(
      {
        name: cleanName,
        amount: validation.parsedAmount,
        cycle,
        category,
        accountId: accountId || accounts[0]?.id || '',
        nextBillingDate,
        status: initialSub?.status ?? 'active',
        brandInitial: cleanName.charAt(0).toUpperCase(),
        brandTone: initialSub ? brandTone : inferTone(cleanName),
        customLogoUrl,
        note: note.trim() || undefined,
      },
      initialSub?.id,
    );
    onClose();
  };

  if (open && mode === 'picker' && !initialSub) {
    return (
      <ParallaxConnectorSheet
        open={open}
        onClose={onClose}
        initialIndex={1}
        title="Track your subscriptions"
        description="Swipe through popular services to track renewals and reminders in one tap."
        items={pickerItems}
        listLimit={3}
        ctaLabel="Add Custom Subscription"
        onCtaClick={() => {
          setName('');
          setAmount('');
          setCustomLogoUrl(undefined);
          setMode('form');
        }}
        onItemAction={handleSelectPreset}
      />
    );
  }

  return (
    <ModalSheet
      open={open}
      onClose={onClose}
      title={initialSub ? 'Edit subscription' : 'Add subscription'}
    >
      <form onSubmit={handleSubmit} className="flex flex-col gap-5 pb-2" noValidate>
        {/* ── EDITORIAL CENTERED HERO: Real Uploadable Logo + Name + Big Price ── */}
        <div className="flex flex-col items-center text-center pt-1 pb-2">
          <div className="relative">
            <input
              ref={logoFileRef}
              type="file"
              accept="image/*"
              onChange={handleLogoUpload}
              className="hidden"
              aria-label="Upload subscription logo"
            />
            <button
              type="button"
              onClick={() => logoFileRef.current?.click()}
              aria-label="Upload custom logo"
              title="Tap to upload a custom logo"
              className="relative block rounded-[22px] cursor-pointer active:scale-95 transition-transform"
            >
              <ServiceLogo
                name={name || 'S'}
                size="xl"
                customLogoUrl={customLogoUrl}
                fallbackBg="#18181B"
                fallbackFg="#FFFFFF"
              />
              <span className="absolute -bottom-1 -right-1 w-6 h-6 rounded-full bg-[#FFB800] text-[#0A0A0C] ring-[3px] ring-white dark:ring-[#0D0D12] inline-flex items-center justify-center shadow-xs">
                <Camera className="w-3 h-3" strokeWidth={2.5} />
              </span>
            </button>
            {customLogoUrl && (
              <button
                type="button"
                onClick={() => setCustomLogoUrl(undefined)}
                aria-label="Remove custom logo"
                className="absolute -top-1.5 -right-1.5 w-5 h-5 rounded-full bg-[#111113] dark:bg-white text-white dark:text-[#0A0A0C] inline-flex items-center justify-center cursor-pointer shadow-xs"
              >
                <X className="w-3 h-3" strokeWidth={2.5} />
              </button>
            )}
          </div>

          <input
            type="text"
            value={name}
            onChange={(e) => {
              setName(e.target.value);
              setError('');
            }}
            placeholder="Service name"
            aria-label="Service name"
            className="mt-4 w-full max-w-[260px] bg-transparent text-center font-display text-[20px] font-bold tracking-[-0.02em] text-[#111113] dark:text-white placeholder:text-[#71717A]/60 focus:outline-none"
            autoFocus={!initialSub}
          />

          {/* Centered hero amount input (auto-sized so digits never clip!) */}
          <div className="mt-2 inline-flex items-baseline justify-center gap-1 font-display font-bold tabular-nums tracking-[-0.04em]">
            <span className="text-[26px] text-[#71717A] dark:text-white/45 leading-none">
              {CURRENCIES[currency].symbol}
            </span>
            <div className="inline-grid items-center justify-items-center">
              <span
                aria-hidden="true"
                className="col-start-1 row-start-1 invisible whitespace-pre text-[44px] leading-none px-1"
              >
                {amount || '0.00'}
              </span>
              <input
                type="number"
                inputMode="decimal"
                step="0.01"
                min="0"
                value={amount}
                onChange={(e) => {
                  setAmount(e.target.value);
                  setError('');
                }}
                placeholder="0.00"
                aria-label="Subscription price"
                className="col-start-1 row-start-1 w-full min-w-[2.4ch] bg-transparent text-center text-[44px] leading-none text-[#111113] dark:text-white placeholder:text-black/20 dark:placeholder:text-white/25 focus:outline-none tabular-nums [appearance:textfield] [&::-webkit-outer-spin-button]:appearance-none [&::-webkit-inner-spin-button]:appearance-none"
              />
            </div>
            <span className="text-[13px] font-semibold text-[#71717A] dark:text-white/45 ml-0.5">
              /{cycle === 'weekly' ? 'wk' : cycle === 'yearly' ? 'yr' : 'mo'}
            </span>
          </div>

          {/* Quick-tap real logos strip for instant matching */}
          {!initialSub && (
            <div className="mt-4 w-full flex items-center justify-start sm:justify-center gap-2 overflow-x-auto no-scrollbar py-0.5">
              {PRESET_SERVICES.map((svc) => {
                const active = name.toLowerCase() === svc.name.toLowerCase();
                return (
                  <motion.button
                    key={svc.id}
                    type="button"
                    whileTap={{scale: 0.9}}
                    onClick={() => {
                      setName(svc.name);
                      setAmount(svc.amount);
                      setCategory(svc.category);
                      setBrandTone(svc.tone);
                      setCycle(svc.id === 'amazon' ? 'yearly' : 'monthly');
                      setCustomLogoUrl(undefined);
                    }}
                    title={svc.name}
                    aria-label={svc.name}
                    className={`shrink-0 rounded-[14px] p-0.5 transition-all cursor-pointer ${
                      active ? 'ring-2 ring-[#FFB800]' : 'opacity-75 hover:opacity-100'
                    }`}
                  >
                    <ServiceLogo name={svc.name} size="md" />
                  </motion.button>
                );
              })}
            </div>
          )}
        </div>

        {/* ── GROUPED SETTINGS CARD (No cheap dropdowns!) ── */}
        <div className="rounded-[24px] bg-black/[0.035] dark:bg-white/[0.045] divide-y divide-black/[0.06] dark:divide-white/[0.07] overflow-hidden">
          {/* Cycle segmented pill */}
          <div className="px-4 py-3 flex items-center justify-between gap-3">
            <span className="text-[13px] font-semibold text-[#111113] dark:text-white shrink-0">
              Cycle
            </span>
            <div className="relative z-0 inline-flex p-0.5 rounded-full bg-black/[0.06] dark:bg-white/[0.08]">
              {(['weekly', 'monthly', 'yearly'] as const).map((opt) => {
                const active = cycle === opt;
                return (
                  <button
                    key={opt}
                    type="button"
                    onClick={() => setCycle(opt)}
                    className={`relative z-10 h-7 px-3 rounded-full text-[12px] font-semibold capitalize transition-colors cursor-pointer ${
                      active ? 'text-[#0A0A0C]' : 'text-[#71717A] dark:text-[#9E9EA7]'
                    }`}
                  >
                    {active && (
                      <motion.span
                        layoutId="sub-cycle-pill"
                        transition={{type: 'spring', stiffness: 460, damping: 32}}
                        className="absolute inset-0 rounded-full bg-[#FFB800]"
                      />
                    )}
                    <span className="relative z-10">{opt}</span>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Next renewal date */}
          <div className="px-4 py-3 flex items-center justify-between gap-3">
            <span className="text-[13px] font-semibold text-[#111113] dark:text-white shrink-0">
              Next bill
            </span>
            <input
              type="date"
              value={nextBillingDate}
              onChange={(e) => {
                setNextBillingDate(e.target.value);
                setError('');
              }}
              aria-label="Next billing date"
              className="bg-transparent text-right text-[13px] font-semibold tabular-nums dark:[color-scheme:dark] text-[#111113] dark:text-white focus:outline-none cursor-pointer"
            />
          </div>

          {/* Note inline */}
          <div className="px-4 py-3 flex items-center justify-between gap-3">
            <span className="text-[13px] font-semibold text-[#111113] dark:text-white shrink-0">
              Note
            </span>
            <input
              type="text"
              value={note}
              onChange={(e) => setNote(e.target.value)}
              placeholder="Optional"
              aria-label="Subscription note"
              className="min-w-0 flex-1 bg-transparent text-right text-[13px] font-medium text-[#111113] dark:text-white placeholder:text-[#71717A]/60 focus:outline-none"
            />
          </div>
        </div>

        {/* ── CLEAN CATEGORY PILLS ── */}
        <div>
          <p className="px-1 mb-2 text-[12px] font-semibold text-[#71717A] dark:text-[#8E8E98]">
            Category
          </p>
          <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar pb-0.5">
            {EXPENSE_CATEGORIES.map((cat) => {
              const active = category === cat;
              return (
                <button
                  key={cat}
                  type="button"
                  onClick={() => setCategory(cat)}
                  className={`shrink-0 h-9 pl-1.5 pr-3.5 rounded-full inline-flex items-center gap-1.5 text-[12px] font-semibold transition-all cursor-pointer ${
                    active
                      ? 'bg-[#111113] text-white dark:bg-white dark:text-[#0A0A0C]'
                      : 'bg-black/[0.045] dark:bg-white/[0.065] text-[#52525B] dark:text-[#D4D4D8]'
                  }`}
                >
                  <span className="scale-75 -mx-1 inline-flex">
                    <CategoryIcon category={cat} size="sm" />
                  </span>
                  <span>{CATEGORIES[cat].label}</span>
                </button>
              );
            })}
          </div>
        </div>

        {/* ── FIXED PAID FROM: Crisp Full-Width Dynamic Account Rows ── */}
        <div>
          <p className="px-1 mb-2 text-[12px] font-semibold text-[#71717A] dark:text-[#8E8E98]">
            Paid from
          </p>

          {accounts.length === 0 ? (
            <div className="rounded-[22px] bg-black/[0.035] dark:bg-white/[0.045] px-4 py-5 text-center text-[13px] text-[#71717A]">
              Add a card or wallet in Cards first.
            </div>
          ) : (
            <div className="rounded-[24px] bg-black/[0.035] dark:bg-white/[0.045] divide-y divide-black/[0.06] dark:divide-white/[0.07] overflow-hidden">
              {accounts.map((acc) => {
                const active = acc.id === accountId;
                const bal = accountBalances[acc.id];
                const isCash = acc.kind === 'Cash';
                return (
                  <button
                    key={acc.id}
                    type="button"
                    onClick={() => setAccountId(acc.id)}
                    className={`w-full px-4 py-3 flex items-center gap-3 text-left transition-colors cursor-pointer hover:bg-black/[0.03] dark:hover:bg-white/[0.04] ${
                      acc.frozen ? 'opacity-55' : ''
                    }`}
                  >
                    <span
                      className={`w-9 h-9 rounded-xl shrink-0 inline-flex items-center justify-center transition-colors ${
                        active
                          ? 'bg-[#FFB800] text-[#0A0A0C]'
                          : 'bg-black/[0.06] dark:bg-white/[0.08] text-[#111113] dark:text-white'
                      }`}
                    >
                      {isCash ? (
                        <Wallet className="w-4 h-4" />
                      ) : (
                        <CreditCard className="w-4 h-4" />
                      )}
                    </span>

                    <div className="min-w-0 flex-1">
                      <p className="text-[14px] font-semibold text-[#111113] dark:text-white truncate">
                        {acc.name}
                        {!isCash && acc.last4 !== '0000' && (
                          <span className="text-[#71717A] dark:text-white/50 font-medium">
                            {' '}
                            ·· {acc.last4}
                          </span>
                        )}
                      </p>
                      <p className="text-[11px] text-[#71717A] dark:text-[#8E8E98] tabular-nums">
                        {acc.frozen
                          ? `${acc.kind} · Frozen`
                          : bal !== undefined
                          ? `${acc.kind} · ${formatCurrency(bal, currency)}`
                          : acc.kind}
                      </p>
                    </div>

                    <span
                      className={`w-5 h-5 rounded-full shrink-0 inline-flex items-center justify-center transition-all ${
                        active
                          ? 'bg-[#FFB800] text-[#0A0A0C]'
                          : 'border border-black/15 dark:border-white/20'
                      }`}
                      aria-hidden="true"
                    >
                      {active && <Check className="w-3 h-3" strokeWidth={3} />}
                    </span>
                  </button>
                );
              })}
            </div>
          )}
        </div>

        {error && (
          <p className="text-xs font-semibold text-rose-500 text-center" role="alert">
            {error}
          </p>
        )}

        <div className="flex items-center gap-2.5 pt-1">
          {!initialSub && (
            <button
              type="button"
              onClick={() => setMode('picker')}
              className="h-12 px-4 rounded-full bg-black/[0.06] dark:bg-white/[0.08] text-xs font-semibold text-[#111113] dark:text-white cursor-pointer"
            >
              Browse
            </button>
          )}
          {initialSub && onDelete && (
            <button
              type="button"
              onClick={() => {
                onDelete(initialSub.id);
                onClose();
              }}
              className="h-12 w-12 shrink-0 rounded-full bg-rose-500/15 text-rose-500 inline-flex items-center justify-center cursor-pointer"
              aria-label="Delete subscription"
            >
              <Trash2 className="w-4 h-4" />
            </button>
          )}
          <motion.button
            type="submit"
            whileTap={{scale: 0.97}}
            className="flex-1 h-12 rounded-full bg-[#FFB800] hover:bg-[#FFC426] text-[#0A0A0C] text-[15px] font-bold transition-colors cursor-pointer"
          >
            {initialSub ? 'Save changes' : 'Add subscription'}
          </motion.button>
        </div>
      </form>
    </ModalSheet>
  );
};
