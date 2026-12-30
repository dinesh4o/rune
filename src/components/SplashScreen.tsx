import React, {useEffect, useState} from 'react';
import {motion} from 'framer-motion';

interface SplashScreenProps {
  onComplete: () => void;
}

/**
 * Sliced & glossy domed splash animation using the new Rune wallet icon.
 * Three diagonal/horizontal slices slide smoothly into place, lock with a
 * subtle specular dome sheen, and settle cleanly over the lowercase wordmark.
 */
export const SplashScreen: React.FC<SplashScreenProps> = ({onComplete}) => {
  const [exiting, setExiting] = useState(false);

  useEffect(() => {
    const exitTimer = window.setTimeout(() => setExiting(true), 1240);
    const doneTimer = window.setTimeout(() => onComplete(), 1560);
    return () => {
      window.clearTimeout(exitTimer);
      window.clearTimeout(doneTimer);
    };
  }, [onComplete]);

  return (
    <div
      className={`fixed inset-0 z-[100] flex flex-col items-center justify-center bg-[#FCF7F4] dark:bg-[#07070A] text-[#111113] dark:text-white transition-all duration-300 ease-out ${
        exiting ? 'opacity-0 scale-[1.04] pointer-events-none' : 'opacity-100 scale-100'
      }`}
      aria-label="Loading rune"
    >
      {/* Warm orange ambient aura matching the wallet icon */}
      <motion.div
        aria-hidden="true"
        initial={{opacity: 0, scale: 0.6}}
        animate={{opacity: [0.3, 0.72, 0.48], scale: [0.8, 1.12, 1]}}
        transition={{duration: 1.25, ease: 'easeOut'}}
        className="pointer-events-none absolute w-[340px] h-[340px] rounded-full"
        style={{
          background:
            'radial-gradient(circle, rgba(255,144,10,0.28) 0%, rgba(255,184,0,0.12) 45%, transparent 74%)',
          filter: 'blur(30px)',
        }}
      />

      <div className="relative z-10 flex flex-col items-center">
        {/* 3-slice interlocking & domed glossy wallet icon reveal */}
        <motion.div
          initial={{scale: 0.82, rotate: -4}}
          animate={{scale: 1, rotate: 0}}
          transition={{type: 'spring', stiffness: 260, damping: 20}}
          className="relative w-[112px] h-[112px] rounded-[28px] shadow-[0_20px_48px_rgba(249,115,22,0.28)] dark:shadow-[0_24px_60px_rgba(255,144,10,0.34)]"
        >
          {/* Slice 1 — Top card flap */}
          <motion.img
            src="/logo/rune-app-icon.png"
            alt="rune"
            draggable={false}
            initial={{x: -18, y: -14, opacity: 0}}
            animate={{x: 0, y: 0, opacity: 1}}
            transition={{duration: 0.48, ease: [0.16, 1, 0.3, 1]}}
            className="absolute inset-0 w-full h-full object-contain"
            style={{clipPath: 'inset(0 0 65% 0)'}}
          />

          {/* Slice 2 — Middle wallet body */}
          <motion.img
            src="/logo/rune-app-icon.png"
            alt=""
            aria-hidden="true"
            draggable={false}
            initial={{x: 20, opacity: 0}}
            animate={{x: 0, opacity: 1}}
            transition={{delay: 0.08, duration: 0.48, ease: [0.16, 1, 0.3, 1]}}
            className="absolute inset-0 w-full h-full object-contain"
            style={{clipPath: 'inset(34% 0 32% 0)'}}
          />

          {/* Slice 3 — Bottom wave base */}
          <motion.img
            src="/logo/rune-app-icon.png"
            alt=""
            aria-hidden="true"
            draggable={false}
            initial={{x: -16, y: 14, opacity: 0}}
            animate={{x: 0, y: 0, opacity: 1}}
            transition={{delay: 0.16, duration: 0.48, ease: [0.16, 1, 0.3, 1]}}
            className="absolute inset-0 w-full h-full object-contain"
            style={{clipPath: 'inset(67% 0 0 0)'}}
          />

          {/* Glossy domed glass highlight sweeping across */}
          <motion.div
            aria-hidden="true"
            initial={{opacity: 0}}
            animate={{opacity: [0, 0.9, 0.35]}}
            transition={{delay: 0.38, duration: 0.72, ease: 'easeOut'}}
            className="pointer-events-none absolute inset-0 rounded-[28px] overflow-hidden"
            style={{
              background:
                'radial-gradient(ellipse 90% 55% at 32% 14%, rgba(255,255,255,0.58) 0%, rgba(255,255,255,0.12) 48%, transparent 72%)',
              boxShadow: 'inset 0 1px 0 rgba(255,255,255,0.65), inset 0 -1px 0 rgba(234,88,12,0.18)',
            }}
          />

          {/* Specular diagonal shimmer */}
          <motion.div
            aria-hidden="true"
            initial={{x: '-130%'}}
            animate={{x: '140%'}}
            transition={{delay: 0.42, duration: 0.68, ease: [0.22, 1, 0.36, 1]}}
            className="pointer-events-none absolute inset-0 rounded-[28px]"
            style={{
              background:
                'linear-gradient(110deg, transparent 35%, rgba(255,255,255,0.55) 50%, transparent 65%)',
              mixBlendMode: 'overlay',
            }}
          />
        </motion.div>

        {/* Centered clean lowercase wordmark */}
        <motion.span
          initial={{opacity: 0, y: 10, letterSpacing: '0.02em'}}
          animate={{opacity: 1, y: 0, letterSpacing: '-0.045em'}}
          transition={{delay: 0.28, duration: 0.44, ease: [0.16, 1, 0.3, 1]}}
          className="mt-4 font-display text-[38px] font-bold leading-none text-[#111113] dark:text-white"
        >
          rune<span className="text-[#FF7A00]">.</span>
        </motion.span>

        {/* Minimal hairline progress sweep */}
        <div className="mt-6 w-24 h-[3px] rounded-full bg-black/[0.08] dark:bg-white/[0.14] overflow-hidden">
          <motion.div
            initial={{x: '-100%'}}
            animate={{x: '0%'}}
            transition={{duration: 1.15, ease: [0.22, 1, 0.36, 1]}}
            className="w-full h-full rounded-full"
            style={{background: 'linear-gradient(90deg, #FFB800 0%, #FF6A00 100%)'}}
          />
        </div>
      </div>
    </div>
  );
};
