import type {
  AppState,
  FamilyWorkspace,
  NotificationPrefs,
  ReferralState,
  UserProfile,
} from '../types';

function shiftDate(base: Date, daysDelta: number): string {
  const copy = new Date(base.getFullYear(), base.getMonth(), base.getDate() + daysDelta);
  const y = copy.getFullYear();
  const m = String(copy.getMonth() + 1).padStart(2, '0');
  const d = String(copy.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

function monthDate(base: Date, monthsDelta: number, day: number): string {
  const target = new Date(base.getFullYear(), base.getMonth() + monthsDelta, 1);
  const maxDay = new Date(target.getFullYear(), target.getMonth() + 1, 0).getDate();
  const clamped = Math.min(day, maxDay);
  const y = target.getFullYear();
  const m = String(target.getMonth() + 1).padStart(2, '0');
  const d = String(clamped).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function createDefaultNotifications(): NotificationPrefs {
  return {
    renewalReminders: true,
    budgetAlerts: true,
    familyActivity: true,
    weeklySummary: false,
    reminderLeadDays: 3,
  };
}

export function createDefaultProfile(): UserProfile {
  return {
    name: 'You',
    email: '',
    role: 'Member',
    signedIn: false,
    emailVerified: false,
    onboardingComplete: false,
    plan: 'free',
  };
}

export function createDefaultFamily(_referenceDate: Date = new Date()): FamilyWorkspace {
  return {
    name: 'Family',
    inviteCode: 'RUNE-' + Math.random().toString(36).slice(2, 6).toUpperCase(),
    monthlyBudget: 0,
    privacyDefault: 'shared',
    members: [],
    invites: [],
    goals: [],
  };
}

export function createDefaultReferral(_referenceDate: Date = new Date()): ReferralState {
  return {
    code: 'RUNE-' + Math.random().toString(36).slice(2, 6).toUpperCase(),
    invitedCount: 0,
    joinedCount: 0,
    entries: [],
  };
}

export function createSeedState(referenceDate: Date = new Date()): AppState {
  return {
    settings: {
      currency: 'INR',
      hideBalances: false,
      theme: 'light',
      fontScale: 'md',
      swipeGlow: 'frost',
      userName: 'Rune User',
      monthlyBudget: 25000,
      weekStartsOn: 'monday',
      activeWorkspace: 'personal',
      notifications: createDefaultNotifications(),
    },
    profile: createDefaultProfile(),
    family: createDefaultFamily(referenceDate),
    referral: createDefaultReferral(referenceDate),
    feedbackLog: [],
    accounts: [],
    budgets: [
      {category: 'housing', limit: 1200},
      {category: 'groceries', limit: 420},
      {category: 'dining', limit: 280},
      {category: 'transport', limit: 180},
      {category: 'shopping', limit: 300},
      {category: 'software', limit: 120},
      {category: 'entertainment', limit: 110},
      {category: 'utilities', limit: 190},
    ],
    subscriptions: [],
    transactions: [],
  };
}
