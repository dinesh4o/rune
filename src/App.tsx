import {useCallback, useEffect, useMemo, useRef, useState} from 'react';
import {AnimatePresence, MotionConfig, motion, useMotionValue} from 'framer-motion';
import {WifiOff} from 'lucide-react';
import {createSeedState} from './data/seed';
import {usePWAInstall} from './hooks/usePWAInstall';
import type {
  Account,
  AppSettings,
  AppState,
  CategoryId,
  FamilyWorkspace,
  FeedbackEntry,
  NotificationPrefs,
  PlanTier,
  Subscription,
  TabId,
  Transaction,
  TransactionType,
  UserProfile,
  WorkspaceMode,
} from './types';
import {
  advanceBillingDate,
  computeAccountBalances,
  computeTotalBalance,
  getTodayISO,
} from './utils/finance';
import {resolveTransactionMember} from './utils/familyHelpers';
import {FONT_SCALE_PX, clearAppState, loadAppState, purgeLegacySeedData, saveAppState} from './utils/storage';
import {supabase} from './lib/supabase';
import {
  deleteCloudRow,
  deriveProfileFromUser,
  fetchCloudState,
  handleOAuthCallbackUrl,
  hasLocalOnboardingCompleted,
  markCloudOnboardingComplete,
  markLocalOnboardingCompleted,
  pushCloudSnapshot,
  signOutSupabase,
} from './services/supabaseSync';
import {AccountModal} from './components/AccountModal';
import {CloudBackupSheet} from './components/CloudBackupSheet';
import {FounderConsoleSheet, isFounderEmail} from './components/FounderConsoleSheet';
import {DesktopSidebar, MobileBottomDock} from './components/Navigation';
import {ProfileMenuSheet} from './components/ProfileMenuSheet';
import {SplashScreen} from './components/SplashScreen';
import {SubscriptionModal} from './components/SubscriptionModal';
import {TopCardPullTray, CARD_TRAY_HEIGHT} from './components/TopCardPullTray';
import {TransactionDetailSheet} from './components/TransactionDetailSheet';
import {TransactionModal} from './components/TransactionModal';
import {UpdateBanner} from './components/UpdateBanner';
import {resolveSwipeGlow} from './utils/swipeThemes';
import {ActivityView} from './views/ActivityView';
import {AuthView} from './views/AuthView';
import {CardsView} from './views/CardsView';
import {FamilyView} from './views/FamilyView';
import {HomeView} from './views/HomeView';
import {InsightsView} from './views/InsightsView';
import {OnboardingView} from './views/OnboardingView';
import {PlansView} from './views/PlansView';
import {ReferView} from './views/ReferView';
import {SettingsView} from './views/SettingsView';
import {SubscriptionsView} from './views/SubscriptionsView';
import {SupportLegalView} from './views/SupportLegalView';

function makeId(prefix: string): string {
  return `${prefix}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`;
}

export default function App() {
  const [state, setState] = useState<AppState>(() => loadAppState());
  const [showSplash, setShowSplash] = useState(true);
  const [preAuthLegal, setPreAuthLegal] = useState<Extract<TabId, 'terms' | 'privacy' | 'help'> | null>(null);
  const [activeTab, setActiveTab] = useState<TabId>('home');
  const [isOnline, setIsOnline] = useState(typeof navigator !== 'undefined' ? navigator.onLine : true);
  const [toast, setToast] = useState<string | null>(null);

  // Modals & sheets
  const [txModalOpen, setTxModalOpen] = useState(false);
  const [txDefaultType, setTxDefaultType] = useState<TransactionType>('expense');
  const [txDefaultAccountId, setTxDefaultAccountId] = useState<string | undefined>(undefined);
  const [editingTx, setEditingTx] = useState<Transaction | null>(null);

  const [subModalOpen, setSubModalOpen] = useState(false);
  const [editingSub, setEditingSub] = useState<Subscription | null>(null);

  const [accountModalOpen, setAccountModalOpen] = useState(false);
  const [editingAccount, setEditingAccount] = useState<Account | null>(null);
  const [menuOpen, setMenuOpen] = useState(false);
  const [cloudBackupOpen, setCloudBackupOpen] = useState(false);
  const [founderOpen, setFounderOpen] = useState(false);
  const [cardTrayOpen, setCardTrayOpen] = useState(false);
  const [selectedTx, setSelectedTx] = useState<Transaction | null>(null);
  const [selectedTxJustAdded, setSelectedTxJustAdded] = useState(false);
  const [detailGlow, setDetailGlow] = useState(() => resolveSwipeGlow(undefined));
  const [supabaseUserId, setSupabaseUserId] = useState<string | null>(null);
  const cloudReadyRef = useRef(false);
  const cardTrayY = useMotionValue(-CARD_TRAY_HEIGHT);

  const pwa = usePWAInstall();

  const notify = useCallback((message: string) => {
    setToast(message);
  }, []);

  // Hydrate Supabase auth session & listen for OAuth redirects / sign-in / sign-out
  useEffect(() => {
    if (!supabase) return;
    let active = true;

    const applySessionUser = async (userId: string | null, sessionUser?: Parameters<typeof deriveProfileFromUser>[0]) => {
      if (!active) return;
      setSupabaseUserId(userId);
      if (!userId || !sessionUser) {
        cloudReadyRef.current = false;
        return;
      }

      setState((prev) => ({
        ...prev,
        profile: deriveProfileFromUser(sessionUser, prev.profile),
        settings: {
          ...prev.settings,
          userName: deriveProfileFromUser(sessionUser, prev.profile).name,
        },
      }));

      const cloud = await fetchCloudState(userId);
      if (!active) return;
      cloudReadyRef.current = cloud.schemaReady;
      if (cloud.schemaReady && cloud.patch) {
        if (cloud.patch.profile?.onboardingComplete === true) {
          markLocalOnboardingCompleted(userId, sessionUser.email);
        }
        setState((prev) => ({
          ...prev,
          ...cloud.patch,
          profile: cloud.patch?.profile ? {...prev.profile, ...cloud.patch.profile, signedIn: true} : prev.profile,
          settings: cloud.patch?.settings ? {...prev.settings, ...cloud.patch.settings} : prev.settings,
        }));
      }
    };

    supabase.auth.getSession().then(({data}) => {
      const user = data.session?.user ?? null;
      if (user) {
        void applySessionUser(user.id, user);
      }
    });

    const {data: sub} = supabase.auth.onAuthStateChange((event, session) => {
      const user = session?.user ?? null;
      if (event === 'SIGNED_OUT') {
        setSupabaseUserId(null);
        cloudReadyRef.current = false;
        return;
      }
      if (user && (event === 'SIGNED_IN' || event === 'TOKEN_REFRESHED' || event === 'INITIAL_SESSION')) {
        void applySessionUser(user.id, user);
      }
    });

    // Process native Android deep-link OAuth callbacks (both warm resume and cold start)
    const processOAuthUrl = async (rawUrl: string | null | undefined) => {
      if (!rawUrl || !active) return;
      const win = window as Window & {__runePendingAuthUrl?: string | null};
      if (win.__runePendingAuthUrl === rawUrl) {
        win.__runePendingAuthUrl = null;
      }
      const res = await handleOAuthCallbackUrl(rawUrl);
      if (!active || res.ignored) return;
      if (!res.ok && res.error) {
        notify(res.error);
        window.dispatchEvent(new CustomEvent('rune:oauth-error', {detail: res.error}));
      }
    };

    const onOAuthCallback = (evt: Event) => {
      const detail = (evt as CustomEvent<string>).detail;
      void processOAuthUrl(detail);
    };

    window.addEventListener('rune:oauth-callback', onOAuthCallback);

    const runeWin = window as Window & {
      __runePendingAuthUrl?: string | null;
      RuneNative?: {consumePendingAuthUrl?: () => string | null};
    };
    const pendingFromJs = runeWin.__runePendingAuthUrl;
    const pendingFromNative = runeWin.RuneNative?.consumePendingAuthUrl?.() ?? null;
    if (pendingFromJs) void processOAuthUrl(pendingFromJs);
    if (pendingFromNative && pendingFromNative !== pendingFromJs) {
      void processOAuthUrl(pendingFromNative);
    }

    return () => {
      active = false;
      window.removeEventListener('rune:oauth-callback', onOAuthCallback);
      sub.subscription.unsubscribe();
    };
  }, []);

  // Debounced background push to Supabase when signed in & schema is ready
  useEffect(() => {
    if (!supabaseUserId || !cloudReadyRef.current || !state.profile.signedIn) return;
    const timer = window.setTimeout(() => {
      void pushCloudSnapshot(supabaseUserId, state);
    }, 900);
    return () => window.clearTimeout(timer);
  }, [supabaseUserId, state]);

  useEffect(() => {
    if (!toast) return;
    const t = window.setTimeout(() => setToast(null), 2600);
    return () => window.clearTimeout(t);
  }, [toast]);

  // Persist to localStorage & sync dark mode class + font scale + theme-color meta + Android system bars
  useEffect(() => {
    saveAppState(state);
    const isDark = state.settings.theme === 'dark';
    const fontScale = state.settings.fontScale ?? 'md';
    document.documentElement.classList.toggle('dark', isDark);
    document.documentElement.style.fontSize = FONT_SCALE_PX[fontScale] ?? '16px';
    try {
      localStorage.setItem('rune-theme', state.settings.theme);
      localStorage.setItem('rune-font-scale', fontScale);
    } catch {
      // Ignore storage errors
    }
    const meta = document.querySelector('meta[name="theme-color"]');
    if (meta) {
      meta.setAttribute('content', isDark ? '#07070A' : '#F7F7F5');
    }
    try {
      (window as Window & {RuneNative?: {setSystemBarsTheme?: (dark: boolean) => void}}).RuneNative?.setSystemBarsTheme?.(isDark);
    } catch {
      // Web browser fallback
    }
  }, [state]);

  // Online/offline detection
  useEffect(() => {
    const onOnline = () => setIsOnline(true);
    const onOffline = () => setIsOnline(false);
    window.addEventListener('online', onOnline);
    window.addEventListener('offline', onOffline);
    return () => {
      window.removeEventListener('online', onOnline);
      window.removeEventListener('offline', onOffline);
    };
  }, []);

  // Desktop quick shortcuts ('n' for new entry, Ctrl/Cmd+Shift+F for Founder Console)
  useEffect(() => {
    if (!state.profile.signedIn || !state.profile.onboardingComplete) return;
    const onKey = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.shiftKey && e.key.toLowerCase() === 'f') {
        if (isFounderEmail(state.profile.email)) {
          e.preventDefault();
          setFounderOpen((v) => !v);
        }
        return;
      }
      if (e.metaKey || e.ctrlKey || e.altKey) return;
      const tag = (e.target as HTMLElement | null)?.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return;
      if (e.key === 'n' && !txModalOpen && !subModalOpen && !accountModalOpen && !menuOpen && !founderOpen) {
        e.preventDefault();
        setEditingTx(null);
        setTxDefaultType('expense');
        setTxDefaultAccountId(undefined);
        setTxModalOpen(true);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [state.profile.signedIn, state.profile.onboardingComplete, state.profile.email, txModalOpen, subModalOpen, accountModalOpen, menuOpen, founderOpen]);

  const workspace = state.settings.activeWorkspace;
  const hasFamilyPlan = state.profile.plan === 'family';

  // Workspace isolation — when on the paid Family plan, shared spending from ALL
  // family members automatically appears inside Home Recent & History transactions!
  const ownTransactions = useMemo(
    () =>
      state.transactions.filter(
        (t) => !t.workspace || t.workspace === 'personal',
      ),
    [state.transactions],
  );

  const visibleTransactions = useMemo(() => {
    if (hasFamilyPlan) {
      // One shared ledger — every member's transactions show everywhere automatically
      return state.transactions;
    }
    if (workspace === 'family') {
      return state.transactions.filter((t) => t.workspace === 'family' || t.sharedWithFamily === true);
    }
    return ownTransactions;
  }, [state.transactions, workspace, hasFamilyPlan, ownTransactions]);

  const visibleSubscriptions = useMemo(() => {
    if (workspace === 'family') {
      return state.subscriptions.filter((s) => s.sharedWithFamily === true);
    }
    return state.subscriptions;
  }, [state.subscriptions, workspace]);

  const visibleAccounts = useMemo(() => {
    if (workspace === 'family') {
      const fam = state.accounts.filter((a) => a.workspace === 'family');
      return fam.length > 0 ? fam : state.accounts;
    }
    return state.accounts.filter((a) => !a.workspace || a.workspace === 'personal');
  }, [state.accounts, workspace]);

  const accountBalances = useMemo(
    () => computeAccountBalances(state.accounts, state.transactions),
    [state.accounts, state.transactions],
  );
  const totalBalance = useMemo(
    () =>
      computeTotalBalance(
        visibleAccounts,
        workspace === 'family' ? visibleTransactions : ownTransactions,
      ),
    [visibleAccounts, workspace, visibleTransactions, ownTransactions],
  );

  const openAddTransaction = useCallback((type: TransactionType = 'expense', accountId?: string) => {
    setEditingTx(null);
    setTxDefaultType(type);
    setTxDefaultAccountId(accountId);
    setTxModalOpen(true);
  }, []);

  const openEditTransaction = useCallback((tx: Transaction) => {
    setEditingTx(tx);
    setTxDefaultType(tx.type);
    setTxDefaultAccountId(tx.accountId);
    setTxModalOpen(true);
  }, []);

  const openTransactionDetail = useCallback(
    (tx: Transaction, justAdded = false) => {
      setDetailGlow(resolveSwipeGlow(state.settings.swipeGlow ?? 'random'));
      setSelectedTxJustAdded(justAdded);
      setSelectedTx(tx);
    },
    [state.settings.swipeGlow],
  );

  const handleDuplicateTransaction = useCallback(
    (tx: Transaction) => {
      const now = new Date();
      const time = `${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}`;
      const copy: Transaction = {
        ...tx,
        id: makeId('tx'),
        date: getTodayISO(now),
        time,
        subscriptionId: undefined,
      };
      setState((prev) => ({
        ...prev,
        transactions: [copy, ...prev.transactions],
      }));
      setSelectedTx(copy);
      notify(`Repeated ${tx.title}`);
    },
    [notify],
  );

  const handleToggleTxSplit = useCallback(
    (tx: Transaction) => {
      const nextSplit = !tx.split;
      setState((prev) => ({
        ...prev,
        transactions: prev.transactions.map((t) =>
          t.id === tx.id ? {...t, split: nextSplit || undefined} : t,
        ),
      }));
      setSelectedTx((cur) => (cur?.id === tx.id ? {...cur, split: nextSplit || undefined} : cur));
      notify(nextSplit ? 'Marked as 50/50 split bill' : 'Split removed');
    },
    [notify],
  );

  const handleToggleTxFamily = useCallback(
    (tx: Transaction) => {
      const isCurrentlyFamily = Boolean(tx.sharedWithFamily || tx.workspace === 'family');
      const nextFamily = !isCurrentlyFamily;
      setState((prev) => ({
        ...prev,
        transactions: prev.transactions.map((t) =>
          t.id === tx.id
            ? {
                ...t,
                sharedWithFamily: nextFamily,
                workspace: nextFamily ? 'family' : 'personal',
              }
            : t,
        ),
      }));
      setSelectedTx((cur) =>
        cur?.id === tx.id
          ? {...cur, sharedWithFamily: nextFamily, workspace: nextFamily ? 'family' : 'personal'}
          : cur,
      );
      notify(nextFamily ? 'Shared with family' : 'Moved to personal');
    },
    [notify],
  );

  const handleSaveTransaction = useCallback(
    (payload: Omit<Transaction, 'id'>, existingId?: string) => {
      if (!existingId && state.profile.plan === 'free') {
        const monthPrefix = payload.date.slice(0, 7);
        const monthlyCount = state.transactions.filter((t) => t.date.startsWith(monthPrefix)).length;
        if (monthlyCount >= 50) {
          notify('Free plan limit reached (50 entries/mo). Upgrade to Individual for unlimited.');
          setTxModalOpen(false);
          setActiveTab('plans');
          return;
        }
      }
      setState((prev) => {
        if (existingId) {
          return {
            ...prev,
            transactions: prev.transactions.map((t) =>
              t.id === existingId ? {...payload, id: existingId} : t,
            ),
          };
        }
        return {
          ...prev,
          transactions: [{...payload, id: makeId('tx')}, ...prev.transactions],
        };
      });
      notify(existingId ? 'Entry updated.' : payload.type === 'income' ? 'Income added.' : 'Expense added.');
    },
    [notify, state.profile.plan, state.transactions],
  );

  const handleDeleteTransaction = useCallback(
    (id: string) => {
      setState((prev) => ({
        ...prev,
        transactions: prev.transactions.filter((t) => t.id !== id),
      }));
      if (supabaseUserId && cloudReadyRef.current) {
        void deleteCloudRow('transactions', supabaseUserId, id);
      }
      notify('Entry removed.');
    },
    [notify, supabaseUserId],
  );

  const openAddSubscription = useCallback(() => {
    setEditingSub(null);
    setSubModalOpen(true);
  }, []);

  const openEditSubscription = useCallback((sub: Subscription) => {
    setEditingSub(sub);
    setSubModalOpen(true);
  }, []);

  const handleSaveSubscription = useCallback(
    (payload: Omit<Subscription, 'id'>, existingId?: string) => {
      if (!existingId && state.profile.plan === 'free') {
        const activeCount = state.subscriptions.filter((s) => s.status === 'active').length;
        if (activeCount >= 3) {
          notify('Free plan allows up to 3 active subscriptions. Upgrade for unlimited.');
          setSubModalOpen(false);
          setActiveTab('plans');
          return;
        }
      }
      setState((prev) => {
        if (existingId) {
          return {
            ...prev,
            subscriptions: prev.subscriptions.map((s) =>
              s.id === existingId ? {...payload, id: existingId} : s,
            ),
          };
        }
        return {
          ...prev,
          subscriptions: [{...payload, id: makeId('sub')}, ...prev.subscriptions],
        };
      });
      notify(existingId ? 'Subscription updated.' : `${payload.name} added.`);
    },
    [notify, state.profile.plan, state.subscriptions],
  );

  const handleDeleteSubscription = useCallback(
    (id: string) => {
      setState((prev) => ({
        ...prev,
        subscriptions: prev.subscriptions.filter((s) => s.id !== id),
      }));
      if (supabaseUserId && cloudReadyRef.current) {
        void deleteCloudRow('subscriptions', supabaseUserId, id);
      }
      notify('Subscription removed.');
    },
    [notify, supabaseUserId],
  );

  const handlePaySubscription = useCallback(
    (sub: Subscription) => {
      const now = new Date();
      const time = `${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}`;
      const newTx: Transaction = {
        id: makeId('tx'),
        title: sub.name,
        amount: sub.amount,
        type: 'expense',
        category: sub.category,
        accountId: sub.accountId,
        date: getTodayISO(now),
        time,
        subscriptionId: sub.id,
        workspace: sub.sharedWithFamily ? 'family' : 'personal',
        sharedWithFamily: Boolean(sub.sharedWithFamily),
        note: `Recurring ${sub.cycle} payment`,
      };
      const nextDate = advanceBillingDate(sub.nextBillingDate, sub.cycle);
      setState((prev) => ({
        ...prev,
        transactions: [newTx, ...prev.transactions],
        subscriptions: prev.subscriptions.map((s) =>
          s.id === sub.id ? {...s, nextBillingDate: nextDate} : s,
        ),
      }));
      notify(`${sub.name} marked paid · Next due ${nextDate}`);
    },
    [notify],
  );

  const handleTogglePauseSub = useCallback((subId: string) => {
    setState((prev) => ({
      ...prev,
      subscriptions: prev.subscriptions.map((s) =>
        s.id === subId ? {...s, status: s.status === 'active' ? 'paused' : 'active'} : s,
      ),
    }));
  }, []);

  const handleSaveAccount = useCallback(
    (payload: Omit<Account, 'id'>, existingId?: string) => {
      if (existingId) {
        setState((prev) => ({
          ...prev,
          accounts: prev.accounts.map((a) =>
            a.id === existingId ? {...payload, id: existingId} : a,
          ),
        }));
        notify(`${payload.name} updated.`);
        return;
      }
      if (state.profile.plan === 'free' && state.accounts.length >= 2) {
        notify('Free plan includes up to 2 cards/wallets. Upgrade for unlimited.');
        setAccountModalOpen(false);
        setActiveTab('plans');
        return;
      }
      setState((prev) => ({
        ...prev,
        accounts: [...prev.accounts, {...payload, id: makeId('acc')}],
      }));
      notify(`${payload.name} added.`);
    },
    [notify, state.profile.plan, state.accounts.length],
  );

  const handleDeleteCard = useCallback(
    (accountId: string) => {
      setState((prev) => ({
        ...prev,
        accounts: prev.accounts.filter((a) => a.id !== accountId),
      }));
      if (supabaseUserId) {
        void deleteCloudRow('accounts', supabaseUserId, accountId);
      }
      notify('Card deleted.');
    },
    [notify, supabaseUserId],
  );

  const handleToggleFreezeAccount = useCallback((accountId: string) => {
    setState((prev) => ({
      ...prev,
      accounts: prev.accounts.map((a) =>
        a.id === accountId ? {...a, frozen: !a.frozen} : a,
      ),
    }));
  }, []);

  const handleUpdateSettings = useCallback((patch: Partial<AppSettings>) => {
    setState((prev) => ({
      ...prev,
      settings: {...prev.settings, ...patch},
    }));
  }, []);

  const handleUpdateNotifications = useCallback((patch: Partial<NotificationPrefs>) => {
    setState((prev) => ({
      ...prev,
      settings: {
        ...prev.settings,
        notifications: {...prev.settings.notifications, ...patch},
      },
    }));
  }, []);

  const handleUpdateProfile = useCallback((patch: Partial<UserProfile>) => {
    setState((prev) => ({
      ...prev,
      profile: {...prev.profile, ...patch},
    }));
  }, []);

  const handleUpdateFamily = useCallback((updater: (prev: FamilyWorkspace) => FamilyWorkspace) => {
    setState((prev) => ({
      ...prev,
      family: updater(prev.family),
    }));
  }, []);

  const handleSwitchWorkspace = useCallback(
    (mode: WorkspaceMode) => {
      handleUpdateSettings({activeWorkspace: mode});
      notify(mode === 'family' ? `Switched to ${state.family.name}` : 'Switched to Personal');
    },
    [handleUpdateSettings, notify, state.family.name],
  );

  const handleUpdateMonthlyBudget = useCallback(
    (limit: number) => {
      setState((prev) => ({
        ...prev,
        settings: {...prev.settings, monthlyBudget: limit},
      }));
      notify('Monthly budget updated.');
    },
    [notify],
  );

  const handleUpdateCategoryBudget = useCallback((category: CategoryId, limit: number) => {
    setState((prev) => {
      const exists = prev.budgets.some((b) => b.category === category);
      const nextBudgets = exists
        ? prev.budgets.map((b) => (b.category === category ? {...b, limit} : b))
        : [...prev.budgets, {category, limit}];
      return {...prev, budgets: nextBudgets};
    });
  }, []);

  const handleReferInvite = useCallback(
    (email: string) => {
      setState((prev) => ({
        ...prev,
        referral: {
          ...prev.referral,
          invitedCount: prev.referral.invitedCount + 1,
          entries: [
            {id: makeId('ref'), email, sentAt: getTodayISO(), status: 'invited'},
            ...prev.referral.entries,
          ],
        },
      }));
      notify(`Invite logged for ${email}.`);
    },
    [notify],
  );

  const handleSubmitFeedback = useCallback(
    (kind: FeedbackEntry['kind'], message: string) => {
      setState((prev) => ({
        ...prev,
        feedbackLog: [
          {id: makeId('fb'), kind, message, createdAt: getTodayISO()},
          ...prev.feedbackLog,
        ],
      }));
      notify('Thank you — note saved locally.');
    },
    [notify],
  );

  const handleSelectPlan = useCallback(
    (plan: PlanTier) => {
      handleUpdateProfile({plan});
      if (plan === 'family') {
        notify('Family plan unlocked — member spending now shows in History.');
        setActiveTab('family');
      } else {
        notify(`Switched to ${plan} plan.`);
      }
    },
    [handleUpdateProfile, notify],
  );

  const handleResetDemo = useCallback(() => {
    clearAppState();
    const fresh = createSeedState();
    fresh.profile.signedIn = true;
    fresh.profile.onboardingComplete = true;
    setState(fresh);
  }, []);

  const handleSignOut = useCallback(() => {
    void signOutSupabase();
    setSupabaseUserId(null);
    cloudReadyRef.current = false;
    handleUpdateProfile({signedIn: false});
    setActiveTab('home');
    notify('Signed out.');
  }, [handleUpdateProfile, notify]);

  const handleDeleteAccount = useCallback(() => {
    void signOutSupabase();
    setSupabaseUserId(null);
    cloudReadyRef.current = false;
    clearAppState();
    setState(createSeedState());
    setActiveTab('home');
    notify('Local account and data cleared.');
  }, [notify]);

  const toggleTheme = useCallback(() => {
    setState((prev) => ({
      ...prev,
      settings: {...prev.settings, theme: prev.settings.theme === 'dark' ? 'light' : 'dark'},
    }));
  }, []);

  const profileInitials = state.profile.name
    .split(/\s+/)
    .filter(Boolean)
    .map((p) => p[0])
    .join('')
    .slice(0, 2)
    .toUpperCase();

  // Splash Gate
  if (showSplash) {
    return <SplashScreen onComplete={() => setShowSplash(false)} />;
  }

  // Auth Gate
  if (!state.profile.signedIn) {
    if (preAuthLegal) {
      return (
        <div className="min-h-dvh bg-[#F7F7F5] dark:bg-[#07070A] text-[#18181B] dark:text-[#FAFAFA] p-5 sm:p-10 flex justify-center">
          <SupportLegalView
            mode={preAuthLegal}
            feedbackLog={state.feedbackLog}
            onSubmitFeedback={handleSubmitFeedback}
            onBack={() => setPreAuthLegal(null)}
            onNavigate={(tab) => {
              if (tab === 'terms' || tab === 'privacy' || tab === 'help') setPreAuthLegal(tab);
            }}
          />
        </div>
      );
    }

    return (
      <AuthView
        defaultEmail={state.profile.email}
        defaultName={state.profile.name}
        onOpenLegal={(tab) => setPreAuthLegal(tab)}
        onAuthenticated={({name, email, isNew, onboardingComplete, emailVerified}) => {
          const resolvedOnboardingComplete =
            onboardingComplete !== undefined
              ? onboardingComplete
              : isNew
              ? false
              : hasLocalOnboardingCompleted(email);
          setState((prev) => ({
            ...prev,
            profile: {
              ...prev.profile,
              name,
              email,
              signedIn: true,
              emailVerified: Boolean(emailVerified),
              onboardingComplete: resolvedOnboardingComplete,
            },
            settings: {...prev.settings, userName: name},
          }));
        }}
      />
    );
  }

  // 3-step Onboarding Gate
  if (!state.profile.onboardingComplete) {
    return (
      <OnboardingView
        initialCurrency={state.settings.currency}
        initialBudget={state.settings.monthlyBudget}
        initialWorkspace={state.settings.activeWorkspace}
        theme={state.settings.theme}
        onToggleTheme={toggleTheme}
        onComplete={({currency, monthlyBudget, activeWorkspace, renewalReminders, budgetAlerts}) => {
          markLocalOnboardingCompleted(supabaseUserId, state.profile.email);
          void markCloudOnboardingComplete(supabaseUserId);
          setState((prev) => ({
            ...prev,
            profile: {...prev.profile, onboardingComplete: true},
            settings: {
              ...prev.settings,
              currency,
              monthlyBudget,
              activeWorkspace,
              notifications: {
                ...prev.settings.notifications,
                renewalReminders,
                budgetAlerts,
              },
            },
          }));
          notify('Welcome to Rune.');
        }}
      />
    );
  }

  const anyOverlayOpen =
    txModalOpen ||
    subModalOpen ||
    accountModalOpen ||
    menuOpen ||
    cloudBackupOpen ||
    cardTrayOpen ||
    Boolean(selectedTx);

  return (
    <MotionConfig reducedMotion="user">
    <div className="min-h-dvh w-full overflow-x-clip flex bg-[#F7F7F5] dark:bg-[#07070A] text-[#111113] dark:text-[#FAFAFA] transition-colors">
      <DesktopSidebar
        activeTab={activeTab}
        profile={state.profile}
        workspace={workspace}
        familyName={state.family.name}
        onWorkspaceChange={handleSwitchWorkspace}
        onTabChange={setActiveTab}
        onQuickAdd={() => openAddTransaction('expense')}
        onOpenMenu={() => setMenuOpen(true)}
        canInstall={pwa.isInstallable && !pwa.isInstalled}
        onInstall={pwa.install}
      />

      <div className="flex-1 min-w-0 flex flex-col">
        {/* Desktop fixed top-right profile button */}
        <div className="hidden lg:flex fixed top-4 right-6 z-30 items-center gap-2">
          <button
            type="button"
            onClick={() => setMenuOpen(true)}
            aria-label="Open account menu"
            title={state.profile.name || 'Account'}
            className="w-10 h-10 rounded-full bg-white dark:bg-[#14141A] border border-black/[0.08] dark:border-white/[0.12] text-[#B45309] dark:text-[#FFB800] text-xs font-bold inline-flex items-center justify-center shadow-[0_6px_20px_rgba(0,0,0,0.1)] hover:scale-105 active:scale-95 transition-transform cursor-pointer"
          >
            {profileInitials || 'R'}
          </button>
        </div>

        <main className="flex-1 min-w-0 w-full max-w-[1160px] mx-auto px-4 sm:px-6 lg:px-10 lg:pr-20 pt-3 lg:pt-9 pb-[74px] lg:pb-12 overflow-x-clip">
          {!isOnline && (
            <div className="mb-4 rounded-2xl bg-[#FFF6D6] dark:bg-[#2A220A] text-[#92400E] dark:text-[#FFB800] px-4 py-2.5 text-xs font-medium inline-flex items-center gap-2">
              <WifiOff className="w-3.5 h-3.5 shrink-0" />
              Offline mode — changes are saved locally on this device.
            </div>
          )}

          <AnimatePresence mode="wait" initial={false}>
            <motion.div
              key={activeTab}
              initial={{opacity: 0, y: 12, scale: 0.99}}
              animate={{opacity: 1, y: 0, scale: 1}}
              exit={{opacity: 0, y: -8, scale: 0.99}}
              transition={{duration: 0.22, ease: [0.16, 1, 0.3, 1]}}
            >

          {activeTab === 'home' && (
            <HomeView
              accounts={visibleAccounts}
              accountBalances={accountBalances}
              totalBalance={totalBalance}
              transactions={visibleTransactions}
              subscriptions={visibleSubscriptions}
              settings={state.settings}
              workspace={workspace}
              familyName={state.family.name}
              familyMonthlyBudget={state.family.monthlyBudget}
              familyMembers={state.family.members}
              hasFamilyPlan={hasFamilyPlan}
              trayY={cardTrayY}
              onOpenCardTray={() => setCardTrayOpen(true)}
              onToggleHideBalances={() =>
                handleUpdateSettings({hideBalances: !state.settings.hideBalances})
              }
              onOpenAddTransaction={openAddTransaction}
              onOpenAddSubscription={openAddSubscription}
              onEditTransaction={openTransactionDetail}
              onPaySubscription={handlePaySubscription}
              onNavigate={setActiveTab}
            />
          )}

          {activeTab === 'activity' && (
            <ActivityView
              transactions={visibleTransactions}
              accounts={state.accounts}
              settings={state.settings}
              familyMembers={state.family.members}
              hasFamilyPlan={hasFamilyPlan}
              onEditTransaction={openTransactionDetail}
              onOpenAddTransaction={openAddTransaction}
              onBack={() => setActiveTab('home')}
            />
          )}

          {activeTab === 'subs' && (
            <SubscriptionsView
              subscriptions={visibleSubscriptions}
              accounts={state.accounts}
              settings={state.settings}
              workspace={workspace}
              onOpenAddSubscription={openAddSubscription}
              onEditSubscription={openEditSubscription}
              onPaySubscription={handlePaySubscription}
              onTogglePause={handleTogglePauseSub}
            />
          )}

          {activeTab === 'insights' && (
            <InsightsView
              transactions={visibleTransactions}
              subscriptions={visibleSubscriptions}
              budgets={state.budgets}
              settings={state.settings}
              onUpdateMonthlyBudget={handleUpdateMonthlyBudget}
              onUpdateCategoryBudget={handleUpdateCategoryBudget}
            />
          )}

          {activeTab === 'cards' && (
            <CardsView
              accounts={visibleAccounts}
              accountBalances={accountBalances}
              transactions={visibleTransactions}
              settings={state.settings}
              onToggleFreeze={handleToggleFreezeAccount}
              onOpenAddAccount={() => {
                setEditingAccount(null);
                setAccountModalOpen(true);
              }}
              onEditAccount={(acc) => {
                setEditingAccount(acc);
                setAccountModalOpen(true);
              }}
              onOpenAddTransaction={openAddTransaction}
              onEditTransaction={openTransactionDetail}
            />
          )}

          {activeTab === 'family' && (
            <FamilyView
              family={state.family}
              subscriptions={state.subscriptions}
              transactions={state.transactions}
              settings={state.settings}
              currentPlan={state.profile.plan}
              onUpdateFamily={handleUpdateFamily}
              onSelectTransaction={openTransactionDetail}
              onLogFamilyExpense={(payload) => handleSaveTransaction(payload)}
              onNotify={notify}
              onOpenSubscriptions={() => setActiveTab('subs')}
              onOpenPlans={() => setActiveTab('plans')}
            />
          )}

          {activeTab === 'refer' && (
            <ReferView
              referral={state.referral}
              onInviteEmail={handleReferInvite}
              onNotify={notify}
            />
          )}

          {activeTab === 'plans' && (
            <PlansView
              currentPlan={state.profile.plan}
              currency={state.settings.currency}
              onSelectPlan={handleSelectPlan}
              onOpenFamily={() => setActiveTab('family')}
            />
          )}

          {(activeTab === 'settings' || activeTab === 'notifications') && (
            <SettingsView
              state={state}
              initialSection={activeTab === 'notifications' ? 'notifications' : 'all'}
              onUpdateSettings={handleUpdateSettings}
              onUpdateNotifications={handleUpdateNotifications}
              onUpdateProfile={handleUpdateProfile}
              onRestoreState={(next) => setState(next)}
              onResetDemo={handleResetDemo}
              onDeleteAccount={handleDeleteAccount}
              onNavigate={setActiveTab}
              onOpenCloudBackup={() => setCloudBackupOpen(true)}
              onNotify={notify}
              isInstallable={pwa.isInstallable}
              isInstalled={pwa.isInstalled}
              isIOS={pwa.isIOS}
              onInstall={pwa.install}
            />
          )}

          {(activeTab === 'help' ||
            activeTab === 'feedback' ||
            activeTab === 'terms' ||
            activeTab === 'privacy') && (
            <SupportLegalView
              mode={activeTab}
              feedbackLog={state.feedbackLog}
              onSubmitFeedback={handleSubmitFeedback}
              onNavigate={setActiveTab}
            />
          )}
            </motion.div>
          </AnimatePresence>
        </main>
      </div>

      <MobileBottomDock
        activeTab={activeTab}
        hidden={anyOverlayOpen}
        profileInitials={profileInitials || 'R'}
        profileMenuOpen={menuOpen}
        onTabChange={setActiveTab}
        onQuickAdd={() => openAddTransaction('expense')}
        onOpenProfile={() => setMenuOpen(true)}
      />

      <ProfileMenuSheet
        open={menuOpen}
        onClose={() => setMenuOpen(false)}
        profile={state.profile}
        familyName={state.family.name}
        isFounder={isFounderEmail(state.profile.email)}
        onOpenFounderConsole={() => setFounderOpen(true)}
        onUpdateProfile={(patch) => {
          handleUpdateProfile(patch);
          if (patch.name) handleUpdateSettings({userName: patch.name});
          notify('Profile saved.');
        }}
        onOpenCloudBackup={() => setCloudBackupOpen(true)}
        onNavigate={setActiveTab}
        onSignOut={handleSignOut}
      />

      <FounderConsoleSheet
        open={founderOpen}
        currentEmail={state.profile.email}
        currentPlan={state.profile.plan}
        onClose={() => setFounderOpen(false)}
        onChangeLocalPlan={(plan) => {
          handleUpdateProfile({plan});
          notify(`Plan updated to ${plan === 'pro' ? 'Individual' : plan}.`);
        }}
        onPurgeLocalSeed={() => setState((prev) => purgeLegacySeedData(prev))}
        onNotify={notify}
      />

      <TransactionModal
        open={txModalOpen}
        onClose={() => setTxModalOpen(false)}
        accounts={state.accounts}
        accountBalances={accountBalances}
        recentTransactions={state.transactions}
        currency={state.settings.currency}
        swipeGlowPreference={state.settings.swipeGlow ?? 'random'}
        activeWorkspace={workspace}
        familyPrivacyDefault={state.family.privacyDefault}
        initialTransaction={editingTx}
        defaultType={txDefaultType}
        defaultAccountId={txDefaultAccountId}
        onSave={handleSaveTransaction}
        onDelete={handleDeleteTransaction}
        onOpenReceiptAfterSave={(payload) => {
          const matched = state.transactions.find(
            (t) =>
              t.title === payload.title &&
              t.amount === payload.amount &&
              t.date === payload.date &&
              t.time === payload.time,
          );
          if (matched) {
            openTransactionDetail(matched, true);
          }
        }}
      />

      <TransactionDetailSheet
        open={Boolean(selectedTx)}
        transaction={selectedTx}
        accounts={state.accounts}
        accountBalances={accountBalances}
        currency={state.settings.currency}
        glowTheme={detailGlow}
        justAdded={selectedTxJustAdded}
        paidBy={
          selectedTx
            ? resolveTransactionMember(selectedTx, state.family.members)
            : null
        }
        onClose={() => setSelectedTx(null)}
        onEdit={openEditTransaction}
        onDelete={handleDeleteTransaction}
        onDuplicate={handleDuplicateTransaction}
        onToggleSplit={handleToggleTxSplit}
        onToggleFamily={handleToggleTxFamily}
        onNotify={notify}
      />

      <SubscriptionModal
        open={subModalOpen}
        onClose={() => setSubModalOpen(false)}
        accounts={state.accounts}
        accountBalances={accountBalances}
        currency={state.settings.currency}
        initialSub={editingSub}
        onSave={handleSaveSubscription}
        onDelete={handleDeleteSubscription}
      />

      <AccountModal
        open={accountModalOpen}
        onClose={() => {
          setAccountModalOpen(false);
          setEditingAccount(null);
        }}
        currency={state.settings.currency}
        defaultWorkspace={workspace}
        initialAccount={editingAccount}
        onSave={handleSaveAccount}
        onDelete={handleDeleteCard}
      />

      <CloudBackupSheet
        open={cloudBackupOpen}
        onClose={() => setCloudBackupOpen(false)}
        state={state}
        onRestoreState={(next) => setState(next)}
        onNotify={notify}
      />

      <TopCardPullTray
        open={cardTrayOpen}
        trayY={cardTrayY}
        theme={state.settings.theme}
        accounts={state.accounts}
        accountBalances={accountBalances}
        currency={state.settings.currency}
        hideBalances={state.settings.hideBalances}
        onOpen={() => setCardTrayOpen(true)}
        onClose={() => setCardTrayOpen(false)}
        onAddCard={() => {
          setEditingAccount(null);
          setAccountModalOpen(true);
        }}
        onSelectCard={(acc) => {
          setCardTrayOpen(false);
          openAddTransaction('expense', acc.id);
        }}
      />

      <UpdateBanner />

      {toast && (
        <div
          role="status"
          className="fixed bottom-[90px] lg:bottom-6 left-1/2 -translate-x-1/2 z-40 px-4 py-2.5 rounded-full bg-[#18181B] dark:bg-[#FAFAFA] text-white dark:text-[#18181B] text-xs font-semibold shadow-[0_12px_32px_rgba(0,0,0,0.2)] animate-soft-pop whitespace-nowrap"
        >
          {toast}
        </div>
      )}
    </div>
    </MotionConfig>
  );
}
