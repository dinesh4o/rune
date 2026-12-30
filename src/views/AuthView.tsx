import React, {useEffect, useState} from 'react';
import {AnimatePresence, motion} from 'framer-motion';
import {ChevronLeft, Eye, EyeOff, Loader2, Mail} from 'lucide-react';
import type {TabId} from '../types';
import {isSupabaseConfigured} from '../lib/supabase';
import {
  hasLocalOnboardingCompleted,
  sendPasswordReset,
  signInWithEmail,
  signInWithGoogle,
  signUpWithEmail,
} from '../services/supabaseSync';

type AuthMode = 'login' | 'signup' | 'forgot' | 'verify';

interface AuthViewProps {
  defaultEmail?: string;
  defaultName?: string;
  onAuthenticated: (payload: {
    name: string;
    email: string;
    isNew?: boolean;
    onboardingComplete?: boolean;
    emailVerified?: boolean;
  }) => void;
  onOpenLegal?: (tab: Extract<TabId, 'terms' | 'privacy' | 'help'>) => void;
}

const GoogleMark: React.FC = () => (
  <svg viewBox="0 0 24 24" className="w-[18px] h-[18px] shrink-0" aria-hidden="true">
    <path
      fill="#4285F4"
      d="M23.49 12.27c0-.79-.07-1.54-.2-2.27H12v4.51h6.47c-.29 1.48-1.14 2.73-2.4 3.58v2.98h3.88c2.27-2.09 3.54-5.17 3.54-8.8Z"
    />
    <path
      fill="#34A853"
      d="M12 24c3.24 0 5.95-1.08 7.93-2.91l-3.88-2.98c-1.08.72-2.45 1.15-4.05 1.15-3.12 0-5.77-2.11-6.71-4.96H1.29v3.08C3.26 21.3 7.31 24 12 24Z"
    />
    <path
      fill="#FBBC05"
      d="M5.29 14.3c-.24-.72-.38-1.49-.38-2.3s.14-1.58.38-2.3V6.62H1.29C.47 8.24 0 10.06 0 12s.47 3.76 1.29 5.38l4-3.08Z"
    />
    <path
      fill="#EA4335"
      d="M12 4.74c1.77 0 3.35.61 4.6 1.8l3.42-3.42C17.95 1.19 15.24 0 12 0 7.31 0 3.26 2.7 1.29 6.62l4 3.08c.94-2.85 3.59-4.96 6.71-4.96Z"
    />
  </svg>
);

export const AuthView: React.FC<AuthViewProps> = ({
  onAuthenticated,
}) => {
  const [mode, setMode] = useState<AuthMode>('login');
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [busy, setBusy] = useState(false);
  const [googleBusy, setGoogleBusy] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');

  useEffect(() => {
    const onOAuthError = (evt: Event) => {
      const detail = (evt as CustomEvent<string>).detail;
      setGoogleBusy(false);
      if (detail) setError(detail);
    };
    const onReturnToApp = () => {
      if (document.visibilityState === 'visible') {
        window.setTimeout(() => setGoogleBusy(false), 600);
      }
    };
    window.addEventListener('rune:oauth-error', onOAuthError);
    document.addEventListener('visibilitychange', onReturnToApp);
    window.addEventListener('focus', onReturnToApp);
    return () => {
      window.removeEventListener('rune:oauth-error', onOAuthError);
      document.removeEventListener('visibilitychange', onReturnToApp);
      window.removeEventListener('focus', onReturnToApp);
    };
  }, []);

  const handleGoogleSignIn = async () => {
    setError('');
    setNotice('');
    setGoogleBusy(true);
    try {
      const result = await signInWithGoogle();
      if (!result.ok) {
        setGoogleBusy(false);
        setError(result.error ?? 'Could not start Google sign-in.');
        return;
      }
      if (result.externalBrowser) {
        // Clear spinner gracefully so it never gets stuck if the user returns early
        window.setTimeout(() => setGoogleBusy(false), 1500);
        return;
      }
      // On web redirect, safety-clear after 8s if navigation was blocked
      window.setTimeout(() => setGoogleBusy(false), 8000);
    } catch (err) {
      setGoogleBusy(false);
      setError(err instanceof Error ? err.message : 'Could not start Google sign-in. Try again.');
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (busy || googleBusy) return;
    setError('');
    setNotice('');

    const cleanEmail = email.trim();
    if (!cleanEmail || !cleanEmail.includes('@')) {
      setError('Enter a valid email address.');
      return;
    }

    if (mode === 'forgot') {
      if (isSupabaseConfigured) {
        setBusy(true);
        const res = await sendPasswordReset(cleanEmail);
        setBusy(false);
        if (!res.ok) {
          setError(res.error ?? 'Could not send reset email.');
          return;
        }
      }
      setNotice('Reset link sent. Check your inbox to continue.');
      return;
    }

    if (mode === 'signup') {
      if (name.trim().length < 2) {
        setError('Enter your name.');
        return;
      }
      if (password.trim().length < 6) {
        setError('Password must be at least 6 characters.');
        return;
      }

      if (isSupabaseConfigured) {
        setBusy(true);
        const res = await signUpWithEmail(name.trim(), cleanEmail, password);
        setBusy(false);
        if (!res.ok) {
          setError(res.error ?? 'Could not create account.');
          return;
        }
        if (res.needsEmailConfirmation) {
          setMode('verify');
          return;
        }
      }

      onAuthenticated({
        name: name.trim(),
        email: cleanEmail,
        isNew: true,
        onboardingComplete: false,
        emailVerified: true,
      });
      return;
    }

    if (password.trim().length < 1) {
      setError('Enter your password.');
      return;
    }

    if (isSupabaseConfigured) {
      setBusy(true);
      const res = await signInWithEmail(cleanEmail, password);
      setBusy(false);
      if (!res.ok) {
        setError(res.error ?? 'Invalid email or password.');
        return;
      }
      const metaName =
        (typeof res.user?.user_metadata?.full_name === 'string' && res.user.user_metadata.full_name.trim()) ||
        (typeof res.user?.user_metadata?.name === 'string' && res.user.user_metadata.name.trim()) ||
        '';
      const inferredName = cleanEmail.split('@')[0].replace(/[._-]/g, ' ');
      const prettyName = inferredName
        .split(' ')
        .filter(Boolean)
        .map((s) => s[0].toUpperCase() + s.slice(1))
        .join(' ');
      const metaOnboarded = res.user?.user_metadata?.onboarding_complete;
      const doneOnboarding =
        metaOnboarded === true ||
        hasLocalOnboardingCompleted(res.user?.id, res.user?.email ?? cleanEmail);
      onAuthenticated({
        name: metaName || name.trim() || prettyName || 'You',
        email: res.user?.email ?? cleanEmail,
        isNew: !doneOnboarding,
        onboardingComplete: doneOnboarding,
        emailVerified: Boolean(res.user?.email_confirmed_at ?? true),
      });
      return;
    }

    const inferredName = cleanEmail.split('@')[0].replace(/[._-]/g, ' ');
    const prettyName = inferredName
      .split(' ')
      .filter(Boolean)
      .map((s) => s[0].toUpperCase() + s.slice(1))
      .join(' ');
    const doneLocal = hasLocalOnboardingCompleted(cleanEmail);

    onAuthenticated({
      name: name.trim() || prettyName || 'You',
      email: cleanEmail,
      isNew: !doneLocal,
      onboardingComplete: doneLocal,
      emailVerified: true,
    });
  };

  return (
    <div className="min-h-dvh w-full bg-[#F7F7F5] dark:bg-[#07070A] text-[#111113] dark:text-white flex flex-col px-6 pt-[max(1rem,env(safe-area-inset-top))] pb-[max(1.5rem,env(safe-area-inset-bottom))] relative overflow-y-auto overflow-x-clip">
      {/* Subtle top-horizon ambient amber glow */}
      <div
        aria-hidden="true"
        className="pointer-events-none fixed top-[-28px] left-1/2 -translate-x-1/2 w-[120vw] max-w-[540px] h-[190px] z-0"
        style={{
          background:
            'radial-gradient(ellipse 62% 72% at 50% 8%, rgba(255, 184, 0, 0.22) 0%, rgba(255, 184, 0, 0.06) 46%, transparent 76%)',
          filter: 'blur(24px)',
        }}
      />

      <div className="relative z-10 w-full max-w-[390px] mx-auto flex-1 flex flex-col justify-between">
        {/* Top bar (only shows back chevron on forgot / verify / signup) */}
        <header className="h-10 flex items-center">
          {mode !== 'login' && (
            <button
              type="button"
              onClick={() => {
                setMode('login');
                setError('');
                setNotice('');
              }}
              aria-label="Back to sign in"
              className="w-10 h-10 -ml-2 rounded-full inline-flex items-center justify-center text-[#111113] dark:text-white hover:bg-black/[0.06] dark:hover:bg-white/[0.1] transition-colors cursor-pointer"
            >
              <ChevronLeft className="w-6 h-6" strokeWidth={2} />
            </button>
          )}
        </header>

        {/* Centered clean mobile auth stage — scrolls smoothly above soft keyboard */}
        <div className="flex-1 flex flex-col justify-center py-4">
          <AnimatePresence mode="wait" initial={false}>
            {mode === 'verify' ? (
              <motion.div
                key="auth-verify"
                initial={{opacity: 0, y: 12}}
                animate={{opacity: 1, y: 0}}
                exit={{opacity: 0, y: -12}}
                transition={{duration: 0.24, ease: [0.16, 1, 0.3, 1]}}
                className="flex flex-col items-center text-center"
              >
                <span className="w-16 h-16 rounded-[22px] bg-[#FFB800]/16 text-[#B45309] dark:text-[#FFB800] inline-flex items-center justify-center mb-5">
                  <Mail className="w-8 h-8" strokeWidth={1.8} />
                </span>
                <h1 className="font-display text-[28px] font-bold tracking-[-0.03em] leading-tight">
                  Check your email
                </h1>
                <p className="mt-2 text-[14px] text-[#71717A] dark:text-white/55 max-w-[30ch] leading-relaxed">
                  Tap the confirmation link sent to{' '}
                  <strong className="text-[#111113] dark:text-white">{email}</strong>, then sign in below.
                </p>

                <motion.button
                  type="button"
                  whileTap={{scale: 0.97}}
                  onClick={() => {
                    setMode('login');
                    setError('');
                    setNotice('Confirmed? Sign in with your password.');
                  }}
                  className="mt-8 w-full h-[54px] rounded-full bg-[#111113] text-white dark:bg-[#FFB800] dark:text-[#0A0A0C] text-[15px] font-bold cursor-pointer transition-opacity hover:opacity-92"
                >
                  Back to sign in
                </motion.button>
              </motion.div>
            ) : (
              <motion.div
                key={`auth-${mode}`}
                initial={{opacity: 0, y: 12}}
                animate={{opacity: 1, y: 0}}
                exit={{opacity: 0, y: -12}}
                transition={{duration: 0.24, ease: [0.16, 1, 0.3, 1]}}
                className="flex flex-col"
              >
                {/* Official Rune app icon */}
                <div className="flex flex-col items-center text-center mb-6">
                  <div className="w-[72px] h-[72px] rounded-[20px] overflow-hidden shadow-[0_14px_34px_rgba(255,184,0,0.24)] flex items-center justify-center">
                    <img
                      src="/logo/rune-app-icon.png"
                      alt="rune"
                      className="w-full h-full object-contain"
                      draggable={false}
                    />
                  </div>
                  <h1 className="mt-4 font-display text-[30px] font-bold tracking-[-0.035em] leading-tight">
                    {mode === 'login'
                      ? 'Welcome back'
                      : mode === 'signup'
                      ? 'Create account'
                      : 'Reset password'}
                  </h1>
                  <p className="mt-1.5 text-[14px] text-[#71717A] dark:text-white/50">
                    {mode === 'login'
                      ? 'Sign in to rune.'
                      : mode === 'signup'
                      ? 'Start tracking in seconds.'
                      : 'We’ll send a reset link to your email.'}
                  </p>
                </div>

                {/* Minimal borderless native-feel inputs */}
                <form onSubmit={handleSubmit} className="flex flex-col gap-3" noValidate>
                  {mode === 'signup' && (
                    <input
                      type="text"
                      value={name}
                      onChange={(e) => setName(e.target.value)}
                      placeholder="Full name"
                      autoComplete="name"
                      aria-label="Full name"
                      className="w-full h-[52px] px-4 rounded-2xl bg-black/[0.045] dark:bg-white/[0.08] text-[15px] text-[#111113] dark:text-white placeholder:text-[#71717A]/70 focus:outline-none focus:ring-2 focus:ring-[#FFB800] transition-shadow"
                    />
                  )}

                  <input
                    type="email"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="Email address"
                    autoComplete="email"
                    aria-label="Email address"
                    className="w-full h-[52px] px-4 rounded-2xl bg-black/[0.045] dark:bg-white/[0.08] text-[15px] text-[#111113] dark:text-white placeholder:text-[#71717A]/70 focus:outline-none focus:ring-2 focus:ring-[#FFB800] transition-shadow"
                  />

                  {mode !== 'forgot' && (
                    <div className="relative">
                      <input
                        type={showPassword ? 'text' : 'password'}
                        value={password}
                        onChange={(e) => setPassword(e.target.value)}
                        placeholder="Password"
                        autoComplete={mode === 'signup' ? 'new-password' : 'current-password'}
                        aria-label="Password"
                        className="w-full h-[52px] pl-4 pr-12 rounded-2xl bg-black/[0.045] dark:bg-white/[0.08] text-[15px] text-[#111113] dark:text-white placeholder:text-[#71717A]/70 focus:outline-none focus:ring-2 focus:ring-[#FFB800] transition-shadow"
                      />
                      <button
                        type="button"
                        onClick={() => setShowPassword((v) => !v)}
                        aria-label={showPassword ? 'Hide password' : 'Show password'}
                        className="absolute right-2.5 top-1/2 -translate-y-1/2 w-9 h-9 rounded-full inline-flex items-center justify-center text-[#71717A] dark:text-white/50 hover:text-[#111113] dark:hover:text-white cursor-pointer"
                      >
                        {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                      </button>
                    </div>
                  )}

                  {mode === 'login' && (
                    <div className="flex justify-end px-1 -mt-0.5">
                      <button
                        type="button"
                        onClick={() => {
                          setMode('forgot');
                          setError('');
                          setNotice('');
                        }}
                        className="text-[12px] font-semibold text-[#71717A] dark:text-white/55 hover:text-[#111113] dark:hover:text-white cursor-pointer"
                      >
                        Forgot password?
                      </button>
                    </div>
                  )}

                  {error && (
                    <p className="text-[12px] font-semibold text-rose-500 text-center pt-0.5 leading-snug" role="alert">
                      {error}
                    </p>
                  )}

                  {notice && (
                    <p className="text-[12px] font-semibold text-emerald-600 dark:text-emerald-400 text-center pt-0.5" role="status">
                      {notice}
                    </p>
                  )}

                  <motion.button
                    type="submit"
                    disabled={busy || googleBusy}
                    whileTap={{scale: 0.97}}
                    className="mt-2 w-full h-[54px] rounded-full bg-[#111113] text-white dark:bg-[#FFB800] dark:text-[#0A0A0C] text-[15px] font-bold tracking-[-0.01em] cursor-pointer transition-opacity hover:opacity-92 disabled:opacity-60 inline-flex items-center justify-center gap-2"
                  >
                    {busy && <Loader2 className="w-4 h-4 animate-spin" />}
                    {mode === 'login'
                      ? 'Sign in'
                      : mode === 'signup'
                      ? 'Create account'
                      : 'Send reset link'}
                  </motion.button>
                </form>

                {/* Google OAuth button wired to Supabase */}
                {mode !== 'forgot' && (
                  <div className="mt-5">
                    <div className="flex items-center gap-3 mb-4">
                      <span className="flex-1 h-px bg-black/[0.08] dark:bg-white/[0.1]" />
                      <span className="text-[11px] font-semibold uppercase tracking-[0.08em] text-[#71717A] dark:text-white/40">
                        or
                      </span>
                      <span className="flex-1 h-px bg-black/[0.08] dark:bg-white/[0.1]" />
                    </div>

                    <motion.button
                      type="button"
                      disabled={busy || googleBusy}
                      whileTap={{scale: 0.97}}
                      onClick={handleGoogleSignIn}
                      className="w-full h-[52px] rounded-full bg-white dark:bg-white/[0.08] border border-black/[0.1] dark:border-white/[0.14] text-[#111113] dark:text-white text-[14px] font-semibold inline-flex items-center justify-center gap-2.5 shadow-[0_2px_10px_rgba(0,0,0,0.04)] dark:shadow-none hover:bg-black/[0.02] dark:hover:bg-white/[0.12] transition-colors cursor-pointer disabled:opacity-60"
                    >
                      {googleBusy ? (
                        <Loader2 className="w-4 h-4 animate-spin" />
                      ) : (
                        <GoogleMark />
                      )}
                      <span>Continue with Google</span>
                    </motion.button>
                  </div>
                )}
              </motion.div>
            )}
          </AnimatePresence>
        </div>

        {/* Bottom calm switch link */}
        <footer className="h-10 flex items-center justify-center">
          {mode !== 'forgot' && mode !== 'verify' && (
            <p className="text-[13px] text-[#71717A] dark:text-white/50">
              {mode === 'login' ? 'New here?' : 'Already have an account?'}{' '}
              <button
                type="button"
                onClick={() => {
                  setMode(mode === 'login' ? 'signup' : 'login');
                  setError('');
                  setNotice('');
                }}
                className="font-semibold text-[#111113] dark:text-white cursor-pointer hover:underline underline-offset-4"
              >
                {mode === 'login' ? 'Create account' : 'Sign in'}
              </button>
            </p>
          )}
        </footer>
      </div>
    </div>
  );
};
