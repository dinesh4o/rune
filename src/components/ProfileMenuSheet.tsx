import React, {useEffect, useRef, useState} from 'react';
import {
  AnimatePresence,
  motion,
  useDragControls,
  useMotionValue,
  useTransform,
} from 'framer-motion';
import {
  Bell,
  ChevronRight,
  Cloud,
  CreditCard,
  Crown,
  Gift,
  HelpCircle,
  LogOut,
  Pencil,
  Repeat,
  Settings,
  Shield,
  Users,
} from 'lucide-react';
import type {TabId, UserProfile} from '../types';

interface ProfileMenuSheetProps {
  open: boolean;
  onClose: () => void;
  profile: UserProfile;
  familyName: string;
  isFounder?: boolean;
  onOpenFounderConsole?: () => void;
  onUpdateProfile?: (patch: Partial<UserProfile>) => void;
  onOpenCloudBackup: () => void;
  onNavigate: (tab: TabId) => void;
  onSignOut: () => void;
}

interface MenuRowProps {
  icon: React.ComponentType<{className?: string; strokeWidth?: number}>;
  title: string;
  subtitle?: string;
  rightText?: string;
  rightNode?: React.ReactNode;
  accentIcon?: boolean;
  onClick: () => void;
}

const MenuRow: React.FC<MenuRowProps> = ({
  icon: Icon,
  title,
  subtitle,
  rightText,
  rightNode,
  accentIcon = false,
  onClick,
}) => (
  <motion.button
    type="button"
    whileTap={{scale: 0.985}}
    onClick={onClick}
    className="w-full px-4 py-3.5 flex items-center gap-3.5 text-left hover:bg-black/[0.03] dark:hover:bg-white/[0.045] transition-colors cursor-pointer"
  >
    <span
      className={`w-10 h-10 rounded-[14px] shrink-0 inline-flex items-center justify-center ${
        accentIcon
          ? 'bg-[#FFF6D6] text-[#B45309] dark:bg-[#2A220A] dark:text-[#FFB800]'
          : 'bg-[#F3F3EF] text-[#111113] dark:bg-[#1B1B23] dark:text-[#E4E4E7]'
      }`}
    >
      <Icon className="w-[18px] h-[18px]" strokeWidth={1.9} />
    </span>
    <div className="min-w-0 flex-1">
      <p className="text-[14px] font-semibold text-[#111113] dark:text-[#FAFAFA] leading-snug truncate">
        {title}
      </p>
      {subtitle && (
        <p className="text-xs text-[#71717A] dark:text-[#9E9EA7] truncate mt-0.5">{subtitle}</p>
      )}
    </div>
    {rightNode ?? (
      <div className="shrink-0 flex items-center gap-1.5 text-[#71717A] dark:text-[#71717A]">
        {rightText && <span className="text-xs font-medium">{rightText}</span>}
        <ChevronRight className="w-4 h-4 opacity-60" />
      </div>
    )}
  </motion.button>
);

export const ProfileMenuSheet: React.FC<ProfileMenuSheetProps> = ({
  open,
  onClose,
  profile,
  isFounder = false,
  onOpenFounderConsole,
  onUpdateProfile,
  onOpenCloudBackup,
  onNavigate,
  onSignOut,
}) => {
  const scrollRef = useRef<HTMLDivElement>(null);
  const dragControls = useDragControls();
  const y = useMotionValue(0);
  const backdropOpacity = useTransform(y, [0, 320], [1, 0]);
  const handleScaleX = useTransform(y, [0, 180], [1, 1.3]);

  const [editingProfile, setEditingProfile] = useState(false);
  const [nameDraft, setNameDraft] = useState(profile.name);
  const [emailDraft, setEmailDraft] = useState(profile.email);

  useEffect(() => {
    if (!open) return;
    y.set(0);
    setEditingProfile(false);
    setNameDraft(profile.name);
    setEmailDraft(profile.email);
    if (scrollRef.current) scrollRef.current.scrollTop = 0;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    document.body.style.overflow = 'hidden';
    return () => {
      window.removeEventListener('keydown', onKey);
      document.body.style.overflow = '';
    };
  }, [open, onClose, y, profile.name, profile.email]);

  const go = (tab: TabId) => {
    onNavigate(tab);
    onClose();
  };

  const handleSaveProfile = (e: React.FormEvent) => {
    e.preventDefault();
    onUpdateProfile?.({
      name: nameDraft.trim() || profile.name,
      email: emailDraft.trim() || profile.email,
    });
    setEditingProfile(false);
  };

  const initials = profile.name
    .split(/\s+/)
    .filter(Boolean)
    .map((p) => p[0])
    .join('')
    .slice(0, 2)
    .toUpperCase();

  return (
    <AnimatePresence>
      {open && (
        <div
          className="fixed inset-0 z-50 flex items-end lg:items-start justify-center lg:justify-end p-0 lg:pt-16 lg:pr-6"
          role="dialog"
          aria-modal="true"
          aria-label="Account menu"
        >
          {/* Smooth GPU-fast dimmed backdrop (removed heavy blur that lagged Android WebView!) */}
          <motion.div
            key="profile-sheet-backdrop"
            initial={{opacity: 0}}
            animate={{opacity: 1}}
            exit={{opacity: 0}}
            transition={{duration: 0.16, ease: 'easeOut'}}
            style={{opacity: backdropOpacity, willChange: 'opacity'}}
            onClick={onClose}
            className="absolute inset-0 bg-black/48 lg:bg-black/20 dark:bg-black/68 lg:dark:bg-black/45"
          />

          {/* Mobile: draggable bottom sheet · Desktop: anchored top-right popover */}
          <motion.div
            key="profile-sheet-panel"
            initial={{y: '100%'}}
            animate={{y: 0}}
            exit={{y: '100%'}}
            transition={{type: 'spring', stiffness: 460, damping: 38, mass: 0.72}}
            drag="y"
            dragListener={false}
            dragControls={dragControls}
            dragConstraints={{top: 0, bottom: 0}}
            dragElastic={{top: 0.04, bottom: 0.85}}
            style={{y, willChange: 'transform'}}
            onDragEnd={(_, info) => {
              if (info.offset.y > 100 || info.velocity.y > 400) {
                onClose();
              }
            }}
            className="relative z-10 w-full lg:w-[360px] max-h-[88dvh] lg:max-h-[calc(100dvh-5.5rem)] flex flex-col rounded-t-[34px] lg:rounded-[26px] bg-[#F7F7F5] dark:bg-[#0D0D12] text-[#111113] dark:text-[#FAFAFA] border-t lg:border border-black/[0.08] dark:border-white/[0.1] shadow-[0_-12px_36px_rgba(0,0,0,0.22)] lg:shadow-[0_24px_70px_rgba(0,0,0,0.22)] dark:lg:shadow-[0_24px_70px_rgba(0,0,0,0.65)] overflow-hidden"
          >
            {/* Dedicated draggable handle & header bar */}
            <div
              onPointerDown={(e) => dragControls.start(e)}
              className="touch-none cursor-grab active:cursor-grabbing lg:cursor-default shrink-0 select-none bg-[#F7F7F5] dark:bg-[#0D0D12]"
            >
              <div className="pt-3 pb-1 flex justify-center lg:hidden">
                <motion.span
                  style={{scaleX: handleScaleX}}
                  className="w-11 h-1.5 rounded-full bg-black/15 dark:bg-white/25"
                  aria-hidden="true"
                />
              </div>

              <div className="flex items-center justify-between px-5 pt-2 lg:pt-4 pb-3">
                <h2 className="font-display text-[19px] font-bold tracking-[-0.02em]">
                  Account
                </h2>
                <button
                  type="button"
                  onPointerDown={(e) => e.stopPropagation()}
                  onClick={onClose}
                  className="h-8 px-3.5 rounded-full bg-black/[0.06] dark:bg-white/[0.09] text-[13px] font-semibold text-[#111113] dark:text-white active:scale-92 transition-transform cursor-pointer"
                >
                  Done
                </button>
              </div>
            </div>

            {/* Smooth native scrollable inner content */}
            <div
              ref={scrollRef}
              className="flex-1 min-h-0 overflow-y-auto overscroll-contain no-scrollbar px-4 pb-8 pt-1 flex flex-col gap-3.5 touch-pan-y"
              style={{WebkitOverflowScrolling: 'touch'}}
            >
              {/* Identity Card with inline Profile editor (moved out of Settings!) */}
              <div className="shrink-0 relative overflow-hidden rounded-[24px] bg-[#121218] text-white border border-white/[0.09] p-4">
                <div
                  aria-hidden="true"
                  className="pointer-events-none absolute -top-12 -right-10 w-36 h-36 rounded-full"
                  style={{
                    background: 'radial-gradient(circle, rgba(255,184,0,0.28) 0%, transparent 72%)',
                    filter: 'blur(20px)',
                  }}
                />
                <div className="relative z-10 flex items-center gap-3.5">
                  <div className="w-12 h-12 rounded-full bg-[#FFB800] text-[#0A0A0C] font-display font-bold text-base shrink-0 inline-flex items-center justify-center shadow-[0_6px_20px_rgba(255,184,0,0.3)]">
                    {initials || 'R'}
                  </div>
                  <div className="min-w-0 flex-1">
                    <p className="font-display text-[17px] font-bold truncate leading-tight">
                      {profile.name}
                    </p>
                    <p className="text-xs text-white/55 truncate mt-0.5">{profile.email}</p>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      setNameDraft(profile.name);
                      setEmailDraft(profile.email);
                      setEditingProfile((v) => !v);
                    }}
                    aria-label="Edit profile"
                    className="h-8 px-3 rounded-full bg-white/[0.1] hover:bg-white/[0.16] text-[11px] font-semibold text-white inline-flex items-center gap-1 cursor-pointer shrink-0 transition-colors"
                  >
                    <Pencil className="w-3 h-3" />
                    {editingProfile ? 'Close' : 'Edit'}
                  </button>
                </div>

                {editingProfile && (
                  <form
                    onSubmit={handleSaveProfile}
                    className="relative z-10 mt-4 pt-3.5 border-t border-white/[0.1] flex flex-col gap-2.5"
                  >
                    <input
                      type="text"
                      value={nameDraft}
                      onChange={(e) => setNameDraft(e.target.value)}
                      placeholder="Display name"
                      aria-label="Display name"
                      className="w-full h-10 px-3.5 rounded-2xl bg-white/[0.08] border border-white/[0.1] focus:border-[#FFB800] text-[13px] text-white placeholder:text-white/40 focus:outline-none"
                    />
                    <input
                      type="email"
                      value={emailDraft}
                      onChange={(e) => setEmailDraft(e.target.value)}
                      placeholder="Email"
                      aria-label="Email"
                      className="w-full h-10 px-3.5 rounded-2xl bg-white/[0.08] border border-white/[0.1] focus:border-[#FFB800] text-[13px] text-white placeholder:text-white/40 focus:outline-none"
                    />
                    <button
                      type="submit"
                      className="h-10 rounded-full bg-[#FFB800] text-[#0A0A0C] text-[13px] font-bold cursor-pointer"
                    >
                      Save profile
                    </button>
                  </form>
                )}
              </div>

              {/* Hidden Founder Console — strictly visible to contactx2savesd@gmail.com only */}
              {isFounder && onOpenFounderConsole && (
                <div className="shrink-0 rounded-[24px] bg-[#14141A] text-white border border-white/[0.1] overflow-hidden">
                  <button
                    type="button"
                    onClick={() => {
                      onClose();
                      onOpenFounderConsole();
                    }}
                    className="w-full px-4 py-3.5 flex items-center gap-3.5 text-left hover:bg-white/[0.08] transition-colors cursor-pointer"
                  >
                    <span className="w-10 h-10 rounded-[14px] bg-white/15 inline-flex items-center justify-center shrink-0">
                      <Shield className="w-[18px] h-[18px]" />
                    </span>
                    <div className="min-w-0 flex-1">
                      <p className="text-[14px] font-bold leading-snug">Founder Console</p>
                      <p className="text-xs text-white/65 truncate mt-0.5">Users, tiers &amp; database tools</p>
                    </div>
                    <ChevronRight className="w-4 h-4 opacity-70" />
                  </button>
                </div>
              )}

              {/* Cloud Backup Launcher */}
              <div className="shrink-0 rounded-[24px] bg-white dark:bg-[#111116] border border-black/[0.06] dark:border-white/[0.07] overflow-hidden">
                <MenuRow
                  icon={Cloud}
                  title="Backup & export"
                  subtitle="Google Drive backup, CSV export & JSON restore"
                  accentIcon
                  onClick={() => {
                    onClose();
                    onOpenCloudBackup();
                  }}
                />
              </div>

              {/* Finance & App */}
              <div className="shrink-0 rounded-[24px] bg-white dark:bg-[#111116] border border-black/[0.06] dark:border-white/[0.07] overflow-hidden divide-y divide-black/[0.05] dark:divide-white/[0.06]">
                <MenuRow
                  icon={Users}
                  title="Family"
                  subtitle="Members, cumulative spend & invites"
                  onClick={() => go('family')}
                />
                <MenuRow
                  icon={Repeat}
                  title="Subscriptions"
                  subtitle="Renewals & billing cycles"
                  onClick={() => go('subs')}
                />
                <MenuRow
                  icon={CreditCard}
                  title="Accounts & cards"
                  subtitle="Balances, freeze & spending limits"
                  onClick={() => go('cards')}
                />
                <MenuRow
                  icon={Bell}
                  title="Notifications"
                  subtitle="Renewal & budget alerts"
                  onClick={() => go('notifications')}
                />
                <MenuRow
                  icon={Settings}
                  title="Settings"
                  subtitle="Theme, currency & backup"
                  onClick={() => go('settings')}
                />
              </div>

              {/* Account */}
              <div className="shrink-0 rounded-[24px] bg-white dark:bg-[#111116] border border-black/[0.06] dark:border-white/[0.07] overflow-hidden divide-y divide-black/[0.05] dark:divide-white/[0.06]">
                <MenuRow
                  icon={Crown}
                  title="Plans & billing"
                  subtitle={`Current: ${
                    profile.plan === 'pro'
                      ? 'Individual'
                      : profile.plan === 'family'
                      ? 'Family'
                      : 'Free'
                  }`}
                  accentIcon
                  onClick={() => go('plans')}
                />
                <MenuRow
                  icon={Gift}
                  title="Refer & invite"
                  subtitle="Share your Rune invite link"
                  onClick={() => go('refer')}
                />
                <MenuRow
                  icon={HelpCircle}
                  title="Help & support"
                  subtitle="FAQs & feedback"
                  onClick={() => go('help')}
                />
              </div>

              <div className="shrink-0 rounded-[24px] bg-white dark:bg-[#111116] border border-black/[0.06] dark:border-white/[0.07] overflow-hidden">
                <button
                  type="button"
                  onClick={() => {
                    onClose();
                    onSignOut();
                  }}
                  className="w-full px-4 py-3.5 flex items-center justify-center gap-2 text-sm font-semibold text-[#71717A] dark:text-[#A1A1AA] hover:text-rose-500 hover:bg-rose-500/10 transition-colors cursor-pointer"
                >
                  <LogOut className="w-4 h-4" />
                  Sign out
                </button>
              </div>
            </div>
          </motion.div>
        </div>
      )}
    </AnimatePresence>
  );
};
