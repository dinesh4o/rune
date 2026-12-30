import React, {useEffect, useState} from 'react';
import {motion} from 'framer-motion';

interface AnimatedBalanceProps {
  sign: string;
  symbol: string;
  whole: string;
  decimals: string;
  hidden: boolean;
  onToggle?: () => void;
}

const MASK_CHARS = ['*', '#'];

function maskPatternChar(ch: string, index: number): string {
  if (!/\d/.test(ch)) return ch;
  return MASK_CHARS[index % MASK_CHARS.length];
}

/**
 * Crisp * and # cipher hide/reveal animation for the hero Total balance:
 * - Hide: digits scramble rapidly into alternating * and # symbols (keeps exact width!)
 * - Reveal: symbols decode smoothly left-to-right back into the real digits with an amber glint
 */
export const AnimatedBalance: React.FC<AnimatedBalanceProps> = ({
  sign,
  symbol,
  whole,
  decimals,
  hidden,
  onToggle,
}) => {
  const [renderedWhole, setRenderedWhole] = useState(() =>
    hidden
      ? whole
          .split('')
          .map((ch, i) => maskPatternChar(ch, i))
          .join('')
      : whole,
  );
  const [renderedDec, setRenderedDec] = useState(() =>
    hidden
      ? decimals
          .split('')
          .map((ch, i) => maskPatternChar(ch, i + 1))
          .join('')
      : decimals,
  );
  const [scrambleTick, setScrambleTick] = useState(0);

  useEffect(() => {
    const totalFrames = 12;
    let frame = 0;
    const wholeTarget = whole.split('');
    const decTarget = decimals.split('');

    const id = window.setInterval(() => {
      frame += 1;
      const progress = frame / totalFrames;

      const nextWhole = wholeTarget
        .map((ch, i) => {
          if (!/\d/.test(ch)) return ch;
          const threshold = (i + 1) / (wholeTarget.length + 1);
          if (progress >= threshold) {
            return hidden ? maskPatternChar(ch, i) : ch;
          }
          return MASK_CHARS[(frame + i) % MASK_CHARS.length];
        })
        .join('');

      const nextDec = decTarget
        .map((ch, i) => {
          if (!/\d/.test(ch)) return ch;
          const threshold = (wholeTarget.length + i + 1) / (wholeTarget.length + decTarget.length + 1);
          if (progress >= threshold) {
            return hidden ? maskPatternChar(ch, i + 1) : ch;
          }
          return MASK_CHARS[(frame + i + 1) % MASK_CHARS.length];
        })
        .join('');

      setRenderedWhole(nextWhole);
      setRenderedDec(nextDec);

      if (frame >= totalFrames) {
        window.clearInterval(id);
        setRenderedWhole(
          hidden
            ? wholeTarget.map((ch, i) => maskPatternChar(ch, i)).join('')
            : whole,
        );
        setRenderedDec(
          hidden
            ? decTarget.map((ch, i) => maskPatternChar(ch, i + 1)).join('')
            : decimals,
        );
      }
    }, 34);

    setScrambleTick((t) => t + 1);
    return () => window.clearInterval(id);
  }, [hidden, whole, decimals]);

  return (
    <motion.button
      type="button"
      onClick={() => {
        if (!onToggle) return;
        try {
          navigator.vibrate?.(6);
        } catch {
          // Optional subtle detent
        }
        onToggle();
      }}
      whileTap={onToggle ? {scale: 0.97} : undefined}
      aria-label={hidden ? 'Reveal total balance' : 'Hide total balance'}
      className="relative z-10 mt-2.5 px-3 py-1 rounded-2xl inline-flex items-baseline justify-center gap-0.5 font-display font-bold tracking-[-0.04em] tabular-nums leading-none cursor-pointer select-none overflow-hidden"
    >
      {/* Crisp anchored currency symbol */}
      <span className="relative z-20 text-[50px] sm:text-[58px] text-[#111113] dark:text-white shrink-0 mr-0.5">
        {!hidden && sign}
        {symbol}
      </span>

      {/* Whole digits ↔ * and # cipher */}
      <motion.span
        key={`whole-${scrambleTick}`}
        initial={{opacity: 0.72, y: hidden ? -4 : 4}}
        animate={{opacity: 1, y: 0}}
        transition={{duration: 0.28, ease: [0.22, 1, 0.36, 1]}}
        className={`relative z-20 text-[50px] sm:text-[58px] ${
          hidden
            ? 'text-[#111113]/80 dark:text-white/85 tracking-[0.02em]'
            : 'text-[#111113] dark:text-white'
        }`}
      >
        {renderedWhole}
      </motion.span>

      {/* Decimals ↔ * and # cipher */}
      {renderedDec && (
        <motion.span
          key={`dec-${scrambleTick}`}
          initial={{opacity: 0.55, y: hidden ? -3 : 3}}
          animate={{opacity: 1, y: 0}}
          transition={{duration: 0.3, ease: [0.22, 1, 0.36, 1]}}
          className={`relative z-20 text-[31px] sm:text-[36px] font-semibold ${
            hidden
              ? 'text-[#A1A1AA] dark:text-[#6B6B76] tracking-[0.02em]'
              : 'text-[#A1A1AA] dark:text-[#555560]'
          }`}
        >
          {renderedDec}
        </motion.span>
      )}

      {/* Subtle fast amber glint sweep on toggle */}
      <motion.span
        key={`glint-${scrambleTick}`}
        aria-hidden="true"
        initial={{x: '-120%', opacity: 0}}
        animate={{x: '140%', opacity: [0, 0.5, 0]}}
        transition={{duration: 0.48, ease: [0.22, 1, 0.36, 1]}}
        className="pointer-events-none absolute inset-y-0 left-0 w-1/2 -skew-x-18 z-30"
        style={{
          background:
            'linear-gradient(90deg, transparent 0%, rgba(79, 114, 150, 0.28) 50%, transparent 100%)',
          filter: 'blur(8px)',
        }}
      />
    </motion.button>
  );
};
