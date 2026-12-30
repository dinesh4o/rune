import React from 'react';
import {motion} from 'framer-motion';
import {
  CreditCard,
  Download,
  Gift,
  Plus,
  Repeat,
  Settings,
  Users,
} from 'lucide-react';
import type {TabId, UserProfile, WorkspaceMode} from '../types';

interface NavIconProps {
  active?: boolean;
  className?: string;
}

/** Crisp rounded house icon — switches smoothly from outline to solid filled when active */
const HomeNavIcon: React.FC<NavIconProps> = ({active = false, className = 'w-[21px] h-[21px]'}) => (
  <svg viewBox="0 0 24 24" className={className} fill="none" aria-hidden="true">
    {active ? (
      <path
        d="M10.7 2.86a2.1 2.1 0 0 1 2.6 0l6.6 5.28a2.5 2.5 0 0 1 .94 1.95v8.66A2.75 2.75 0 0 1 18.09 21.5h-2.84a1.25 1.25 0 0 1-1.25-1.25v-4.5a2 2 0 1 0-4 0v4.5a1.25 1.25 0 0 1-1.25 1.25H5.91a2.75 2.75 0 0 1-2.75-2.75v-8.66a2.5 2.5 0 0 1 .94-1.95l6.6-5.28Z"
        fill="currentColor"
      />
    ) : (
      <>
        <path
          d="M4.2 10.1a2 2 0 0 1 .76-1.56l5.8-4.64a2 2 0 0 1 2.48 0l5.8 4.64a2 2 0 0 1 .76 1.56v8.15a2.25 2.25 0 0 1-2.25 2.25H6.45A2.25 2.25 0 0 1 4.2 18.25V10.1Z"
          stroke="currentColor"
          strokeWidth="1.8"
          strokeLinejoin="round"
        />
        <path
          d="M9.75 20.5v-4.75a2.25 2.25 0 0 1 4.5 0v4.75"
          stroke="currentColor"
          strokeWidth="1.8"
          strokeLinecap="round"
        />
      </>
    )}
  </svg>
);

/** Clean rounded history/clock icon */
const HistoryNavIcon: React.FC<NavIconProps> = ({active = false, className = 'w-[21px] h-[21px]'}) => (
  <svg viewBox="0 0 24 24" className={className} fill="none" aria-hidden="true">
    <circle
      cx="12"
      cy="12"
      r="8.75"
      fill={active ? 'currentColor' : 'none'}
      fillOpacity={active ? 0.14 : 0}
      stroke="currentColor"
      strokeWidth={active ? 2.1 : 1.8}
    />
    <path
      d="M12 7.5v4.6l2.9 1.85"
      stroke="currentColor"
      strokeWidth={active ? 2.15 : 1.8}
      strokeLinecap="round"
      strokeLinejoin="round"
    />
  </svg>
);

/** Smooth rising pulse/sparkline icon for Trends (replaces chunky BarChart3) */
const TrendsNavIcon: React.FC<NavIconProps> = ({active = false, className = 'w-[21px] h-[21px]'}) => (
  <svg viewBox="0 0 24 24" className={className} fill="none" aria-hidden="true">
    {active && (
      <path
        d="M3.5 16.5L8.7 11.4a1.5 1.5 0 0 1 2.08-.03l2.44 2.28a1.5 1.5 0 0 0 2.1-.05L20.5 8V18.5a2 2 0 0 1-2 2h-13a2 2 0 0 1-2-2v-2Z"
        fill="currentColor"
        fillOpacity="0.16"
      />
    )}
    <path
      d="M3.5 16.5L8.7 11.4a1.5 1.5 0 0 1 2.08-.03l2.44 2.28a1.5 1.5 0 0 0 2.1-.05L20.5 8"
      stroke="currentColor"
      strokeWidth={active ? 2.25 : 1.85}
      strokeLinecap="round"
      strokeLinejoin="round"
    />
    <circle
      cx="20.5"
      cy="8"
      r={active ? 2.3 : 1.6}
      fill={active ? 'currentColor' : 'none'}
      stroke={active ? 'none' : 'currentColor'}
      strokeWidth="1.7"
    />
  </svg>
);

/** Clean rounded person silhouette for You (replaces tiny initials dot) */
const YouNavIcon: React.FC<NavIconProps> = ({active = false, className = 'w-[21px] h-[21px]'}) => (
  <svg viewBox="0 0 24 24" className={className} fill="none" aria-hidden="true">
    <circle
      cx="12"
      cy="8.1"
      r="3.6"
      fill={active ? 'currentColor' : 'none'}
      stroke="currentColor"
      strokeWidth={active ? 2 : 1.8}
    />
    <path
      d="M5.1 19.35c.55-3.25 3.4-5.15 6.9-5.15s6.35 1.9 6.9 5.15a.85.85 0 0 1-.84 1H5.94a.85.85 0 0 1-.84-1Z"
      fill={active ? 'currentColor' : 'none'}
      stroke="currentColor"
      strokeWidth={active ? 1.8 : 1.8}
      strokeLinejoin="round"
    />
  </svg>
);

export const DESKTOP_NAV_ITEMS: Array<{
  id: TabId;
  label: string;
  icon: React.ComponentType<{className?: string; strokeWidth?: number; active?: boolean}>;
}> = [
  {id: 'home', label: 'Home', icon: HomeNavIcon},
  {id: 'activity', label: 'History', icon: HistoryNavIcon},
  {id: 'subs', label: 'Subscriptions', icon: Repeat},
  {id: 'insights', label: 'Trends', icon: TrendsNavIcon},
  {id: 'cards', label: 'Cards', icon: CreditCard},
  {id: 'family', label: 'Family', icon: Users},
];

interface DesktopSidebarProps {
  activeTab: TabId;
  profile: UserProfile;
  workspace: WorkspaceMode;
  familyName: string;
  onWorkspaceChange: (mode: WorkspaceMode) => void;
  onTabChange: (tab: TabId) => void;
  onQuickAdd: () => void;
  onOpenMenu: () => void;
  canInstall: boolean;
  onInstall: () => void;
}

export const DesktopSidebar: React.FC<DesktopSidebarProps> = ({
  activeTab,
  profile,
  onTabChange,
  onQuickAdd,
  onOpenMenu,
  canInstall,
  onInstall,
}) => {
  const initials = profile.name
    .split(/\s+/)
    .filter(Boolean)
    .map((p) => p[0])
    .join('')
    .slice(0, 2)
    .toUpperCase();

  return (
    <aside
      className="hidden lg:flex lg:flex-col lg:w-[248px] lg:shrink-0 lg:sticky lg:top-0 lg:h-dvh px-4 py-5 border-r border-black/[0.06] dark:border-white/[0.07] bg-[#FFFFFF] dark:bg-[#0D0D12]"
      aria-label="Primary navigation"
    >
      {/* Top official Rune brand + Profile trigger */}
      <div className="flex items-center justify-between gap-2 px-1 mb-6">
        <button
          type="button"
          onClick={() => onTabChange('home')}
          className="flex items-center gap-2.5 px-1.5 py-1 rounded-2xl text-left hover:bg-black/[0.04] dark:hover:bg-white/[0.06] transition-colors cursor-pointer"
        >
          <span className="w-9 h-9 rounded-[11px] overflow-hidden inline-flex items-center justify-center shrink-0 shadow-[0_6px_16px_rgba(249,115,22,0.2)]">
            <img
              src="/logo/rune-app-icon.png"
              alt="rune"
              className="w-full h-full object-contain"
              draggable={false}
            />
          </span>
          <span className="font-display text-[21px] font-bold tracking-[-0.04em] text-[#111113] dark:text-[#FAFAFA]">
            rune<span className="text-[#FF7A00]">.</span>
          </span>
        </button>

        <button
          type="button"
          onClick={onOpenMenu}
          aria-label="Open account menu"
          title="Account & menu"
          className="w-9 h-9 rounded-full bg-[#FFF6D6] dark:bg-[#2A220A] border border-[#FFB800]/30 text-[#B45309] dark:text-[#FFB800] text-xs font-bold inline-flex items-center justify-center hover:scale-105 active:scale-95 transition-transform cursor-pointer shrink-0"
        >
          {initials || 'R'}
        </button>
      </div>

      {/* Primary Add CTA */}
      <button
        type="button"
        onClick={onQuickAdd}
        className="w-full h-11 mb-5 px-4 rounded-full bg-[#FFB800] hover:bg-[#FFC426] text-[#0A0A0C] text-sm font-semibold inline-flex items-center justify-center gap-2 shadow-[0_8px_20px_rgba(255,184,0,0.24)] active:scale-[0.98] transition-all whitespace-nowrap cursor-pointer"
      >
        <Plus className="w-4 h-4" strokeWidth={2.5} />
        Add expense
      </button>

      <nav className="flex flex-col gap-1 flex-1">
        {DESKTOP_NAV_ITEMS.map((item) => {
          const Icon = item.icon;
          const active = activeTab === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => onTabChange(item.id)}
              aria-current={active ? 'page' : undefined}
              className={`w-full h-10 px-3.5 rounded-full flex items-center gap-3 text-sm font-medium transition-all duration-200 whitespace-nowrap cursor-pointer ${
                active
                  ? 'bg-[#18181B] dark:bg-[#FAFAFA] text-white dark:text-[#18181B] font-semibold'
                  : 'text-[#6E6E77] dark:text-[#9E9EA7] hover:bg-[#F4F4F0] dark:hover:bg-[#1A1A1F] hover:text-[#18181B] dark:hover:text-[#FAFAFA]'
              }`}
            >
              <Icon className="w-[18px] h-[18px] shrink-0" active={active} strokeWidth={active ? 2.2 : 1.8} />
              <span>{item.label}</span>
            </button>
          );
        })}
      </nav>

      <div className="pt-3 border-t border-[#E6E6E0] dark:border-[#232329] flex flex-col gap-1">
        <button
          type="button"
          onClick={() => onTabChange('refer')}
          className={`w-full h-9 px-3.5 rounded-full flex items-center gap-2.5 text-xs font-medium transition-colors whitespace-nowrap cursor-pointer ${
            activeTab === 'refer'
              ? 'bg-[#FFF6D6] dark:bg-[#2A220A] text-[#B45309] dark:text-[#FFB800] font-semibold'
              : 'text-[#6E6E77] dark:text-[#9E9EA7] hover:bg-[#F4F4F0] dark:hover:bg-[#1A1A1F] hover:text-[#18181B] dark:hover:text-[#FAFAFA]'
          }`}
        >
          <Gift className="w-4 h-4 shrink-0" />
          <span>Refer &amp; invite</span>
        </button>

        {canInstall && (
          <button
            type="button"
            onClick={onInstall}
            className="w-full h-9 px-3.5 rounded-full flex items-center gap-2.5 text-xs font-medium text-[#B45309] dark:text-[#FFB800] hover:bg-[#FFF6D6] dark:hover:bg-[#2A220A] transition-colors whitespace-nowrap cursor-pointer"
          >
            <Download className="w-4 h-4 shrink-0" />
            <span>Install app</span>
          </button>
        )}

        <button
          type="button"
          onClick={() => onTabChange('settings')}
          className={`w-full h-9 px-3.5 rounded-full flex items-center gap-2.5 text-xs font-medium transition-colors whitespace-nowrap cursor-pointer ${
            activeTab === 'settings'
              ? 'bg-[#18181B] dark:bg-[#FAFAFA] text-white dark:text-[#18181B] font-semibold'
              : 'text-[#6E6E77] dark:text-[#9E9EA7] hover:bg-[#F4F4F0] dark:hover:bg-[#1A1A1F] hover:text-[#18181B] dark:hover:text-[#FAFAFA]'
          }`}
        >
          <Settings className="w-4 h-4 shrink-0" />
          <span>Settings</span>
        </button>
      </div>
    </aside>
  );
};

interface MobileBottomDockProps {
  activeTab: TabId;
  hidden?: boolean;
  profileInitials?: string;
  profileMenuOpen?: boolean;
  onTabChange: (tab: TabId) => void;
  onQuickAdd: () => void;
  onOpenProfile: () => void;
}

/**
 * Full-width bottom-attached FamPay-style navigation bar:
 * Home · History · + · Trends · You
 */
export const MobileBottomDock: React.FC<MobileBottomDockProps> = ({
  activeTab,
  hidden = false,
  profileMenuOpen = false,
  onTabChange,
  onQuickAdd,
  onOpenProfile,
}) => {
  const isYouActive =
    profileMenuOpen ||
    activeTab === 'settings' ||
    activeTab === 'family' ||
    activeTab === 'refer' ||
    activeTab === 'plans' ||
    activeTab === 'notifications' ||
    activeTab === 'help' ||
    activeTab === 'feedback' ||
    activeTab === 'terms' ||
    activeTab === 'privacy';

  const leftItems: Array<{
    id: TabId;
    label: string;
    Icon: React.FC<NavIconProps>;
  }> = [
    {id: 'home', label: 'Home', Icon: HomeNavIcon},
    {id: 'activity', label: 'History', Icon: HistoryNavIcon},
  ];

  return (
    <div
      className={`lg:hidden fixed bottom-0 left-0 right-0 z-40 transition-transform duration-250 ease-out ${
        hidden ? 'translate-y-full pointer-events-none' : 'translate-y-0'
      }`}
    >
      <nav
        className="w-full bg-white/95 dark:bg-[#09090C]/95 backdrop-blur-md border-t border-black/[0.06] dark:border-white/[0.07] px-2 pt-1.5 pb-[max(0.55rem,env(safe-area-inset-bottom))] grid grid-cols-5 items-center"
        aria-label="Mobile navigation"
      >
        {leftItems.map(({id, label, Icon}) => {
          const active = !profileMenuOpen && activeTab === id;
          return (
            <button
              key={id}
              type="button"
              onClick={() => onTabChange(id)}
              aria-label={label}
              aria-current={active ? 'page' : undefined}
              className="relative h-[50px] flex flex-col items-center justify-center gap-0.5 cursor-pointer active:scale-92 transition-transform"
            >
              <span className="relative z-0 w-12 h-7 rounded-full flex items-center justify-center">
                {active && (
                  <motion.span
                    layoutId="mobile-nav-pill"
                    transition={{type: 'spring', stiffness: 460, damping: 34}}
                    className="absolute inset-0 rounded-full bg-black/[0.065] dark:bg-[#FFB800]/16"
                  />
                )}
                <Icon
                  active={active}
                  className={`relative z-10 w-[20px] h-[20px] transition-colors ${
                    active
                      ? 'text-[#111113] dark:text-[#FFB800]'
                      : 'text-[#8E8E98] dark:text-[#6C6C77]'
                  }`}
                />
              </span>
              <span
                className={`text-[10px] leading-none tracking-[-0.01em] transition-colors ${
                  active
                    ? 'font-bold text-[#111113] dark:text-[#FFB800]'
                    : 'font-medium text-[#8E8E98] dark:text-[#6C6C77]'
                }`}
              >
                {label}
              </span>
            </button>
          );
        })}

        {/* Sleek squircle center Add (+) action button */}
        <div className="flex items-center justify-center">
          <motion.button
            type="button"
            whileTap={{scale: 0.9}}
            transition={{type: 'spring', stiffness: 520, damping: 26}}
            onClick={onQuickAdd}
            aria-label="Add expense"
            className="w-[46px] h-[42px] rounded-[15px] bg-[#111113] dark:bg-[#FFB800] text-[#FFB800] dark:text-[#0A0A0C] flex items-center justify-center shadow-[0_6px_18px_rgba(0,0,0,0.16)] dark:shadow-[0_6px_20px_rgba(255,184,0,0.24)] cursor-pointer"
          >
            <Plus className="w-[22px] h-[22px]" strokeWidth={2.5} />
          </motion.button>
        </div>

        {/* Trends (renamed from Stats, sleek rising curve icon) */}
        <button
          type="button"
          onClick={() => onTabChange('insights')}
          aria-label="Trends"
          aria-current={!profileMenuOpen && activeTab === 'insights' ? 'page' : undefined}
          className="relative h-[50px] flex flex-col items-center justify-center gap-0.5 cursor-pointer active:scale-92 transition-transform"
        >
          <span className="relative z-0 w-12 h-7 rounded-full flex items-center justify-center">
            {!profileMenuOpen && activeTab === 'insights' && (
              <motion.span
                layoutId="mobile-nav-pill"
                transition={{type: 'spring', stiffness: 460, damping: 34}}
                className="absolute inset-0 rounded-full bg-black/[0.065] dark:bg-[#FFB800]/16"
              />
            )}
            <TrendsNavIcon
              active={!profileMenuOpen && activeTab === 'insights'}
              className={`relative z-10 w-[20px] h-[20px] transition-colors ${
                !profileMenuOpen && activeTab === 'insights'
                  ? 'text-[#111113] dark:text-[#FFB800]'
                  : 'text-[#8E8E98] dark:text-[#6C6C77]'
              }`}
            />
          </span>
          <span
            className={`text-[10px] leading-none tracking-[-0.01em] transition-colors ${
              !profileMenuOpen && activeTab === 'insights'
                ? 'font-bold text-[#111113] dark:text-[#FFB800]'
                : 'font-medium text-[#8E8E98] dark:text-[#6C6C77]'
            }`}
          >
            Trends
          </span>
        </button>

        {/* You (renamed from Profile, crisp unified rounded silhouette icon) */}
        <button
          type="button"
          onClick={onOpenProfile}
          aria-label="You and menu"
          className="relative h-[50px] flex flex-col items-center justify-center gap-0.5 cursor-pointer active:scale-92 transition-transform"
        >
          <span className="relative z-0 w-12 h-7 rounded-full flex items-center justify-center">
            {isYouActive && (
              <motion.span
                layoutId="mobile-nav-pill"
                transition={{type: 'spring', stiffness: 460, damping: 34}}
                className="absolute inset-0 rounded-full bg-black/[0.065] dark:bg-[#FFB800]/16"
              />
            )}
            <YouNavIcon
              active={isYouActive}
              className={`relative z-10 w-[20px] h-[20px] transition-colors ${
                isYouActive
                  ? 'text-[#111113] dark:text-[#FFB800]'
                  : 'text-[#8E8E98] dark:text-[#6C6C77]'
              }`}
            />
          </span>
          <span
            className={`text-[10px] leading-none tracking-[-0.01em] transition-colors ${
              isYouActive
                ? 'font-bold text-[#111113] dark:text-[#FFB800]'
                : 'font-medium text-[#8E8E98] dark:text-[#6C6C77]'
            }`}
          >
            You
          </span>
        </button>
      </nav>
    </div>
  );
};
