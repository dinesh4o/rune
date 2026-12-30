import type {SwipeGlowId, SwipeGlowPreference} from '../types';

export interface SwipeGlowPalette {
  id: SwipeGlowId;
  label: string;
  swatch: string;
  leftGlow: string;
  centerGlow: string;
  rightGlow: string;
  trackFill: string;
  thumbTint: string;
  accentHex: string;
  badgeBg: string;
  badgeText: string;
  cardSheen: string;
}

export const SWIPE_GLOW_PALETTES: Record<SwipeGlowId, SwipeGlowPalette> = {
  // Exact uploaded video palette: emerald left + warm white core + coral-orange right
  emerald: {
    id: 'emerald',
    label: 'Emerald',
    swatch: 'linear-gradient(120deg, #10B981, #FDE68A, #F97316)',
    leftGlow: 'rgba(16, 185, 129, 0.92)',
    centerGlow: 'rgba(255, 250, 238, 0.96)',
    rightGlow: 'rgba(239, 68, 68, 0.88)',
    trackFill: 'linear-gradient(90deg, rgba(16,185,129,0.22) 0%, rgba(52,211,153,0.42) 60%, rgba(251,191,36,0.35) 100%)',
    thumbTint: '#A7F3D0',
    accentHex: '#34D399',
    badgeBg: 'rgba(16, 185, 129, 0.16)',
    badgeText: '#6EE7B7',
    cardSheen: 'rgba(110, 231, 183, 0.22)',
  },
  // Signature FamPay electric amber + peach + hot magenta
  sunset: {
    id: 'sunset',
    label: 'Amber',
    swatch: 'linear-gradient(120deg, #37577A, #FB923C, #EC4899)',
    leftGlow: 'rgba(79, 114, 150, 0.92)',
    centerGlow: 'rgba(255, 248, 224, 0.96)',
    rightGlow: 'rgba(236, 72, 153, 0.88)',
    trackFill: 'linear-gradient(90deg, rgba(79,114,150,0.22) 0%, rgba(251,146,60,0.42) 60%, rgba(236,72,153,0.34) 100%)',
    thumbTint: '#FDE68A',
    accentHex: '#37577A',
    badgeBg: 'rgba(79, 114, 150, 0.16)',
    badgeText: '#FCD34D',
    cardSheen: 'rgba(79, 114, 150, 0.24)',
  },
  // Electric cyan + sky + indigo
  aurora: {
    id: 'aurora',
    label: 'Aurora',
    swatch: 'linear-gradient(120deg, #06B6D4, #E0F2FE, #6366F1)',
    leftGlow: 'rgba(6, 182, 212, 0.92)',
    centerGlow: 'rgba(224, 247, 255, 0.96)',
    rightGlow: 'rgba(99, 102, 241, 0.9)',
    trackFill: 'linear-gradient(90deg, rgba(6,182,212,0.22) 0%, rgba(56,189,248,0.42) 60%, rgba(129,140,248,0.36) 100%)',
    thumbTint: '#BAE6FD',
    accentHex: '#38BDF8',
    badgeBg: 'rgba(56, 189, 248, 0.16)',
    badgeText: '#7DD3FC',
    cardSheen: 'rgba(56, 189, 248, 0.24)',
  },
  // Neon violet + ice + lime mint
  violet: {
    id: 'violet',
    label: 'Prism',
    swatch: 'linear-gradient(120deg, #8B5CF6, #F5D0FE, #2DD4BF)',
    leftGlow: 'rgba(139, 92, 246, 0.92)',
    centerGlow: 'rgba(250, 245, 255, 0.96)',
    rightGlow: 'rgba(45, 212, 191, 0.88)',
    trackFill: 'linear-gradient(90deg, rgba(139,92,246,0.24) 0%, rgba(217,70,239,0.38) 55%, rgba(45,212,191,0.34) 100%)',
    thumbTint: '#DDD6FE',
    accentHex: '#C084FC',
    badgeBg: 'rgba(168, 85, 247, 0.18)',
    badgeText: '#D8B4FE',
    cardSheen: 'rgba(192, 132, 252, 0.24)',
  },
  // Clean titanium mono frost
  frost: {
    id: 'frost',
    label: 'Frost',
    swatch: 'linear-gradient(120deg, #94A3B8, #FFFFFF, #64748B)',
    leftGlow: 'rgba(203, 213, 225, 0.72)',
    centerGlow: 'rgba(255, 255, 255, 0.96)',
    rightGlow: 'rgba(148, 163, 184, 0.72)',
    trackFill: 'linear-gradient(90deg, rgba(255,255,255,0.12) 0%, rgba(255,255,255,0.26) 65%, rgba(255,255,255,0.18) 100%)',
    thumbTint: '#FFFFFF',
    accentHex: '#F8FAFC',
    badgeBg: 'rgba(255, 255, 255, 0.12)',
    badgeText: '#F1F5F9',
    cardSheen: 'rgba(255, 255, 255, 0.22)',
  },
};

export const SWIPE_GLOW_IDS: SwipeGlowId[] = ['emerald', 'sunset', 'aurora', 'violet', 'frost'];

export const SWIPE_GLOW_OPTIONS: Array<{id: SwipeGlowPreference; label: string; swatch: string}> = [
  {
    id: 'random',
    label: 'Random',
    swatch: 'conic-gradient(from 0deg, #37577A, #10B981, #38BDF8, #8B5CF6, #EC4899, #37577A)',
  },
  ...SWIPE_GLOW_IDS.map((id) => ({
    id,
    label: SWIPE_GLOW_PALETTES[id].label,
    swatch: SWIPE_GLOW_PALETTES[id].swatch,
  })),
];

export function resolveSwipeGlow(_pref?: SwipeGlowPreference): SwipeGlowId {
  return 'frost';
}
