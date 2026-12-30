import type {CategoryId, TransactionType} from '../types';

export interface QuickNoteChip {
  label: string;
  note: string;
  category: CategoryId;
}

// Clean minimal text-only quick note chips (no emojis)
export const EXPENSE_NOTE_CHIPS: QuickNoteChip[] = [
  {label: 'Food', note: 'Food', category: 'dining'},
  {label: 'Coffee', note: 'Coffee', category: 'dining'},
  {label: 'Ride', note: 'Ride', category: 'transport'},
  {label: 'Groceries', note: 'Groceries', category: 'groceries'},
  {label: 'Movies', note: 'Movies', category: 'entertainment'},
  {label: 'Shopping', note: 'Shopping', category: 'shopping'},
  {label: 'Rent', note: 'Rent', category: 'housing'},
  {label: 'Bills', note: 'Bills', category: 'utilities'},
  {label: 'Fun', note: 'Fun', category: 'entertainment'},
  {label: 'Health', note: 'Health', category: 'health'},
  {label: 'Apps', note: 'Apps', category: 'software'},
];

export const INCOME_NOTE_CHIPS: QuickNoteChip[] = [
  {label: 'Salary', note: 'Salary', category: 'salary'},
  {label: 'Freelance', note: 'Freelance', category: 'freelance'},
  {label: 'Gift', note: 'Gift', category: 'transfer'},
  {label: 'Refund', note: 'Refund', category: 'transfer'},
  {label: 'Transfer', note: 'Transfer', category: 'transfer'},
];

const EXPENSE_KEYWORDS: Array<{category: CategoryId; words: string[]}> = [
  {
    category: 'dining',
    words: [
      'food', 'pizza', 'burger', 'coffee', 'cafe', 'café', 'tea', 'chai', 'lunch', 'dinner',
      'breakfast', 'brunch', 'snack', 'swiggy', 'zomato', 'starbucks', 'mcd', 'kfc', 'ramen',
      'sushi', 'treat', 'matcha', 'biryani', 'momos', 'drink', 'bar', 'dessert', 'ice cream',
    ],
  },
  {
    category: 'groceries',
    words: [
      'grocer', 'market', 'veggie', 'fruit', 'milk', 'bread', 'blinkit', 'zepto', 'instamart',
      'trader', 'whole foods', 'supermarket', 'mart', 'eggs',
    ],
  },
  {
    category: 'transport',
    words: [
      'ride', 'uber', 'ola', 'rapido', 'lyft', 'metro', 'bus', 'train', 'flight', 'fuel',
      'petrol', 'diesel', 'gas', 'parking', 'auto', 'cab', 'taxi', 'toll', 'commute',
    ],
  },
  {
    category: 'shopping',
    words: [
      'shop', 'amazon', 'flipkart', 'myntra', 'zara', 'uniqlo', 'shoes', 'clothes', 'shirt',
      'dress', 'hoodie', 'gift', 'order', 'mall', 'bag',
    ],
  },
  {
    category: 'housing',
    words: ['rent', 'lease', 'deposit', 'mortgage', 'maintenance', 'flat', 'hostel', 'pg'],
  },
  {
    category: 'utilities',
    words: ['bill', 'electric', 'water', 'wifi', 'fiber', 'internet', 'recharge', 'mobile', 'jio', 'airtel', 'broadband'],
  },
  {
    category: 'entertainment',
    words: [
      'movie', 'cinema', 'netflix', 'spotify', 'youtube', 'game', 'gaming', 'steam', 'ps5',
      'concert', 'party', 'club', 'fun', 'show', 'bookmyshow', 'ticket', 'prime',
    ],
  },
  {
    category: 'software',
    words: ['app', 'software', 'icloud', 'chatgpt', 'openai', 'figma', 'notion', 'github', 'claude', 'cursor', 'domain', 'hosting', 'saas', 'adobe'],
  },
  {
    category: 'health',
    words: ['health', 'doctor', 'med', 'medicine', 'pharmacy', 'hospital', 'gym', 'fitness', 'workout', 'protein', 'therapy', 'dentist'],
  },
];

const INCOME_KEYWORDS: Array<{category: CategoryId; words: string[]}> = [
  {category: 'salary', words: ['salary', 'paycheck', 'stipend', 'wage', 'bonus', 'payroll']},
  {category: 'freelance', words: ['freelance', 'client', 'project', 'invoice', 'retainer', 'commission', 'gig']},
  {category: 'transfer', words: ['transfer', 'refund', 'cashback', 'gift', 'pocket', 'allowance', 'dad', 'mom', 'friend', 'split']},
];

export function inferCategoryFromNote(text: string, type: TransactionType): CategoryId {
  const hay = text.toLowerCase();
  const table = type === 'income' ? INCOME_KEYWORDS : EXPENSE_KEYWORDS;
  for (const row of table) {
    if (row.words.some((w) => hay.includes(w))) {
      return row.category;
    }
  }
  return type === 'income' ? 'transfer' : 'dining';
}

const EMOJI_REGEX = /\p{Extended_Pictographic}(?:\uFE0F|\u200D\p{Extended_Pictographic})*/u;

export function extractEmojiFromText(text: string): string | null {
  const match = text.match(EMOJI_REGEX);
  return match ? match[0] : null;
}

export function stripEmojis(text: string): string {
  return text.replace(new RegExp(EMOJI_REGEX.source, 'gu'), '').replace(/\s+/g, ' ').trim();
}

export function getInitials(text: string, fallback = 'RX'): string {
  const clean = stripEmojis(text);
  if (!clean) return fallback;
  const parts = clean.split(/\s+/).filter(Boolean);
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0] ?? ''}${parts[1][0] ?? ''}`.toUpperCase();
}
