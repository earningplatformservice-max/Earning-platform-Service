import { useEffect, useState } from 'react';
import { Loader2, X } from 'lucide-react';
import { fetchDepositProofFirestore } from '../lib/firestoreService';
import {
  formatCurrency,
  formatTimestamp,
  InvestRequest,
} from '../types/investPro';

interface PaymentProofModalProps {
  request: InvestRequest | null;
  onClose: () => void;
}

export function PaymentProofModal({
  request,
  onClose,
}: PaymentProofModalProps) {
  const [imageData, setImageData] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!request) {
      setImageData(null);
      setError(null);
      setLoading(false);
      return;
    }

    let cancelled = false;
    setLoading(true);
    setError(null);
    setImageData(null);

    fetchDepositProofFirestore(request.id)
      .then((dataUrl) => {
        if (cancelled) return;
        if (!dataUrl) {
          setError('No payment screenshot found for this deposit.');
        } else {
          setImageData(dataUrl);
        }
      })
      .catch((err) => {
        if (cancelled) return;
        setError(
          err instanceof Error
            ? err.message
            : 'Could not load payment screenshot.'
        );
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [request]);

  useEffect(() => {
    if (!request) return;
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    document.addEventListener('keydown', handleKey);
    return () => document.removeEventListener('keydown', handleKey);
  }, [request, onClose]);

  if (!request) return null;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Payment Screenshot Proof"
      onClick={onClose}
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/70 p-4 backdrop-blur-xs"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="flex max-h-[90vh] w-full max-w-lg flex-col overflow-hidden rounded-xl border border-slate-200 bg-white shadow-xl"
      >
        <div className="flex items-start justify-between gap-3 border-b border-slate-200 px-5 py-4">
          <div className="min-w-0">
            <h3 className="font-display text-base font-semibold text-[#0F294A]">
              Payment Screenshot
            </h3>
            <p className="mt-0.5 text-xs text-slate-500">
              {request.accountName || request.userName || 'Member'} ·{' '}
              <span className="font-mono font-semibold text-[#087C52] tabular-nums">
                {formatCurrency(request.amount)}
              </span>{' '}
              · {request.method}
            </p>
            <p className="mt-0.5 truncate font-mono text-[11px] text-slate-500">
              {request.info} · {formatTimestamp(request.createdAt)}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close payment screenshot"
            className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg text-slate-500 hover:bg-slate-100 hover:text-slate-900 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-700"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="flex min-h-[240px] flex-1 items-center justify-center overflow-auto bg-slate-50 p-4">
          {loading && (
            <div className="flex items-center gap-2 text-xs font-medium text-slate-600">
              <Loader2 className="h-4 w-4 animate-spin text-[#126BBA]" />
              Loading screenshot...
            </div>
          )}

          {!loading && error && (
            <p className="text-center text-xs font-medium text-[#DC2626]">
              {error}
            </p>
          )}

          {!loading && imageData && (
            <img
              src={imageData}
              alt={`Payment proof screenshot for ${request.method} deposit of ${formatCurrency(request.amount)}`}
              className="max-h-[65vh] w-auto max-w-full rounded-lg border border-slate-200 bg-white object-contain shadow-xs"
            />
          )}
        </div>
      </div>
    </div>
  );
}
