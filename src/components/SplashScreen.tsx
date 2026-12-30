import React, {useEffect, useState} from 'react';
import {motion} from 'framer-motion';

interface SplashScreenProps {
  onComplete: () => void;
}

/**
 * Clean whole-icon splash screen (no slicing) using the slate-blue Rune wallet icon.
 */
export const SplashScreen: React.FC<SplashScreenProps> = ({onComplete}) => {
  const [exiting, setExiting] = useState(false);

  useEffect(() => {
    const exitTimer = window.setTimeout(() => setExiting(true), 1080);
    const doneTimer = window.setTimeout(() => onComplete(), 1400);
    return () => {
      window.clearTimeout(exitTimer);
      window.clearTimeout(doneTimer);
    };
  }, [onComplete]);

  return (
    <div
      className={`fixed inset-0 z-[100] flex flex-col items-center justify-center bg-[#F5F8FC] dark:bg-[#07070A] text-[#111113] dark:text-white transition-all duration-300 ease-out ${
        exiting ? 'opacity-0 scale-[1.03] pointer-events-none' : 'opacity-100 scale-100'
      }`}
      aria-label="Loading rune"
    >
      {/* Subtle slate-blue ambient halo */}
      <motion.div
        aria-hidden="true"
        initial={{opacity: 0, scale: 0.72}}
        animate={{opacity: [0.3, 0.65, 0.45], scale: [0.85, 1.1, 1]}}
        transition={{duration: 1.15, ease: 'easeOut'}}
        className="pointer-events-none absolute w-[320px] h-[320px] rounded-full"
        style={{
          background:
            'radial-gradient(circle, rgba(79,114,150,0.32) 0%, rgba(55,87,122,0.12) 48%, transparent 74%)',
          filter: 'blur(30px)',
        }}
      />

      <div className="relative z-10 flex flex-col items-center">
        {/* Whole icon smooth spring reveal + glossy shimmer */}
        <motion.div
          initial={{scale: 0.74, opacity: 0, y: 12}}
          animate={{scale: 1, opacity: 1, y: 0}}
          transition={{type: 'spring', stiffness: 280, damping: 22}}
          className="relative w-[108px] h-[108px] rounded-[27px] overflow-hidden shadow-[0_22px_50px_rgba(36,60,90,0.26)] dark:shadow-[0_24px_60px_rgba(79,114,150,0.34)]"
        >
          <img
            src="/logo/rune-app-icon.png"
            alt="rune"
            className="w-full h-full object-contain"
            draggable={false}
          />
          <motion.div
            aria-hidden="true"
            initial={{x: '-130%'}}
            animate={{x: '140%'}}
            transition={{delay: 0.25, duration: 0.68, ease: [0.22, 1, 0.36, 1]}}
            className="pointer-events-none absolute inset-0"
            style={{
              background:
                'linear-gradient(110deg, transparent 36%, rgba(255,255,255,0.48) 50%, transparent 64%)',
            }}
          />
        </motion.div>

        {/* Centered clean lowercase wordmark */}
        <motion.span
          initial={{opacity: 0, y: 8}}
          animate={{opacity: 1, y: 0}}
          transition={{delay: 0.18, duration: 0.38, ease: [0.16, 1, 0.3, 1]}}
          className="mt-4 font-display text-[38px] font-bold tracking-[-0.045em] leading-none text-[#111113] dark:text-white"
        >
          rune<span className="text-[#4F7296] dark:text-[#8FB4D9]">.</span>
        </motion.span>

        {/* Minimal hairline progress sweep */}
        <div className="mt-6 w-24 h-[3px] rounded-full bg-black/[0.08] dark:bg-white/[0.14] overflow-hidden">
          <motion.div
            initial={{x: '-100%'}}
            animate={{x: '0%'}}
            transition={{duration: 1.0, ease: [0.22, 1, 0.36, 1]}}
            className="w-full h-full rounded-full"
            style={{background: 'linear-gradient(90deg, #4F7296 0%, #243C5A 100%)'}}
          />
        </div>
      </div>
    </div>
  );
};
