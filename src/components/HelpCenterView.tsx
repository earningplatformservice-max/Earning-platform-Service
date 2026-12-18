import { FormEvent, useState } from 'react';
import { MessageSquare } from 'lucide-react';
import { formatTimestamp, HelpMessage } from '../types/investPro';

interface HelpCenterViewProps {
  helpMessages: HelpMessage[];
  onSubmitHelp: (message: string) => Promise<string | null>;
  onOpenChat?: () => void;
}

export function HelpCenterView({
  helpMessages,
  onSubmitHelp,
  onOpenChat,
}: HelpCenterViewProps) {
  const [message, setMessage] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [savedNotice, setSavedNotice] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    const err = await onSubmitHelp(message);
    setSubmitting(false);
    if (err) {
      setError(err);
      setSavedNotice(false);
      return;
    }
    setError(null);
    setSavedNotice(true);
    setMessage('');
  };

  return (
    <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
      <section
        aria-label="Help Request Form"
        className="rounded-xl border border-slate-200 bg-white p-6 lg:col-span-6"
      >
        <div className="flex flex-col justify-between gap-3 border-b border-slate-200 pb-4 sm:flex-row sm:items-center">
          <div>
            <h2 className="font-display text-lg font-semibold text-slate-900">
              Help Center
            </h2>
            <p className="mt-1 text-xs text-slate-500">
              Need help with a transfer or request? Send a message below or chat
              live with the Admin.
            </p>
          </div>
          {onOpenChat && (
            <button
              type="button"
              onClick={onOpenChat}
              className="inline-flex items-center gap-1.5 self-start rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-700 whitespace-nowrap shrink-0 sm:self-auto"
            >
              <MessageSquare className="h-3.5 w-3.5 text-[#126BBA]" />
              Live Admin Chat
            </button>
          )}
        </div>

        <form onSubmit={handleSubmit} className="mt-5 space-y-4">
          <div>
            <label
              htmlFor="help-message"
              className="block text-xs font-medium text-slate-700"
            >
              Your Message
            </label>
            <textarea
              id="help-message"
              rows={4}
              value={message}
              onChange={(e) => {
                setMessage(e.target.value);
                if (error) setError(null);
                if (savedNotice) setSavedNotice(false);
              }}
              placeholder="Write your message"
              className="mt-1.5 w-full rounded-lg border border-slate-200 bg-white px-3.5 py-2.5 text-sm text-slate-900 placeholder:text-slate-400 focus:border-[#126BBA] focus:outline-none focus:ring-2 focus:ring-sky-700/20"
            />
          </div>

          {error && (
            <p role="alert" className="text-xs font-medium text-[#DC2626]">
              {error}
            </p>
          )}

          {savedNotice && (
            <p role="status" className="text-xs font-medium text-[#16A34A]">
              Help request sent to admin.
            </p>
          )}

          <button
            type="submit"
            disabled={submitting}
            className="w-full rounded-lg bg-[#126BBA] px-4 py-2.5 text-sm font-semibold text-white hover:bg-[#0F5A9E] disabled:opacity-60 transition-colors duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-700"
          >
            {submitting ? 'Sending...' : 'Send Help Request'}
          </button>
        </form>
      </section>

      <section
        aria-label="Submitted Help Requests"
        className="rounded-xl border border-slate-200 bg-white p-6 lg:col-span-6"
      >
        <div className="border-b border-slate-200 pb-4">
          <h3 className="font-display text-base font-semibold text-slate-900">
            Sent Help Requests ({helpMessages.length})
          </h3>
          <p className="mt-1 text-xs text-slate-500">
            Messages sent to the Super Admin support log.
          </p>
        </div>

        {helpMessages.length === 0 ? (
          <div className="py-10 text-center text-xs text-slate-500">
            No help requests submitted yet.
          </div>
        ) : (
          <ul className="divide-y divide-slate-200">
            {helpMessages
              .slice()
              .reverse()
              .map((item) => (
                <li key={item.id} className="py-3.5">
                  <p className="text-sm text-slate-800">{item.message}</p>
                  <p className="mt-1 font-mono text-xs text-slate-400 tabular-nums">
                    {formatTimestamp(item.createdAt)}
                  </p>
                </li>
              ))}
          </ul>
        )}
      </section>
    </div>
  );
}
