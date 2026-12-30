import React from 'react';

export interface ServiceBrand {
  key: string;
  label: string;
  logoSrc: string;
  bg: string;
  padded?: boolean;
}

const BRANDS: Array<{
  key: string;
  match: string[];
  label: string;
  logoSrc: string;
  bg: string;
  padded?: boolean;
}> = [
  {
    key: 'netflix',
    match: ['netflix'],
    label: 'Netflix',
    logoSrc: '/logos/netflix-mark.svg',
    bg: '#141414',
    padded: true,
  },
  {
    key: 'spotify',
    match: ['spotify'],
    label: 'Spotify',
    logoSrc: '/logos/spotify-mark.svg',
    bg: '#111113',
    padded: true,
  },
  {
    key: 'icloud',
    match: ['icloud'],
    label: 'iCloud+',
    logoSrc: '/logos/icloud-mark.svg',
    bg: '#FFFFFF',
    padded: true,
  },
  {
    key: 'apple',
    match: ['apple', 'macbook', 'iphone', 'airpods'],
    label: 'Apple',
    logoSrc: '/logos/apple-mark.svg',
    bg: '#111113',
    padded: true,
  },
  {
    key: 'figma',
    match: ['figma'],
    label: 'Figma',
    logoSrc: '/logos/figma.png',
    bg: '#FFFFFF',
    padded: true,
  },
  {
    key: 'notion',
    match: ['notion'],
    label: 'Notion',
    logoSrc: '/logos/notion-mark.svg',
    bg: '#FFFFFF',
    padded: true,
  },
  {
    key: 'openai',
    match: ['chatgpt', 'openai'],
    label: 'OpenAI',
    logoSrc: '/logos/openai.png',
    bg: '#FFFFFF',
    padded: true,
  },
  {
    key: 'amazon',
    match: ['amazon', 'prime', 'aws'],
    label: 'Amazon Prime',
    logoSrc: '/logos/amazon.png',
    bg: '#FFFFFF',
    padded: true,
  },
  {
    key: 'youtube',
    match: ['youtube'],
    label: 'YouTube',
    logoSrc: '/logos/youtube-mark.svg',
    bg: '#FFFFFF',
    padded: true,
  },
  {
    key: 'gdrive',
    match: ['google drive', 'drive', 'gdrive'],
    label: 'Google Drive',
    logoSrc: '/logos/googledrive-mark.svg',
    bg: '#FFFFFF',
    padded: true,
  },
  {
    key: 'gmail',
    match: ['gmail', 'mail'],
    label: 'Gmail',
    logoSrc: '/logos/gmail.png',
    bg: '#FFFFFF',
    padded: true,
  },
  {
    key: 'dropbox',
    match: ['dropbox'],
    label: 'Dropbox',
    logoSrc: '/logos/dropbox-mark.svg',
    bg: '#FFFFFF',
    padded: true,
  },
  {
    key: 'github',
    match: ['github'],
    label: 'GitHub',
    logoSrc: '/logos/github-mark.svg',
    bg: '#FFFFFF',
    padded: true,
  },
];

export function matchServiceBrand(name: string): ServiceBrand | null {
  const lower = name.trim().toLowerCase();
  if (!lower) return null;
  for (const b of BRANDS) {
    if (b.match.some((kw) => lower.includes(kw))) {
      return {
        key: b.key,
        label: b.label,
        logoSrc: b.logoSrc,
        bg: b.bg,
        padded: b.padded,
      };
    }
  }
  return null;
}

interface ServiceLogoProps {
  name: string;
  size?: 'sm' | 'md' | 'lg' | 'xl';
  fallbackInitial?: string;
  fallbackBg?: string;
  fallbackFg?: string;
  customLogoUrl?: string;
}

export const ServiceLogo: React.FC<ServiceLogoProps> = ({
  name,
  size = 'md',
  fallbackInitial,
  fallbackBg = '#18181B',
  fallbackFg = '#FFFFFF',
  customLogoUrl,
}) => {
  const brand = matchServiceBrand(name);
  const dims =
    size === 'sm'
      ? 'w-8 h-8 rounded-[10px]'
      : size === 'xl'
      ? 'w-[72px] h-[72px] rounded-[22px]'
      : size === 'lg'
      ? 'w-14 h-14 rounded-[18px]'
      : 'w-10 h-10 rounded-[13px]';
  const padCls =
    size === 'sm'
      ? 'p-1.5'
      : size === 'xl'
      ? 'p-3.5'
      : size === 'lg'
      ? 'p-2.5'
      : 'p-2';

  if (customLogoUrl) {
    return (
      <span
        className={`${dims} shrink-0 inline-flex items-center justify-center overflow-hidden bg-white dark:bg-[#1A1A22] ring-1 ring-black/[0.06] dark:ring-white/[0.1]`}
        aria-label={name}
      >
        <img src={customLogoUrl} alt={name} className="w-full h-full object-cover" />
      </span>
    );
  }

  if (brand) {
    return (
      <span
        className={`${dims} ${brand.padded ? padCls : ''} shrink-0 inline-flex items-center justify-center overflow-hidden ring-1 ring-black/[0.07] dark:ring-white/[0.1] shadow-[0_2px_10px_rgba(0,0,0,0.08)]`}
        style={{backgroundColor: brand.bg}}
        aria-label={brand.label}
      >
        <img
          src={brand.logoSrc}
          alt={brand.label}
          className="w-full h-full object-contain"
          loading="eager"
          draggable={false}
        />
      </span>
    );
  }

  return (
    <span
      className={`${dims} shrink-0 inline-flex items-center justify-center font-display font-bold shadow-[0_2px_8px_rgba(0,0,0,0.08)]`}
      style={{backgroundColor: fallbackBg, color: fallbackFg}}
      aria-label={name}
    >
      <span
        className={
          size === 'sm'
            ? 'text-xs'
            : size === 'xl'
            ? 'text-2xl'
            : size === 'lg'
            ? 'text-xl'
            : 'text-sm'
        }
      >
        {(fallbackInitial || name.trim().charAt(0) || 'R').toUpperCase()}
      </span>
    </span>
  );
};
