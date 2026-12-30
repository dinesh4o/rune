import React, {useEffect} from 'react';
import {
  AnimatePresence,
  motion,
  useDragControls,
  useMotionValue,
  useTransform,
} from 'framer-motion';
import {X} from 'lucide-react';

interface ModalSheetProps {
  open: boolean;
  onClose: () => void;
  title: string;
  children: React.ReactNode;
  maxWidthClass?: string;
}

/**
 * Reusable mobile-first draggable bottom sheet:
 * Drag the top handle/header downward to smoothly dismiss with live backdrop dimming.
 */
export const ModalSheet: React.FC<ModalSheetProps> = ({
  open,
  onClose,
  title,
  children,
  maxWidthClass = 'max-w-[460px]',
}) => {
  const dragControls = useDragControls();
  const y = useMotionValue(0);
  const backdropOpacity = useTransform(y, [0, 280], [1, 0]);
  const handleScaleX = useTransform(y, [0, 160], [1, 1.3]);

  useEffect(() => {
    if (!open) return;
    y.set(0);
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    document.body.style.overflow = 'hidden';
    return () => {
      window.removeEventListener('keydown', onKey);
      document.body.style.overflow = '';
    };
  }, [open, onClose, y]);

  return (
    <AnimatePresence>
      {open && (
        <div
          className="fixed inset-0 z-50 flex items-end sm:items-center justify-center p-0 sm:p-4"
          role="dialog"
          aria-modal="true"
          aria-label={title}
        >
          <motion.div
            key="modal-sheet-backdrop"
            initial={{opacity: 0}}
            animate={{opacity: 1}}
            exit={{opacity: 0}}
            transition={{duration: 0.22}}
            style={{opacity: backdropOpacity}}
            onClick={onClose}
            className="absolute inset-0 bg-black/65 backdrop-blur-[6px]"
          />

          <motion.div
            key="modal-sheet-panel"
            initial={{y: '100%', opacity: 0.9}}
            animate={{y: 0, opacity: 1}}
            exit={{y: '100%', opacity: 0.7}}
            transition={{type: 'spring', stiffness: 380, damping: 36, mass: 0.9}}
            drag="y"
            dragListener={false}
            dragControls={dragControls}
            dragConstraints={{top: 0, bottom: 0}}
            dragElastic={{top: 0.04, bottom: 0.85}}
            style={{y}}
            onDragEnd={(_, info) => {
              if (info.offset.y > 105 || info.velocity.y > 400) {
                onClose();
              }
            }}
            className={`relative z-10 w-full ${maxWidthClass} lg:max-w-[600px] max-h-[90dvh] flex flex-col rounded-t-[32px] sm:rounded-[28px] bg-white dark:bg-[#0D0D12] text-[#111113] dark:text-[#FAFAFA] border-t sm:border border-black/[0.08] dark:border-white/[0.1] shadow-[0_-18px_60px_rgba(0,0,0,0.28)] dark:shadow-[0_-18px_60px_rgba(0,0,0,0.65)] overflow-hidden`}
          >
            {/* Dedicated drag handle & header */}
            <div
              onPointerDown={(e) => dragControls.start(e)}
              className="touch-none cursor-grab active:cursor-grabbing lg:cursor-default shrink-0 select-none"
            >
              <div className="pt-3 pb-1 flex justify-center lg:hidden">
                <motion.span
                  style={{scaleX: handleScaleX}}
                  className="w-11 h-1.5 rounded-full bg-black/15 dark:bg-white/25"
                  aria-hidden="true"
                />
              </div>

              <div className="flex items-center justify-between px-6 pt-2 pb-3.5 border-b border-black/[0.06] dark:border-white/[0.07]">
                <h2 className="font-display text-[19px] font-bold tracking-[-0.02em]">{title}</h2>
                <button
                  type="button"
                  onPointerDown={(e) => e.stopPropagation()}
                  onClick={onClose}
                  aria-label="Close modal"
                  className="w-9 h-9 rounded-full bg-black/[0.06] dark:bg-white/[0.08] hover:bg-black/[0.1] dark:hover:bg-white/[0.14] inline-flex items-center justify-center transition-colors cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
            </div>

            <div className="flex-1 min-h-0 overflow-y-auto overscroll-contain no-scrollbar px-6 py-5 touch-pan-y">
              {children}
            </div>
          </motion.div>
        </div>
      )}
    </AnimatePresence>
  );
};
