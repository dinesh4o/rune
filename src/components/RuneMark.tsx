import React from 'react';

interface RuneMarkProps {
  size?: 'xs' | 'sm' | 'md' | 'lg' | 'xl';
  variant?: 'badge' | 'bare';
  invert?: boolean;
  className?: string;
}

/**
 * Original geometric Rune brand emblem harmonized with the existing
 * warm ink (#18181B), obsidian, and vibrant orange (#FFB800) palette.
 */
export const RuneMark: React.FC<RuneMarkProps> = ({
  size = 'md',
  variant = 'badge',
  invert = false,
  className = '',
}) => {
  const dims =
    size === 'xs'
      ? 'w-6 h-6'
      : size === 'sm'
      ? 'w-8 h-8'
      : size === 'md'
      ? 'w-10 h-10'
      : size === 'lg'
      ? 'w-14 h-14'
      : 'w-20 h-20';

  return (
    <span
      className={`${dims} inline-flex items-center justify-center shrink-0 overflow-hidden rounded-[26%] ${
        variant === 'badge'
          ? 'shadow-[0_6px_18px_rgba(249,115,22,0.22)]'
          : ''
      } ${invert ? 'ring-1 ring-white/20' : ''} ${className}`}
    >
      <img
        src="/logo/rune-app-icon.png"
        alt="rune"
        className="w-full h-full object-contain"
        draggable={false}
      />
    </span>
  );
};

export type CompanionPose = 'calm' | 'watch' | 'happy' | 'plane' | 'saving';

interface RuneCompanionProps {
  pose?: CompanionPose;
  onDark?: boolean;
  className?: string;
}

/**
 * Cute floating glossy coin-buddy charm in Rune's warm amber & cream palette.
 */
export const RuneCompanion: React.FC<RuneCompanionProps> = ({
  pose = 'calm',
  onDark = false,
  className = 'w-16 h-16',
}) => {
  return (
    <svg
      viewBox="0 0 96 96"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={`${pose === 'watch' || pose === 'happy' ? 'animate-gentle-float' : ''} ${className}`}
      aria-hidden="true"
    >
      <defs>
        <radialGradient id="rc-body" cx="35%" cy="28%" r="74%">
          <stop offset="0%" stopColor="#FFE17D" />
          <stop offset="55%" stopColor="#FFB800" />
          <stop offset="100%" stopColor="#E08B00" />
        </radialGradient>
        <radialGradient id="rc-halo" cx="50%" cy="50%" r="50%">
          <stop offset="0%" stopColor="#FFB800" stopOpacity={onDark ? '0.32' : '0.26'} />
          <stop offset="100%" stopColor="#FFB800" stopOpacity="0" />
        </radialGradient>
        <linearGradient id="rc-gloss" x1="28" y1="22" x2="62" y2="56" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#FFFFFF" stopOpacity="0.58" />
          <stop offset="100%" stopColor="#FFFFFF" stopOpacity="0" />
        </linearGradient>
      </defs>

      {/* Soft amber halo */}
      <circle cx="48" cy="50" r="40" fill="url(#rc-halo)" />

      {/* Ground shadow */}
      <ellipse
        cx="48"
        cy="82"
        rx="20"
        ry="4.5"
        fill={onDark ? '#000000' : '#111113'}
        fillOpacity={onDark ? '0.35' : '0.09'}
      />

      {/* Little sparkle stars */}
      <path d="M18 28L19.5 32.5L24 34L19.5 35.5L18 40L16.5 35.5L12 34L16.5 32.5L18 28Z" fill="#FFB800" />
      <path d="M77 20L78 23L81 24L78 25L77 28L76 25L73 24L76 23L77 20Z" fill="#FBBF24" />
      <circle cx="79" cy="60" r="2.8" fill="#F59E0B" fillOpacity="0.65" />

      {/* Cute rounded squircle buddy */}
      <rect x="20" y="22" width="56" height="52" rx="26" fill="url(#rc-body)" />
      {/* Glossy top sheen */}
      <ellipse cx="41" cy="33" rx="16" ry="7.5" fill="url(#rc-gloss)" transform="rotate(-12 41 33)" />

      {/* Rosy cheeks */}
      <ellipse cx="32" cy="55" rx="4.8" ry="2.8" fill="#F97316" fillOpacity="0.45" />
      <ellipse cx="64" cy="55" rx="4.8" ry="2.8" fill="#F97316" fillOpacity="0.45" />

      {/* Cute expressive eyes */}
      {pose === 'happy' || pose === 'saving' ? (
        <>
          <path d="M34 48C35.8 44.5 39.2 44.5 41 48" stroke="#18181B" strokeWidth="3" strokeLinecap="round" />
          <path d="M55 48C56.8 44.5 60.2 44.5 62 48" stroke="#18181B" strokeWidth="3" strokeLinecap="round" />
        </>
      ) : (
        <>
          <circle cx="38" cy="48" r="3.6" fill="#18181B" />
          <circle cx="39.1" cy="46.7" r="1.2" fill="#FFFFFF" />
          <circle cx="58" cy="48" r="3.6" fill="#18181B" />
          <circle cx="59.1" cy="46.7" r="1.2" fill="#FFFFFF" />
        </>
      )}

      {/* Happy tiny smile */}
      <path d="M43.5 55.5C45.5 58.5 50.5 58.5 52.5 55.5" stroke="#18181B" strokeWidth="2.8" strokeLinecap="round" />

      {/* Tiny cute leaf/crown sprout */}
      <path d="M48 22C48 16 53 12 58 13C57 18 53 21.5 48 22Z" fill="#22C55E" />
      <path d="M48 22C47 17.5 43.5 15 40 15.5C41 19.5 44 21.5 48 22Z" fill="#16A34A" />
    </svg>
  );
};
