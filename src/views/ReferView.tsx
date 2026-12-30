import React, {useState} from 'react';
import {Check, Copy, Gift, Share2} from 'lucide-react';
import type {ReferralState} from '../types';

interface ReferViewProps {
  referral: ReferralState;
  onInviteEmail?: (email: string) => void;
  onNotify: (msg: string) => void;
}

const PUBLIC_ORIGIN =
  (import.meta.env.VITE_PUBLIC_SITE_URL as string | undefined)?.trim().replace(/\/+$/, '') ||
  'https://rune-expense-tracker.vercel.app';

export const ReferView: React.FC<ReferViewProps> = ({referral, onNotify}) => {
  const [copied, setCopied] = useState(false);
  const [codeCopied, setCodeCopied] = useState(false);

  const link = `${PUBLIC_ORIGIN}/?ref=${encodeURIComponent(referral.code)}`;

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(link);
      setCopied(true);
      onNotify('Invite link copied.');
      window.setTimeout(() => setCopied(false), 2000);
    } catch {
      onNotify(`Code: ${referral.code}`);
    }
  };

  const handleCopyCode = async () => {
    try {
      await navigator.clipboard.writeText(referral.code);
      setCodeCopied(true);
      onNotify('Invite code copied.');
      window.setTimeout(() => setCodeCopied(false), 1800);
    } catch {
      onNotify(`Code: ${referral.code}`);
    }
  };

  const handleShare = async () => {
    if (navigator.share) {
      try {
        await navigator.share({
          title: 'Join me on Rune',
          text: `Track expenses, subscriptions, and family spending together on Rune. Use my invite code ${referral.code}.`,
          url: link,
        });
        return;
      } catch {
        // User cancelled share sheet
      }
    }
    void handleCopy();
  };

  return (
    <div className="flex flex-col gap-5 max-w-[760px] mx-auto animate-view-in">
      <div>
        <h1 className="font-display text-3xl font-bold tracking-[-0.03em] text-[#111113] dark:text-white">
          Refer &amp; invite
        </h1>
        <p className="text-sm text-[#71717A] dark:text-[#9E9EA7] mt-0.5">
          Share your live Rune link with friends or family.
        </p>
      </div>

      <section className="rounded-[28px] bg-white dark:bg-[#111116] border border-black/[0.06] dark:border-[#232329] p-6 sm:p-8 flex flex-col gap-6">
        <div className="flex items-start gap-4">
          <div className="w-12 h-12 rounded-2xl bg-[#FFF6D6] dark:bg-[#2A220A] text-[#B45309] dark:text-[#FFB800] inline-flex items-center justify-center shrink-0">
            <Gift className="w-6 h-6" />
          </div>
          <div className="min-w-0">
            <h2 className="font-display text-xl font-bold tracking-tight text-[#111113] dark:text-white">
              Your personal invite link
            </h2>
            <p className="text-xs text-[#71717A] dark:text-[#9E9EA7] mt-1">
              Anyone opening this link lands directly on Rune with your invite code attached.
            </p>
          </div>
        </div>

        {/* Invite Code Pill */}
        <div className="rounded-2xl bg-[#F7F7F5] dark:bg-[#1A1A20] border border-black/[0.06] dark:border-[#26262F] px-4 py-3 flex items-center justify-between gap-3">
          <div>
            <p className="text-[11px] font-semibold uppercase tracking-[0.06em] text-[#71717A]">
              Invite code
            </p>
            <p className="font-mono text-lg font-bold tracking-wider text-[#111113] dark:text-white mt-0.5">
              {referral.code}
            </p>
          </div>
          <button
            type="button"
            onClick={handleCopyCode}
            className="h-9 px-3.5 rounded-full bg-white dark:bg-[#262630] border border-black/[0.08] dark:border-white/[0.1] text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer shrink-0"
          >
            {codeCopied ? <Check className="w-3.5 h-3.5 text-emerald-500" /> : <Copy className="w-3.5 h-3.5" />}
            {codeCopied ? 'Copied' : 'Copy code'}
          </button>
        </div>

        {/* Live Invite URL */}
        <div className="rounded-2xl bg-[#F7F7F5] dark:bg-[#1A1A20] border border-black/[0.06] dark:border-[#26262F] px-4 py-3 flex items-center gap-2.5">
          <span className="text-sm font-mono truncate flex-1 text-[#111113] dark:text-white">
            {link}
          </span>
          <button
            type="button"
            onClick={handleCopy}
            className="h-9 px-4 rounded-full bg-[#111113] dark:bg-white text-white dark:text-[#0A0A0C] text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer shrink-0"
          >
            {copied ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
            {copied ? 'Copied' : 'Copy link'}
          </button>
        </div>

        <button
          type="button"
          onClick={handleShare}
          className="w-full h-12 rounded-full bg-[#FFB800] hover:bg-[#FFC426] text-[#0A0A0C] text-sm font-bold inline-flex items-center justify-center gap-2 cursor-pointer transition-colors"
        >
          <Share2 className="w-4 h-4" />
          Share invite link
        </button>

        <div className="grid grid-cols-2 gap-3">
          <div className="rounded-2xl bg-[#F7F7F5] dark:bg-[#1A1A20] p-4">
            <p className="text-xs text-[#71717A] dark:text-[#9E9EA7]">Invites shared</p>
            <p className="font-display text-3xl font-bold tabular-nums mt-1 text-[#111113] dark:text-white">
              {referral.invitedCount}
            </p>
          </div>
          <div className="rounded-2xl bg-[#F7F7F5] dark:bg-[#1A1A20] p-4">
            <p className="text-xs text-[#71717A] dark:text-[#9E9EA7]">Joined</p>
            <p className="font-display text-3xl font-bold tabular-nums text-[#16A34A] dark:text-[#4ADE80] mt-1">
              {referral.joinedCount}
            </p>
          </div>
        </div>
      </section>
    </div>
  );
};
