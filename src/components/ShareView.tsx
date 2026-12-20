import { useMemo, useState } from 'react';
import {
  Check,
  Copy,
  Link2,
  MessageCircle,
  Share2,
  Users,
} from 'lucide-react';
import { formatTimestamp, InviteSummary } from '../types/investPro';

interface ShareViewProps {
  fullName: string;
  inviteCode: string;
  inviteSummary?: InviteSummary;
  onNotify: (kind: 'success' | 'error', text: string) => void;
}

export function ShareView({
  fullName,
  inviteCode,
  inviteSummary,
  onNotify,
}: ShareViewProps) {
  const effectiveCode = inviteSummary?.inviteCode || inviteCode || 'INVESTPRO';
  const [copiedKey, setCopiedKey] = useState<'link' | 'code' | 'message' | null>(
    null
  );
  const [customNote, setCustomNote] = useState(
    'Invest Pro Platform — Aap aayein, deposit karein aur earning karein! Create your account using this link:'
  );

  const shareUrl = useMemo(() => {
    if (typeof window === 'undefined') return '';
    const url = new URL(window.location.origin);
    if (url.hostname.startsWith('ais-dev-')) {
      url.hostname = url.hostname.replace(/^ais-dev-/, 'ais-pre-');
    }
    if (effectiveCode) {
      url.searchParams.set('ref', effectiveCode);
    }
    return url.toString();
  }, [effectiveCode]);

  const shareMessage = useMemo(() => {
    const trimmed = customNote.trim();
    const intro =
      trimmed ||
      'Invest Pro Platform — Aap aayein, deposit karein aur earning karein! Create your account using this link:';
    return `${intro}\n${shareUrl}\nInvite Code: ${effectiveCode}`;
  }, [customNote, shareUrl, effectiveCode]);

  const whatsappHref = useMemo(
    () => `https://wa.me/?text=${encodeURIComponent(shareMessage)}`,
    [shareMessage]
  );

  const copyValue = async (
    value: string,
    key: 'link' | 'code' | 'message',
    label: string
  ) => {
    try {
      await navigator.clipboard.writeText(value);
      setCopiedKey(key);
      onNotify('success', `${label} copied to clipboard.`);
      window.setTimeout(() => {
        setCopiedKey((current) => (current === key ? null : current));
      }, 2200);
    } catch {
      onNotify(
        'error',
        'Could not access clipboard. Select the text and copy manually.'
      );
    }
  };

  const handleNativeShare = async () => {
    if (typeof navigator !== 'undefined' && typeof navigator.share === 'function') {
      try {
        await navigator.share({
          title: 'Invest Pro — Deposit & Earn Daily',
          text: `${customNote.trim() || 'Invest Pro Platform — Aap aayein, deposit karein aur earning karein!'} (Invite Code: ${effectiveCode})`,
          url: shareUrl,
        });
        return;
      } catch (err) {
        if (err instanceof Error && err.name === 'AbortError') {
          return;
        }
      }
    }
    await copyValue(shareMessage, 'message', 'Invite link and message');
  };

  const invitedUsers = inviteSummary?.invitedUsers ?? [];
  const invitedCount = inviteSummary?.invitedCount ?? invitedUsers.length;

  return (
    <div className="space-y-8">
      {/* Share & Invite Link Card */}
      <section
        aria-label="Share Invest Pro"
        className="rounded-xl border border-slate-200 bg-white"
      >
        <div className="border-b border-slate-200 px-6 py-5">
          <h2 className="font-display text-lg font-semibold text-slate-900">
            Share & Invite People
          </h2>
          <p className="mt-1 text-xs text-slate-500">
            Share your personal link or invite code so friends and contacts can
            open Invest Pro and create their account directly.
          </p>
        </div>

        <div className="space-y-6 px-6 py-6">
          <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
            {/* Shareable Link */}
            <div className="lg:col-span-8">
              <label
                htmlFor="share-invite-link"
                className="block text-xs font-medium text-slate-700"
              >
                Your Shareable Invite Link
              </label>
              <div className="mt-1.5 flex flex-col gap-2 sm:flex-row">
                <div className="relative flex-1">
                  <Link2 className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
                  <input
                    id="share-invite-link"
                    type="text"
                    readOnly
                    value={shareUrl}
                    onFocus={(e) => e.currentTarget.select()}
                    className="w-full rounded-lg border border-slate-200 bg-slate-50 py-2.5 pl-9 pr-3 font-mono text-xs text-slate-800 focus:border-[#126BBA] focus:outline-none focus:ring-2 focus:ring-sky-700/20"
                  />
                </div>
                <button
                  type="button"
                  onClick={() => copyValue(shareUrl, 'link', 'Invite link')}
                  className="inline-flex items-center justify-center gap-1.5 rounded-lg bg-[#126BBA] px-4 py-2.5 text-xs font-semibold text-white hover:bg-[#0F5A9E] transition-colors duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-700 whitespace-nowrap shrink-0"
                >
                  {copiedKey === 'link' ? (
                    <>
                      <Check className="h-3.5 w-3.5" />
                      Copied Link
                    </>
                  ) : (
                    <>
                      <Copy className="h-3.5 w-3.5" />
                      Copy Link
                    </>
                  )}
                </button>
              </div>
            </div>

            {/* Invite Code */}
            <div className="lg:col-span-4">
              <label
                htmlFor="share-invite-code"
                className="block text-xs font-medium text-slate-700"
              >
                Your Invite Code
              </label>
              <div className="mt-1.5 flex gap-2">
                <input
                  id="share-invite-code"
                  type="text"
                  readOnly
                  value={effectiveCode}
                  onFocus={(e) => e.currentTarget.select()}
                  className="w-full rounded-lg border border-slate-200 bg-slate-50 px-3.5 py-2.5 font-mono text-sm font-semibold tracking-wider text-[#0F294A] focus:border-[#126BBA] focus:outline-none focus:ring-2 focus:ring-sky-700/20"
                />
                <button
                  type="button"
                  onClick={() =>
                    copyValue(effectiveCode, 'code', 'Invite code')
                  }
                  className="inline-flex items-center justify-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3.5 py-2.5 text-xs font-medium text-slate-700 hover:bg-slate-50 transition-colors duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-700 whitespace-nowrap shrink-0"
                >
                  {copiedKey === 'code' ? (
                    <Check className="h-3.5 w-3.5 text-[#087C52]" />
                  ) : (
                    <Copy className="h-3.5 w-3.5" />
                  )}
                  Copy
                </button>
              </div>
            </div>
          </div>

          {/* Custom Message Preview */}
          <div>
            <label
              htmlFor="share-custom-note"
              className="block text-xs font-medium text-slate-700"
            >
              Invite Message (Sent with your link)
            </label>
            <textarea
              id="share-custom-note"
              rows={2}
              value={customNote}
              onChange={(e) => setCustomNote(e.target.value)}
              maxLength={240}
              className="mt-1.5 w-full rounded-lg border border-slate-200 bg-white px-3.5 py-2.5 text-sm text-slate-900 placeholder:text-slate-400 focus:border-[#126BBA] focus:outline-none focus:ring-2 focus:ring-sky-700/20"
            />
          </div>

          {/* Quick Share Actions */}
          <div className="flex flex-wrap items-center gap-3 border-t border-slate-200 pt-5">
            <button
              type="button"
              onClick={handleNativeShare}
              className="inline-flex items-center gap-2 rounded-lg bg-[#0F294A] px-4 py-2.5 text-xs font-semibold text-white hover:bg-[#183C6B] transition-colors duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-700 whitespace-nowrap"
            >
              <Share2 className="h-3.5 w-3.5" />
              Share Now
            </button>

            <a
              href={whatsappHref}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-2 rounded-lg bg-[#087C52] px-4 py-2.5 text-xs font-semibold text-white hover:bg-[#066341] transition-colors duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-700 whitespace-nowrap"
            >
              <MessageCircle className="h-3.5 w-3.5" />
              Share on WhatsApp
            </a>

            <button
              type="button"
              onClick={() =>
                copyValue(shareMessage, 'message', 'Full invite message')
              }
              className="inline-flex items-center gap-2 rounded-lg border border-slate-200 bg-white px-4 py-2.5 text-xs font-medium text-slate-700 hover:bg-slate-50 transition-colors duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-700 whitespace-nowrap"
            >
              {copiedKey === 'message' ? (
                <>
                  <Check className="h-3.5 w-3.5 text-[#087C52]" />
                  Message Copied
                </>
              ) : (
                <>
                  <Copy className="h-3.5 w-3.5" />
                  Copy Full Message
                </>
              )}
            </button>
          </div>
        </div>
      </section>

      {/* Invited People Tracker */}
      <section
        aria-label="People Joined via Your Invite"
        className="rounded-xl border border-slate-200 bg-white"
      >
        <div className="flex flex-col justify-between gap-2 border-b border-slate-200 px-6 py-5 sm:flex-row sm:items-center">
          <div>
            <h3 className="flex items-center gap-2 font-display text-base font-semibold text-slate-900">
              <Users className="h-4 w-4 text-slate-600" />
              People Joined via {fullName}&apos;s Invite
            </h3>
            <p className="mt-1 text-xs text-slate-500">
              Accounts created using your shared link or invite code appear
              here.
            </p>
          </div>
          <div className="font-mono text-sm font-semibold text-[#0F294A] tabular-nums">
            Total Joined: {invitedCount}
          </div>
        </div>

        {invitedUsers.length === 0 ? (
          <div className="px-6 py-10 text-center">
            <p className="text-sm font-medium text-slate-900">
              No one has joined via your link yet
            </p>
            <p className="mt-1 text-xs text-slate-500">
              Use Share on WhatsApp or Copy Link above so others can join
              Invest Pro.
            </p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full border-collapse text-left text-sm">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50/70 text-xs font-medium text-slate-500">
                  <th className="py-2.5 pl-6 pr-4 font-medium">Member Name</th>
                  <th className="py-2.5 pl-4 pr-6 text-right font-medium">
                    Joined On
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200">
                {invitedUsers
                  .slice()
                  .reverse()
                  .map((member) => (
                    <tr key={member.id} className="h-11 hover:bg-slate-50/80">
                      <td className="py-2.5 pl-6 pr-4 font-medium text-slate-900">
                        {member.fullName}
                      </td>
                      <td className="py-2.5 pl-4 pr-6 text-right font-mono text-xs text-slate-500 whitespace-nowrap tabular-nums">
                        {formatTimestamp(member.joinedAt)}
                      </td>
                    </tr>
                  ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  );
}
