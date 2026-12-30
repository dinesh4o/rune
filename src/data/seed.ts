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
    name: 'Maya Lin',
    email: 'maya@example.com',
    role: 'Owner',
    signedIn: false,
    emailVerified: true,
    onboardingComplete: false,
    plan: 'free',
  };
}

export function createDefaultFamily(referenceDate: Date = new Date()): FamilyWorkspace {
  return {
    name: 'Lin Household',
    inviteCode: 'RUNE-4829',
    monthlyBudget: 4200,
    privacyDefault: 'private',
    members: [
      {
        id: 'mem-maya',
        name: 'Maya Lin',
        email: 'maya@example.com',
        role: 'Owner',
        monthlyContribution: 2400,
        monthlySpend: 1384.2,
        sharePersonal: false,
      },
      {
        id: 'mem-sam',
        name: 'Sam Patel',
        email: 'sam@example.com',
        role: 'Admin',
        monthlyContribution: 1800,
        monthlySpend: 862.4,
        sharePersonal: false,
      },
    ],
    invites: [
      {
        id: 'inv-1',
        email: 'arjun@example.com',
        role: 'Member',
        sentAt: shiftDate(referenceDate, -2),
        status: 'pending',
      },
    ],
    goals: [
      {
        id: 'goal-holiday',
        name: 'Summer Family Trip',
        target: 4500,
        saved: 2850,
        targetDate: monthDate(referenceDate, 5, 1),
      },
      {
        id: 'goal-buffer',
        name: 'Household Emergency Fund',
        target: 10000,
        saved: 6400,
        targetDate: monthDate(referenceDate, 10, 1),
      },
    ],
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
