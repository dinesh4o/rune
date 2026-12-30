import React, {useState} from 'react';
import {AnimatePresence, motion} from 'framer-motion';
import {ChevronDown, ChevronLeft, Check, Moon, Sun} from 'lucide-react';
import {CurrencyWheelSheet} from '../components/CurrencyWheelSheet';
import {ServiceLogo} from '../components/ServiceLogo';
import {CURRENCIES} from '../data/categories';
import type {CurrencyCode, WorkspaceMode} from '../types';

interface OnboardingViewProps {
  initialCurrency: CurrencyCode;
  initialBudget: number;
  initialWorkspace: WorkspaceMode;
  theme?: 'light' | 'dark';
  onToggleTheme?: () => void;
  onComplete: (patch: {
    currency: CurrencyCode;
    monthlyBudget: number;
    activeWorkspace: WorkspaceMode;
    renewalReminders: boolean;
    budgetAlerts: boolean;
  }) => void;
}

type StepNumber = 1 | 2 | 3 | 4 | 5 | 6;
const TOTAL_STEPS = 6;

function getBudgetPresets(currency: CurrencyCode): number[] {
  if (currency === 'INR') return [15000, 30000, 60000];
  if (currency === 'JPY') return [150000, 300000, 500000];
  return [1500, 3000, 5000];
}

export const OnboardingView: React.FC<OnboardingViewProps> = ({
  initialCurrency,
  initialBudget,
  initialWorkspace,
  theme = 'light',
  onToggleTheme,
  onComplete,
}) => {
  const [step, setStep] = useState<StepNumber>(1);
  const [direction, setDirection] = useState<1 | -1>(1);
  const [currency, setCurrency] = useState<CurrencyCode>(initialCurrency);
  const [currencyWheelOpen, setCurrencyWheelOpen] = useState(false);
  const [budget, setBudget] = useState(String(initialBudget));
  const [alertsEnabled, setAlertsEnabled] = useState(true);
  const [notifStatus, setNotifStatus] = useState<'idle' | 'granted' | 'denied'>('idle');
  const [backupEnabled, setBackupEnabled] = useState(false);

  const goTo = (next: StepNumber) => {
    setDirection(next >= step ? 1 : -1);
    setStep(next);
  };

  const finish = (enableAlerts: boolean) => {
    const parsedBudget = Math.max(100, Math.round(Number(budget) || initialBudget));
    onComplete({
      currency,
      monthlyBudget: parsedBudget,
      activeWorkspace: initialWorkspace,
      renewalReminders: enableAlerts,
      budgetAlerts: enableAlerts,
    });
  };

  const handleTurnOnNotifications = async () => {
    setAlertsEnabled(true);
    try {
      if (typeof Notification !== 'undefined') {
        if (Notification.permission === 'default') {
          const res = await Notification.requestPermission();
          setNotifStatus(res === 'granted' ? 'granted' : 'denied');
        } else {
          setNotifStatus(Notification.permission === 'granted' ? 'granted' : 'denied');
        }
      } else {
        setNotifStatus('granted');
      }
    } catch {
      // Optional browser permission
    }
    window.setTimeout(() => goTo(5), 220);
  };

  const slideVariants = {
    enter: (dir: number) => ({
      opacity: 0,
      x: dir > 0 ? 34 : -34,
      scale: 0.985,
    }),
    center: {
      opacity: 1,
      x: 0,
      scale: 1,
    },
    exit: (dir: number) => ({
      opacity: 0,
      x: dir > 0 ? -34 : 34,
      scale: 0.985,
    }),
  };

  const renderArtwork = (name: 'card' | 'bell' | 'rings', alt: string) => {
    const isBell = name === 'bell';
    return (
      <motion.div
        animate={
          isBell
            ? {y: [0, -8, 0], rotate: [-2.5, 2.5, -2.5]}
            : {y: [0, -9, 0]}
        }
        transition={{
          duration: isBell ? 4.4 : 4.8,
          repeat: Infinity,
          ease: 'easeInOut',
        }}
        className="relative w-[228px] h-[228px] sm:w-[264px] sm:h-[264px] flex items-center justify-center select-none pointer-events-none"
      >
        <img
          src={`/onboarding/${name}-light.jpg`}
          alt={alt}
          className="dark:hidden w-full h-full object-contain mix-blend-multiply"
          draggable={false}
        />
        <img
          src={`/onboarding/${name}-dark.jpg`}
          alt={alt}
          className="hidden dark:block w-full h-full object-contain mix-blend-screen"
          draggable={false}
        />
      </motion.div>
    );
  };

  const currencyMeta = CURRENCIES[currency];
  const presets = getBudgetPresets(currency);

  return (
    <div className="min-h-dvh w-full bg-[#F7F7F5] dark:bg-[#000000] text-[#111113] dark:text-white flex flex-col justify-between px-5 pt-[max(1rem,env(safe-area-inset-top))] pb-[max(1.5rem,env(safe-area-inset-bottom))] overflow-x-clip">
      <div className="w-full max-w-[420px] mx-auto flex-1 flex flex-col justify-between">
        {/* ── MINIMAL TOP BAR: Back < | Step dots | Live Theme Toggle ── */}
        <header className="h-11 grid grid-cols-[40px_1fr_40px] items-center shrink-0">
          <div className="flex items-center justify-start">
            {step > 1 && (
              <motion.button
                type="button"
                whileTap={{scale: 0.88}}
                onClick={() => goTo((step - 1) as StepNumber)}
                aria-label="Back"
                className="w-10 h-10 -ml-2 rounded-full inline-flex items-center justify-center text-[#111113] dark:text-white hover:bg-black/[0.06] dark:hover:bg-white/[0.1] transition-colors cursor-pointer"
              >
                <ChevronLeft className="w-6 h-6" strokeWidth={2} />
              </motion.button>
            )}
          </div>

          <div
            className="justify-self-center flex items-center gap-1.5"
            aria-label={`Step ${step} of ${TOTAL_STEPS}`}
          >
            {Array.from({length: TOTAL_STEPS}, (_, idx) => idx + 1).map((i) => (
              <span
                key={i}
                className={`h-1 rounded-full transition-all duration-300 ${
                  i === step
                    ? 'w-5 bg-[#111113] dark:bg-white'
                    : i < step
                    ? 'w-2 bg-black/45 dark:bg-white/55'
                    : 'w-1.5 bg-black/15 dark:bg-white/20'
                }`}
              />
            ))}
          </div>

          <div className="flex items-center justify-end">
            {onToggleTheme && (
              <button
                type="button"
                onClick={onToggleTheme}
                aria-label="Toggle theme"
                className="w-9 h-9 rounded-full inline-flex items-center justify-center text-[#71717A] dark:text-white/60 hover:bg-black/[0.06] dark:hover:bg-white/[0.1] transition-colors cursor-pointer"
              >
                {theme === 'dark' ? (
                  <Sun className="w-4 h-4 text-[#FFB800]" />
                ) : (
                  <Moon className="w-4 h-4" />
                )}
              </button>
            )}
          </div>
        </header>

        {/* ── 6-STEP FULL-BLEED ANIMATED ONBOARDING FLOW ── */}
        <AnimatePresence mode="wait" custom={direction} initial={false}>
          {/* Step 1: Welcome & Theme */}
          {step === 1 && (
            <motion.div
              key="ob-step-1"
              custom={direction}
              variants={slideVariants}
              initial="enter"
              animate="center"
              exit="exit"
              transition={{type: 'spring', stiffness: 320, damping: 32}}
              className="flex-1 flex flex-col justify-between pt-3"
            >
              <div className="flex-1 flex flex-col items-center justify-center text-center gap-2">
                {renderArtwork('rings', 'Interlocking iridescent chrome rings')}

                <h1 className="mt-4 font-display text-[32px] sm:text-[34px] font-bold tracking-[-0.035em] leading-[1.08] max-w-[14ch]">
                  Meet rune
                </h1>
                <p className="mt-1.5 text-[14px] leading-relaxed text-[#71717A] dark:text-white/55 max-w-[32ch]">
                  Log spending in seconds, track renewals, and keep everything calmly clear.
                </p>

                {onToggleTheme && (
                  <div className="mt-5 inline-flex p-1 rounded-full bg-black/[0.05] dark:bg-white/[0.1]">
                    {(['light', 'dark'] as const).map((mode) => {
                      const active = theme === mode;
                      return (
                        <button
                          key={mode}
                          type="button"
                          onClick={() => {
                            if (theme !== mode) onToggleTheme();
                          }}
                          className={`h-8 px-4 rounded-full text-[12px] font-semibold inline-flex items-center gap-1.5 capitalize transition-colors cursor-pointer ${
                            active
                              ? 'bg-white text-[#111113] shadow-xs dark:bg-white dark:text-[#0A0A0C]'
                              : 'text-[#71717A] dark:text-white/60'
                          }`}
                        >
                          {mode === 'light' ? (
                            <Sun className="w-3.5 h-3.5" />
                          ) : (
                            <Moon className="w-3.5 h-3.5" />
                          )}
                          {mode}
                        </button>
                      );
                    })}
                  </div>
                )}
              </div>

              <div className="pt-8 flex flex-col gap-3">
                <motion.button
                  type="button"
                  whileTap={{scale: 0.97}}
                  onClick={() => goTo(2)}
                  className="w-full h-[54px] rounded-full bg-[#111113] text-white dark:bg-white dark:text-[#0A0A0C] text-[15px] font-bold cursor-pointer"
                >
                  Get started
                </motion.button>
                <motion.button
                  type="button"
                  whileTap={{scale: 0.97}}
                  onClick={() => finish(false)}
                  className="w-full h-[54px] rounded-full bg-black/[0.06] text-[#111113] dark:bg-white/[0.14] dark:text-white text-[15px] font-semibold cursor-pointer"
                >
                  Skip setup
                </motion.button>
              </div>
            </motion.div>
          )}

          {/* Step 2: Currency (pops semicircular wheel!) */}
          {step === 2 && (
            <motion.div
              key="ob-step-2"
              custom={direction}
              variants={slideVariants}
              initial="enter"
              animate="center"
              exit="exit"
              transition={{type: 'spring', stiffness: 320, damping: 32}}
              className="flex-1 flex flex-col justify-between pt-3"
            >
              <div className="flex-1 flex flex-col items-center justify-center text-center gap-2">
                {renderArtwork('card', 'Iridescent chrome card')}

                <h1 className="mt-4 font-display text-[32px] sm:text-[34px] font-bold tracking-[-0.035em] leading-[1.08] max-w-[14ch]">
                  Pick your currency
                </h1>
                <p className="mt-1.5 text-[14px] leading-relaxed text-[#71717A] dark:text-white/55 max-w-[32ch]">
                  Spin the dial to choose how balances, budgets, and renewals appear.
                </p>

                <motion.button
                  type="button"
                  whileTap={{scale: 0.95}}
                  onClick={() => setCurrencyWheelOpen(true)}
                  className="mt-5 h-12 px-5 rounded-full bg-black/[0.055] dark:bg-white/[0.1] text-[#111113] dark:text-white inline-flex items-center gap-2.5 text-[15px] font-semibold cursor-pointer hover:bg-black/[0.09] dark:hover:bg-white/[0.15] transition-colors"
                >
                  <span className="font-display text-[17px] font-bold text-[#B45309] dark:text-[#FFB800]">
                    {currencyMeta.symbol}
                  </span>
                  <span>{currencyMeta.label}</span>
                  <span className="text-[12px] text-[#71717A] dark:text-white/50">{currency}</span>
                  <ChevronDown className="w-4 h-4 opacity-60" />
                </motion.button>
              </div>

              <div className="pt-8 flex flex-col gap-3">
                <motion.button
                  type="button"
                  whileTap={{scale: 0.97}}
                  onClick={() => goTo(3)}
                  className="w-full h-[54px] rounded-full bg-[#111113] text-white dark:bg-white dark:text-[#0A0A0C] text-[15px] font-bold cursor-pointer"
                >
                  Continue
                </motion.button>
                <motion.button
                  type="button"
                  whileTap={{scale: 0.97}}
                  onClick={() => goTo(3)}
                  className="w-full h-[54px] rounded-full bg-black/[0.06] text-[#111113] dark:bg-white/[0.14] dark:text-white text-[15px] font-semibold cursor-pointer"
                >
                  Skip for now
                </motion.button>
              </div>
            </motion.div>
          )}

          {/* Step 3: Monthly Budget */}
          {step === 3 && (
            <motion.div
              key="ob-step-3"
              custom={direction}
              variants={slideVariants}
              initial="enter"
              animate="center"
              exit="exit"
              transition={{type: 'spring', stiffness: 320, damping: 32}}
              className="flex-1 flex flex-col justify-between pt-3"
            >
              <div className="flex-1 flex flex-col items-center justify-center text-center gap-2">
                {renderArtwork('card', 'Iridescent chrome budget card')}

                <h1 className="mt-4 font-display text-[32px] sm:text-[34px] font-bold tracking-[-0.035em] leading-[1.08] max-w-[14ch]">
                  Set a monthly target
                </h1>
                <p className="mt-1.5 text-[14px] leading-relaxed text-[#71717A] dark:text-white/55 max-w-[32ch]">
                  A calm spending cap helps Trends show how you’re pacing this month.
                </p>

                {/* Auto-sized clean numeric input */}
                <div className="mt-5 inline-flex items-baseline justify-center gap-1 font-display font-bold tabular-nums tracking-[-0.04em]">
                  <span className="text-[24px] text-[#71717A] dark:text-white/50">
                    {currencyMeta.symbol}
                  </span>
                  <div className="inline-grid items-center justify-items-center">
                    <span
                      aria-hidden="true"
                      className="col-start-1 row-start-1 invisible whitespace-pre text-[40px] leading-none px-1"
                    >
                      {budget || '0'}
                    </span>
                    <input
                      type="number"
                      inputMode="numeric"
                      value={budget}
                      onChange={(e) => setBudget(e.target.value.slice(0, 9))}
                      aria-label="Monthly budget"
                      className="col-start-1 row-start-1 w-full min-w-[2.4ch] bg-transparent text-center text-[40px] leading-none text-[#111113] dark:text-white focus:outline-none tabular-nums [appearance:textfield] [&::-webkit-outer-spin-button]:appearance-none [&::-webkit-inner-spin-button]:appearance-none"
                    />
                  </div>
                </div>

                <div className="mt-3 flex items-center gap-2">
                  {presets.map((val) => {
                    const active = Number(budget) === val;
                    return (
                      <button
                        key={val}
                        type="button"
                        onClick={() => setBudget(String(val))}
                        className={`h-8 px-3.5 rounded-full text-[12px] font-semibold tabular-nums transition-colors cursor-pointer ${
                          active
                            ? 'bg-[#FFB800] text-[#0A0A0C]'
                            : 'bg-black/[0.05] dark:bg-white/[0.1] text-[#52525B] dark:text-white/75'
                        }`}
                      >
                        {currencyMeta.symbol}
                        {val.toLocaleString('en-US')}
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="pt-8 flex flex-col gap-3">
                <motion.button
                  type="button"
                  whileTap={{scale: 0.97}}
                  onClick={() => goTo(4)}
                  className="w-full h-[54px] rounded-full bg-[#111113] text-white dark:bg-white dark:text-[#0A0A0C] text-[15px] font-bold cursor-pointer"
                >
                  Continue
                </motion.button>
                <motion.button
                  type="button"
                  whileTap={{scale: 0.97}}
                  onClick={() => goTo(4)}
                  className="w-full h-[54px] rounded-full bg-black/[0.06] text-[#111113] dark:bg-white/[0.14] dark:text-white text-[15px] font-semibold cursor-pointer"
                >
                  Skip for now
                </motion.button>
              </div>
            </motion.div>
          )}

          {/* Step 4: Notifications Permission (exact match to uploaded reference!) */}
          {step === 4 && (
            <motion.div
              key="ob-step-4"
              custom={direction}
              variants={slideVariants}
              initial="enter"
              animate="center"
              exit="exit"
              transition={{type: 'spring', stiffness: 320, damping: 32}}
              className="flex-1 flex flex-col justify-between pt-3"
            >
              <div className="flex-1 flex flex-col items-center justify-center text-center gap-2">
                {renderArtwork('bell', 'Iridescent chrome notification bell')}

                <h1 className="mt-5 font-display text-[32px] sm:text-[34px] font-bold tracking-[-0.035em] leading-[1.08] max-w-[14ch]">
                  Keep up with your money
                </h1>
                <p className="mt-2 text-[14px] leading-relaxed text-[#71717A] dark:text-white/55 max-w-[33ch]">
                  Turn on notifications to track your spending activity, renewals, and monthly budgets.
                </p>

                {notifStatus === 'granted' && (
                  <span className="mt-2 h-6 px-3 rounded-full bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 text-[11px] font-semibold inline-flex items-center gap-1">
                    <Check className="w-3 h-3" strokeWidth={2.5} />
                    Enabled
                  </span>
                )}
              </div>

              <div className="pt-8 flex flex-col gap-3">
                <motion.button
                  type="button"
                  whileTap={{scale: 0.97}}
                  onClick={handleTurnOnNotifications}
                  className="w-full h-[54px] rounded-full bg-[#111113] text-white dark:bg-white dark:text-[#0A0A0C] text-[15px] font-bold cursor-pointer"
                >
                  Turn on notifications
                </motion.button>
                <motion.button
                  type="button"
                  whileTap={{scale: 0.97}}
                  onClick={() => {
                    setAlertsEnabled(false);
                    goTo(5);
                  }}
                  className="w-full h-[54px] rounded-full bg-black/[0.06] text-[#111113] dark:bg-white/[0.14] dark:text-white text-[15px] font-semibold cursor-pointer"
                >
                  Maybe later
                </motion.button>
              </div>
            </motion.div>
          )}

          {/* Step 5: Backup Preference */}
          {step === 5 && (
            <motion.div
              key="ob-step-5"
              custom={direction}
              variants={slideVariants}
              initial="enter"
              animate="center"
              exit="exit"
              transition={{type: 'spring', stiffness: 320, damping: 32}}
              className="flex-1 flex flex-col justify-between pt-3"
            >
              <div className="flex-1 flex flex-col items-center justify-center text-center gap-2">
                <div className="relative flex items-center justify-center">
                  {renderArtwork('rings', 'Backup protection rings')}
                  <div className="absolute -bottom-1 right-4 shadow-[0_10px_28px_rgba(0,0,0,0.16)] rounded-[14px]">
                    <ServiceLogo name="Google Drive" size="md" />
                  </div>
                </div>

                <h1 className="mt-5 font-display text-[32px] sm:text-[34px] font-bold tracking-[-0.035em] leading-[1.08] max-w-[14ch]">
                  Keep your ledger safe
                </h1>
                <p className="mt-2 text-[14px] leading-relaxed text-[#71717A] dark:text-white/55 max-w-[33ch]">
                  Data stays saved on this device. Connect Google Drive anytime from Settings for backups.
                </p>

                {backupEnabled && (
                  <span className="mt-2 h-6 px-3 rounded-full bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 text-[11px] font-semibold inline-flex items-center gap-1">
                    <Check className="w-3 h-3" strokeWidth={2.5} />
                    Backup reminder saved
                  </span>
                )}
              </div>

              <div className="pt-8 flex flex-col gap-3">
                <motion.button
                  type="button"
                  whileTap={{scale: 0.97}}
                  onClick={() => {
                    setBackupEnabled(true);
                    goTo(6);
                  }}
                  className="w-full h-[54px] rounded-full bg-[#111113] text-white dark:bg-white dark:text-[#0A0A0C] text-[15px] font-bold cursor-pointer"
                >
                  Remind me to back up
                </motion.button>
                <motion.button
                  type="button"
                  whileTap={{scale: 0.97}}
                  onClick={() => goTo(6)}
                  className="w-full h-[54px] rounded-full bg-black/[0.06] text-[#111113] dark:bg-white/[0.14] dark:text-white text-[15px] font-semibold cursor-pointer"
                >
                  Maybe later
                </motion.button>
              </div>
            </motion.div>
          )}

          {/* Step 6: All Set */}
          {step === 6 && (
            <motion.div
              key="ob-step-6"
              custom={direction}
              variants={slideVariants}
              initial="enter"
              animate="center"
              exit="exit"
              transition={{type: 'spring', stiffness: 320, damping: 32}}
              className="flex-1 flex flex-col justify-between pt-3"
            >
              <div className="flex-1 flex flex-col items-center justify-center text-center gap-2">
                {renderArtwork('rings', 'Interlocking iridescent chrome rings')}

                <h1 className="mt-5 font-display text-[32px] sm:text-[34px] font-bold tracking-[-0.035em] leading-[1.08] max-w-[14ch]">
                  You&apos;re all set
                </h1>
                <p className="mt-2 text-[14px] leading-relaxed text-[#71717A] dark:text-white/55 max-w-[33ch]">
                  Pull down from Home for your cards, lift up from the keypad to log spending, and invite family anytime.
                </p>
              </div>

              <div className="pt-8 flex flex-col gap-3">
                <motion.button
                  type="button"
                  whileTap={{scale: 0.97}}
                  onClick={() => finish(alertsEnabled)}
                  className="w-full h-[54px] rounded-full bg-[#FFB800] hover:bg-[#FFC426] text-[#0A0A0C] text-[15px] font-bold cursor-pointer transition-colors"
                >
                  Start tracking
                </motion.button>
                <motion.button
                  type="button"
                  whileTap={{scale: 0.97}}
                  onClick={() => goTo(5)}
                  className="w-full h-[54px] rounded-full bg-black/[0.06] text-[#111113] dark:bg-white/[0.14] dark:text-white text-[15px] font-semibold cursor-pointer"
                >
                  Back
                </motion.button>
              </div>
            </motion.div>
          )}
        </AnimatePresence>
      </div>

      <CurrencyWheelSheet
        open={currencyWheelOpen}
        value={currency}
        onClose={() => setCurrencyWheelOpen(false)}
        onSelect={setCurrency}
      />
    </div>
  );
};
