import type {CategoryId, CurrencyCode, CurrencyMeta} from '../types';

export interface CategoryMeta {
  id: CategoryId;
  label: string;
  defaultType: 'expense' | 'income';
  tintLight: string;
  tintDark: string;
  inkLight: string;
  inkDark: string;
  barColor: string;
}

export const CATEGORIES: Record<CategoryId, CategoryMeta> = {
  dining: {
    id: 'dining',
    label: 'Dining',
    defaultType: 'expense',
    tintLight: '#FFF1EB',
    tintDark: '#2E1911',
    inkLight: '#D9480F',
    inkDark: '#FB923C',
    barColor: '#F25C19',
  },
  groceries: {
    id: 'groceries',
    label: 'Groceries',
    defaultType: 'expense',
    tintLight: '#ECFDF3',
    tintDark: '#10261A',
    inkLight: '#15803D',
    inkDark: '#4ADE80',
    barColor: '#16A34A',
  },
  transport: {
    id: 'transport',
    label: 'Transport',
    defaultType: 'expense',
    tintLight: '#EEF4FF',
    tintDark: '#131E33',
    inkLight: '#1D4ED8',
    inkDark: '#60A5FA',
    barColor: '#2563EB',
  },
  shopping: {
    id: 'shopping',
    label: 'Shopping',
    defaultType: 'expense',
    tintLight: '#F4F4F5',
    tintDark: '#222227',
    inkLight: '#27272A',
    inkDark: '#E4E4E7',
    barColor: '#3F3F46',
  },
  housing: {
    id: 'housing',
    label: 'Housing',
    defaultType: 'expense',
    tintLight: '#F5F0FF',
    tintDark: '#211833',
    inkLight: '#6D28D9',
    inkDark: '#C4B5FD',
    barColor: '#7C3AED',
  },
  utilities: {
    id: 'utilities',
    label: 'Utilities',
    defaultType: 'expense',
    tintLight: '#FFF6D6',
    tintDark: '#2B2110',
    inkLight: '#B45309',
    inkDark: '#FBBF24',
    barColor: '#D97706',
  },
  entertainment: {
    id: 'entertainment',
    label: 'Entertainment',
    defaultType: 'expense',
    tintLight: '#FFF0F3',
    tintDark: '#2E141B',
    inkLight: '#BE123C',
    inkDark: '#FB7185',
    barColor: '#E11D48',
  },
  software: {
    id: 'software',
    label: 'Software',
    defaultType: 'expense',
    tintLight: '#ECFEFF',
    tintDark: '#10262A',
    inkLight: '#0E7490',
    inkDark: '#22D3EE',
    barColor: '#0891B2',
  },
  health: {
    id: 'health',
    label: 'Health',
    defaultType: 'expense',
    tintLight: '#F0FDF9',
    tintDark: '#0F2622',
    inkLight: '#0F766E',
    inkDark: '#2DD4BF',
    barColor: '#0D9488',
  },
  salary: {
    id: 'salary',
    label: 'Salary',
    defaultType: 'income',
    tintLight: '#ECFDF3',
    tintDark: '#10261A',
    inkLight: '#15803D',
    inkDark: '#4ADE80',
    barColor: '#16A34A',
  },
  freelance: {
    id: 'freelance',
    label: 'Freelance',
    defaultType: 'income',
    tintLight: '#FFF1EB',
    tintDark: '#2E1911',
    inkLight: '#D9480F',
    inkDark: '#FB923C',
    barColor: '#F25C19',
  },
  transfer: {
    id: 'transfer',
    label: 'Transfer',
    defaultType: 'income',
    tintLight: '#F4F4F5',
    tintDark: '#222227',
    inkLight: '#3F3F46',
    inkDark: '#D4D4D8',
    barColor: '#71717A',
  },
};

export const EXPENSE_CATEGORIES: CategoryId[] = [
  'dining',
  'groceries',
  'transport',
  'shopping',
  'housing',
  'utilities',
  'entertainment',
  'software',
  'health',
];

export const INCOME_CATEGORIES: CategoryId[] = ['salary', 'freelance', 'transfer'];

export const CURRENCIES: Record<CurrencyCode, CurrencyMeta> = {
  USD: {code: 'USD', symbol: '$', label: 'US Dollar', decimals: 2},
  EUR: {code: 'EUR', symbol: '€', label: 'Euro', decimals: 2},
  GBP: {code: 'GBP', symbol: '£', label: 'British Pound', decimals: 2},
  INR: {code: 'INR', symbol: '₹', label: 'Indian Rupee', decimals: 0},
  JPY: {code: 'JPY', symbol: '¥', label: 'Japanese Yen', decimals: 0},
  CAD: {code: 'CAD', symbol: 'CA$', label: 'Canadian Dollar', decimals: 2},
  AUD: {code: 'AUD', symbol: 'A$', label: 'Australian Dollar', decimals: 2},
};

export const BRAND_TONES: Record<
  NonNullable<import('../types').Subscription['brandTone']>,
  {bg: string; text: string}
> = {
  orange: {bg: '#F25C19', text: '#FFFFFF'},
  ink: {bg: '#18181B', text: '#FFFFFF'},
  blue: {bg: '#2563EB', text: '#FFFFFF'},
  emerald: {bg: '#16A34A', text: '#FFFFFF'},
  rose: {bg: '#E11D48', text: '#FFFFFF'},
  amber: {bg: '#D97706', text: '#FFFFFF'},
  violet: {bg: '#7C3AED', text: '#FFFFFF'},
};
