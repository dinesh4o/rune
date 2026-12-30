export type TabId =
  | 'home'
  | 'activity'
  | 'subs'
  | 'insights'
  | 'cards'
  | 'settings'
  | 'family'
  | 'refer'
  | 'plans'
  | 'notifications'
  | 'help'
  | 'feedback'
  | 'terms'
  | 'privacy';

export type WorkspaceMode = 'personal' | 'family';

export type TransactionType = 'expense' | 'income';

export type BillingCycle = 'weekly' | 'monthly' | 'yearly';

export type SubscriptionStatus = 'active' | 'paused';

export type CurrencyCode = 'USD' | 'EUR' | 'GBP' | 'INR' | 'JPY' | 'CAD' | 'AUD';

export type CategoryId =
  | 'dining'
  | 'groceries'
  | 'transport'
  | 'shopping'
  | 'housing'
  | 'utilities'
  | 'entertainment'
  | 'software'
  | 'health'
  | 'salary'
  | 'freelance'
  | 'transfer';

export type AccountTheme = 'slate' | 'sky' | 'peach' | 'sage' | 'ink';

export interface Account {
  id: string;
  name: string;
  kind: 'Debit' | 'Credit' | 'Savings' | 'Cash';
  last4: string;
  network: 'Visa' | 'Mastercard' | 'Cash';
  openingBalance: number;
  theme: AccountTheme;
  frozen?: boolean;
  monthlyLimit?: number;
  workspace?: WorkspaceMode;
}

export interface Transaction {
  id: string;
  title: string;
  amount: number;
  type: TransactionType;
  category: CategoryId;
  accountId: string;
  date: string; // YYYY-MM-DD
  time?: string; // HH:mm
  note?: string;
  subscriptionId?: string;
  split?: boolean;
  workspace?: WorkspaceMode;
  sharedWithFamily?: boolean;
  memberId?: string;
}

export interface Subscription {
  id: string;
  name: string;
  amount: number;
  cycle: BillingCycle;
  category: CategoryId;
  accountId: string;
  nextBillingDate: string; // YYYY-MM-DD
  status: SubscriptionStatus;
  note?: string;
  reminderDays?: number;
  brandInitial?: string;
  brandTone?: 'orange' | 'ink' | 'blue' | 'emerald' | 'rose' | 'amber' | 'violet';
  customLogoUrl?: string;
  sharedWithFamily?: boolean;
}

export interface CategoryBudget {
  category: CategoryId;
  limit: number;
}

export interface NotificationPrefs {
  renewalReminders: boolean;
  budgetAlerts: boolean;
  familyActivity: boolean;
  weeklySummary: boolean;
  reminderLeadDays: number;
}

export type SwipeGlowId = 'emerald' | 'sunset' | 'aurora' | 'violet' | 'frost';

export type SwipeGlowPreference = 'random' | SwipeGlowId;

export type FontScale = 'sm' | 'md' | 'lg' | 'xl';

export interface AppSettings {
  currency: CurrencyCode;
  hideBalances: boolean;
  theme: 'light' | 'dark';
  fontScale?: FontScale;
  swipeGlow?: SwipeGlowPreference;
  userName: string;
  monthlyBudget: number;
  weekStartsOn: 'monday' | 'sunday';
  activeWorkspace: WorkspaceMode;
  notifications: NotificationPrefs;
}

export type FamilyRole = 'Owner' | 'Admin' | 'Member' | 'Viewer';

export interface FamilyMember {
  id: string;
  name: string;
  email: string;
  role: FamilyRole;
  monthlyContribution: number;
  monthlySpend: number;
  sharePersonal: boolean;
}

export interface FamilyInvite {
  id: string;
  email: string;
  role: Exclude<FamilyRole, 'Owner'>;
  sentAt: string;
  status: 'pending' | 'accepted';
}

export interface SavingsGoal {
  id: string;
  name: string;
  target: number;
  saved: number;
  targetDate: string;
}

export interface FamilyWorkspace {
  name: string;
  inviteCode: string;
  monthlyBudget: number;
  members: FamilyMember[];
  invites: FamilyInvite[];
  goals: SavingsGoal[];
  privacyDefault: 'private' | 'shared';
}

export interface ReferralEntry {
  id: string;
  email: string;
  sentAt: string;
  status: 'invited' | 'joined';
}

export interface ReferralState {
  code: string;
  invitedCount: number;
  joinedCount: number;
  entries: ReferralEntry[];
}

export interface FeedbackEntry {
  id: string;
  kind: 'feedback' | 'issue' | 'feature';
  message: string;
  createdAt: string;
}

export type PlanTier = 'free' | 'pro' | 'family';

export interface UserProfile {
  name: string;
  email: string;
  role: string;
  signedIn: boolean;
  emailVerified: boolean;
  onboardingComplete: boolean;
  plan: PlanTier;
}

export interface AppState {
  transactions: Transaction[];
  subscriptions: Subscription[];
  accounts: Account[];
  budgets: CategoryBudget[];
  settings: AppSettings;
  profile: UserProfile;
  family: FamilyWorkspace;
  referral: ReferralState;
  feedbackLog: FeedbackEntry[];
}

export interface CurrencyMeta {
  code: CurrencyCode;
  symbol: string;
  label: string;
  decimals: number;
}
