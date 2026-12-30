import React, {useState} from 'react';
import {HelpCircle, Keyboard, MessageSquare, Shield, FileText, ArrowLeft} from 'lucide-react';
import type {FeedbackEntry, TabId} from '../types';

interface SupportLegalViewProps {
  mode: 'help' | 'feedback' | 'terms' | 'privacy';
  feedbackLog: FeedbackEntry[];
  onSubmitFeedback: (kind: FeedbackEntry['kind'], message: string) => void;
  onNavigate?: (tab: TabId) => void;
  onBack?: () => void;
}

export const SupportLegalView: React.FC<SupportLegalViewProps> = ({
  mode,
  feedbackLog,
  onSubmitFeedback,
  onNavigate,
  onBack,
}) => {
  const [kind, setKind] = useState<FeedbackEntry['kind']>('feedback');
  const [message, setMessage] = useState('');

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!message.trim()) return;
    onSubmitFeedback(kind, message.trim());
    setMessage('');
  };

  return (
    <div className="flex flex-col gap-5 max-w-[780px] animate-view-in">
      {onBack && (
        <button
          type="button"
          onClick={onBack}
          className="self-start h-9 px-3.5 rounded-full bg-[#EFEFEB] dark:bg-[#1E1E24] text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
        >
          <ArrowLeft className="w-3.5 h-3.5" />
          Back
        </button>
      )}

      {mode === 'help' && (
        <>
          <div>
            <h1 className="font-display text-3xl font-bold tracking-[-0.03em] flex items-center gap-2.5">
              <HelpCircle className="w-7 h-7 text-[#FFB800]" />
              Help &amp; shortcuts
            </h1>
            <p className="text-sm text-[#6E6E77] dark:text-[#9E9EA7] mt-1">
              Quick answers for using Rune across mobile and desktop.
            </p>
          </div>

          <section className="rounded-[26px] bg-white dark:bg-[#111116] border border-[#E6E6E0]/75 dark:border-[#232329] p-6 space-y-4">
            <h2 className="font-display text-lg font-bold flex items-center gap-2">
              <Keyboard className="w-4 h-4 text-[#FFB800]" />
              Desktop shortcuts
            </h2>
            <div className="divide-y divide-[#F0F0EC] dark:divide-[#232329] text-sm">
              <div className="py-2.5 flex items-center justify-between">
                <span>Quick-add expense</span>
                <kbd className="px-2.5 py-1 rounded-lg bg-[#F3F3EF] dark:bg-[#1E1E24] text-xs font-mono">N</kbd>
              </div>
              <div className="py-2.5 flex items-center justify-between">
                <span>Close modal or sheet</span>
                <kbd className="px-2.5 py-1 rounded-lg bg-[#F3F3EF] dark:bg-[#1E1E24] text-xs font-mono">Esc</kbd>
              </div>
              <div className="py-2.5 flex items-center justify-between">
                <span>Inline math in amount</span>
                <kbd className="px-2.5 py-1 rounded-lg bg-[#F3F3EF] dark:bg-[#1E1E24] text-xs font-mono">24+12/2</kbd>
              </div>
            </div>
          </section>

          <section className="rounded-[26px] bg-white dark:bg-[#111116] border border-[#E6E6E0]/75 dark:border-[#232329] p-6 space-y-4">
            <h2 className="font-display text-lg font-bold">Frequently asked</h2>
            <div className="space-y-3 text-sm text-[#4A4A52] dark:text-[#C4C4CC] leading-relaxed">
              <div>
                <p className="font-semibold text-[#18181B] dark:text-[#FAFAFA]">Where is my data stored?</p>
                <p className="text-xs text-[#6E6E77] dark:text-[#9E9EA7] mt-0.5">
                  Locally on your device inside browser storage. Use Settings → Backup JSON anytime to move or archive your ledger.
                </p>
              </div>
              <div>
                <p className="font-semibold text-[#18181B] dark:text-[#FAFAFA]">How does the liquid swipe work?</p>
                <p className="text-xs text-[#6E6E77] dark:text-[#9E9EA7] mt-0.5">
                  Drag the upward handle smoothly past halfway and release to record the entry, or use the accessible one-tap confirm button.
                </p>
              </div>
              <div>
                <p className="font-semibold text-[#18181B] dark:text-[#FAFAFA]">Can I separate personal and family spend?</p>
                <p className="text-xs text-[#6E6E77] dark:text-[#9E9EA7] mt-0.5">
                  Yes — switch between Personal and Family in the sidebar or Profile Menu. Private entries stay hidden from the Family ledger unless shared.
                </p>
              </div>
            </div>
            {onNavigate && (
              <button
                type="button"
                onClick={() => onNavigate('feedback')}
                className="h-10 px-4 rounded-full bg-[#FFB800] text-[#0A0A0C] text-xs font-semibold cursor-pointer"
              >
                Report an issue or send feedback
              </button>
            )}
          </section>
        </>
      )}

      {mode === 'feedback' && (
        <>
          <div>
            <h1 className="font-display text-3xl font-bold tracking-[-0.03em] flex items-center gap-2.5">
              <MessageSquare className="w-7 h-7 text-[#FFB800]" />
              Feedback &amp; issues
            </h1>
            <p className="text-sm text-[#6E6E77] dark:text-[#9E9EA7] mt-1">
              Notes are logged locally on this device during preview testing.
            </p>
          </div>

          <section className="rounded-[26px] bg-white dark:bg-[#111116] border border-[#E6E6E0]/75 dark:border-[#232329] p-6">
            <form onSubmit={handleSubmit} className="flex flex-col gap-4">
              <div className="inline-flex p-1 rounded-full bg-[#EFEFEB] dark:bg-[#1E1E24] self-start">
                {(['feedback', 'issue', 'feature'] as Array<FeedbackEntry['kind']>).map((k) => (
                  <button
                    key={k}
                    type="button"
                    onClick={() => setKind(k)}
                    className={`h-8 px-4 rounded-full text-xs font-semibold capitalize transition-all cursor-pointer ${
                      kind === k
                        ? 'bg-white dark:bg-[#2E2E37] text-[#18181B] dark:text-[#FAFAFA] shadow-xs'
                        : 'text-[#6E6E77]'
                    }`}
                  >
                    {k}
                  </button>
                ))}
              </div>
              <textarea
                rows={4}
                value={message}
                onChange={(e) => setMessage(e.target.value)}
                placeholder="Share what felt great, what broke, or what Rune should add next..."
                className="w-full p-4 rounded-2xl bg-[#F7F7F5] dark:bg-[#1C1C22] border border-[#E6E6E0] dark:border-[#2C2C34] text-sm focus:outline-none focus:border-[#FFB800]"
              />
              <button
                type="submit"
                className="self-start h-11 px-6 rounded-full bg-[#FFB800] hover:bg-[#FFC426] text-[#0A0A0C] text-sm font-semibold cursor-pointer"
              >
                Save note
              </button>
            </form>
          </section>

          {feedbackLog.length > 0 && (
            <section className="rounded-[26px] bg-white dark:bg-[#111116] border border-[#E6E6E0]/75 dark:border-[#232329] p-6 space-y-3">
              <h2 className="font-display text-base font-bold">Saved notes</h2>
              <div className="divide-y divide-[#F0F0EC] dark:divide-[#232329]">
                {feedbackLog.map((f) => (
                  <div key={f.id} className="py-3">
                    <p className="text-xs font-semibold text-[#B45309] dark:text-[#FFB800] capitalize">
                      {f.kind} · {f.createdAt}
                    </p>
                    <p className="text-sm mt-1">{f.message}</p>
                  </div>
                ))}
              </div>
            </section>
          )}
        </>
      )}

      {(mode === 'terms' || mode === 'privacy') && (
        <>
          <div>
            <p className="text-xs font-semibold uppercase tracking-[0.06em] text-[#B45309] dark:text-[#FFB800] mb-1">
              Draft outline — pending legal review by Dinesh
            </p>
            <h1 className="font-display text-3xl font-bold tracking-[-0.03em] flex items-center gap-2.5">
              {mode === 'terms' ? (
                <FileText className="w-7 h-7 text-[#FFB800]" />
              ) : (
                <Shield className="w-7 h-7 text-[#FFB800]" />
              )}
              {mode === 'terms' ? 'Terms of Service' : 'Privacy Policy'}
            </h1>
          </div>

          <section className="rounded-[26px] bg-white dark:bg-[#111116] border border-[#E6E6E0]/75 dark:border-[#232329] p-6 space-y-4 text-sm text-[#4A4A52] dark:text-[#C4C4CC] leading-relaxed">
            {mode === 'terms' ? (
              <>
                <p>
                  This document is a placeholder draft prepared for Rune&apos;s product preview. Binding terms, jurisdiction, billing policies, and liability language must be reviewed and finalized by Dinesh before commercial release.
                </p>
                <p>
                  <strong className="text-[#18181B] dark:text-[#FAFAFA]">1. Service scope.</strong> Rune provides personal and family expense tracking, subscription reminders, and budgeting tools.
                </p>
                <p>
                  <strong className="text-[#18181B] dark:text-[#FAFAFA]">2. Local-first preview.</strong> During this offline-first build, data lives in your browser&apos;s local storage and is not transmitted to external banking services.
                </p>
                <p>
                  <strong className="text-[#18181B] dark:text-[#FAFAFA]">3. No financial advice.</strong> Summaries and budget indicators are informational aids only.
                </p>
              </>
            ) : (
              <>
                <p>
                  This privacy outline is a draft awaiting final legal approval by Dinesh prior to public launch.
                </p>
                <p>
                  <strong className="text-[#18181B] dark:text-[#FAFAFA]">1. On-device storage.</strong> Rune stores transactions, subscriptions, accounts, household invites, and preferences locally on your device.
                </p>
                <p>
                  <strong className="text-[#18181B] dark:text-[#FAFAFA]">2. Export &amp; deletion.</strong> You may export your ledger as CSV or JSON, reset sample data, or delete your local account anytime from Settings.
                </p>
                <p>
                  <strong className="text-[#18181B] dark:text-[#FAFAFA]">3. Family visibility.</strong> Personal entries stay separate from the Family workspace unless you explicitly mark them shared.
                </p>
              </>
            )}

            {onNavigate && (
              <div className="pt-2 flex gap-2">
                <button
                  type="button"
                  onClick={() => onNavigate(mode === 'terms' ? 'privacy' : 'terms')}
                  className="h-9 px-4 rounded-full bg-[#EFEFEB] dark:bg-[#1E1E24] text-xs font-semibold cursor-pointer"
                >
                  View {mode === 'terms' ? 'Privacy Policy' : 'Terms of Service'}
                </button>
              </div>
            )}
          </section>
        </>
      )}
    </div>
  );
};
