import React from 'react';
import {
  ArrowLeftRight,
  Briefcase,
  Car,
  Coffee,
  Film,
  HeartPulse,
  Home,
  Laptop,
  ShoppingBag,
  ShoppingBasket,
  Wallet,
  Zap,
} from 'lucide-react';
import type {CategoryId} from '../types';

const ICON_MAP: Record<CategoryId, React.ComponentType<{className?: string; strokeWidth?: number}>> = {
  dining: Coffee,
  groceries: ShoppingBasket,
  transport: Car,
  shopping: ShoppingBag,
  housing: Home,
  utilities: Zap,
  entertainment: Film,
  software: Laptop,
  health: HeartPulse,
  salary: Wallet,
  freelance: Briefcase,
  transfer: ArrowLeftRight,
};

const TINT_MAP: Record<CategoryId, string> = {
  dining: 'bg-[#EBF1F6] text-[#2B4666] dark:bg-[#162333] dark:text-[#8FB4D9]',
  groceries: 'bg-[#ECFDF3] text-[#15803D] dark:bg-[#10261A] dark:text-[#4ADE80]',
  transport: 'bg-[#EEF4FF] text-[#1D4ED8] dark:bg-[#131E33] dark:text-[#60A5FA]',
  shopping: 'bg-[#F4F4F5] text-[#27272A] dark:bg-[#222227] dark:text-[#E4E4E7]',
  housing: 'bg-[#F5F0FF] text-[#6D28D9] dark:bg-[#211833] dark:text-[#C4B5FD]',
  utilities: 'bg-[#EBF1F6] text-[#2B4666] dark:bg-[#162333] dark:text-[#8FB4D9]',
  entertainment: 'bg-[#FFF0F3] text-[#BE123C] dark:bg-[#2E141B] dark:text-[#FB7185]',
  software: 'bg-[#ECFEFF] text-[#0E7490] dark:bg-[#10262A] dark:text-[#22D3EE]',
  health: 'bg-[#F0FDF9] text-[#0F766E] dark:bg-[#0F2622] dark:text-[#2DD4BF]',
  salary: 'bg-[#ECFDF3] text-[#15803D] dark:bg-[#10261A] dark:text-[#4ADE80]',
  freelance: 'bg-[#EBF1F6] text-[#2B4666] dark:bg-[#162333] dark:text-[#8FB4D9]',
  transfer: 'bg-[#F4F4F5] text-[#3F3F46] dark:bg-[#222227] dark:text-[#D4D4D8]',
};

interface CategoryIconProps {
  category: CategoryId;
  size?: 'sm' | 'md' | 'lg';
}

export const CategoryIcon: React.FC<CategoryIconProps> = ({category, size = 'md'}) => {
  const Icon = ICON_MAP[category] ?? ShoppingBag;
  const dims =
    size === 'sm' ? 'w-8 h-8 rounded-full' : size === 'lg' ? 'w-12 h-12 rounded-2xl' : 'w-10 h-10 rounded-full';
  const iconDims = size === 'sm' ? 'w-4 h-4' : size === 'lg' ? 'w-5 h-5' : 'w-[18px] h-[18px]';

  return (
    <span
      className={`${dims} ${TINT_MAP[category]} shrink-0 inline-flex items-center justify-center`}
      aria-hidden="true"
    >
      <Icon className={iconDims} strokeWidth={2} />
    </span>
  );
};
