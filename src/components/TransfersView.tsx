import { ChangeEvent, FormEvent, useEffect, useRef, useState } from 'react';
import {
  Camera,
  Check,
  Clock,
  Copy,
  Globe,
  ImagePlus,
  Loader2,
  Trash2,
} from 'lucide-react';
import { compressPaymentScreenshot } from '../lib/imageProof';
import {
  AdminAccount,
  formatCurrency,
  formatTimestamp,
  INVESTMENT_PLANS,
  InvestRequest,
  PaymentMethod,
  PLAN_DURATION_DAYS,
} from '../types/investPro';
import { PaymentProofModal } from './PaymentProofModal';
import { PlanThumbnail } from './PlanThumbnail';

interface TransfersViewProps {
  balance: number;
  lockedPrincipal: number;
  adminAccounts: AdminAccount[];
  pendingRequests: InvestRequest[];
  isAdmin: boolean;
  initialPlanId?: string;
  initialMode?: 'deposit' | 'withdraw';
  onModeChange?: (mode: 'deposit' | 'withdraw') => void;
  onSubmitDeposit: (
    amount: number,
    method: PaymentMethod,
    accountName: string,
    accountNumber: string,
    trx: string,
    planId: string,
    proofImageDataUrl?: string
  ) => Promise<string | null>;
  onSubmitWithdrawal: (
    amount: number,
    method: PaymentMethod,
    accountName: string,
    accountNumber: string,
    note: string
  ) => Promise<string | null>;
  onOpenAdmin: () => void;
}

export function TransfersView({
  balance,
  lockedPrincipal,
  adminAccounts,
  pendingRequests,
  isAdmin,
  initialPlanId,
  initialMode = 'deposit',
  onModeChange,
  onSubmitDeposit,
  onSubmitWithdrawal,
  onOpenAdmin,
}: TransfersViewProps) {
  const [mode, setMode] = useState<'deposit' | 'withdraw'>(initialMode);
  const [selectedPlanId, setSelectedPlanId] = useState<string>(() => {
    if (initialPlanId && INVESTMENT_PLANS.some((p) => p.id === initialPlanId)) {
      return initialPlanId;
    }
    return INVESTMENT_PLANS[0].id;
  });
  const [depMethod, setDepMethod] = useState<PaymentMethod>('JazzCash');
  const [depName, setDepName] = useState('');
  const [depNumber, setDepNumber] = useState('');
  const [depError, setDepError] = useState<string | null>(null);
  const [depBusy, setDepBusy] = useState(false);
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [proofDataUrl, setProofDataUrl] = useState<string | null>(null);
  const [proofSizeKb, setProofSizeKb] = useState<number | null>(null);
  const [proofBusy, setProofBusy] = useState(false);
  const [proofRequest, setProofRequest] = useState<InvestRequest | null>(null);
  const cameraInputRef = useRef<HTMLInputElement | null>(null);
  const galleryInputRef = useRef<HTMLInputElement | null>(null);

  const [wdAmount, setWdAmount] = useState('');
  const [wdMethod, setWdMethod] = useState<PaymentMethod>('JazzCash');
  const [wdName, setWdName] = useState('');
  const [wdNumber, setWdNumber] = useState('');
  const [wdNote, setWdNote] = useState('');
  const [wdError, setWdError] = useState<string | null>(null);
  const [wdBusy, setWdBusy] = useState(false);

  useEffect(() => {
    setMode(initialMode);
  }, [initialMode]);

  useEffect(() => {
    if (initialPlanId && INVESTMENT_PLANS.some((p) => p.id === initialPlanId)) {
      setSelectedPlanId(initialPlanId);
      setDepError(null);
    }
  }, [initialPlanId]);

  const handleSelectMode = (next: 'deposit' | 'withdraw') => {
    setMode(next);
    onModeChange?.(next);
  };

  const visiblePendingRequests = pendingRequests.filter((req) =>
    mode === 'deposit' ? req.type === 'Deposit' : req.type === 'Withdrawal'
  );

  const selectedPlan =
    INVESTMENT_PLANS.find((p) => p.id === selectedPlanId) ?? INVESTMENT_PLANS[0];

  const matchingAccounts = adminAccounts.filter(
    (acc) => acc.method === depMethod
  );

  const handleCopyNumber = async (id: string, accountNumber: string) => {
    try {
      await navigator.clipboard.writeText(accountNumber);
      setCopiedId(id);
      window.setTimeout(() => setCopiedId(null), 2000);
    } catch {
      // Fallback ignored if clipboard permissions are restricted
    }
  };

  const handleProofFileChange = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    setProofBusy(true);
    setDepError(null);
    try {
      const compressed = await compressPaymentScreenshot(file);
      setProofDataUrl(compressed.dataUrl);
      setProofSizeKb(compressed.approxKb);
    } catch (err) {
      setDepError(
        err instanceof Error
          ? err.message
          : 'Could not process screenshot image.'
      );
    } finally {
      setProofBusy(false);
    }
  };

  const clearProof = () => {
    setProofDataUrl(null);
    setProofSizeKb(null);
  };

  const handleDepositSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (proofBusy) return;
    setDepBusy(true);
    const err = await onSubmitDeposit(
      selectedPlan.amount,
      depMethod,
      depName,
      depNumber,
      '',
      selectedPlan.id,
      proofDataUrl ?? undefined
    );
    setDepBusy(false);
    if (err) {
      setDepError(err);
      return;
    }
    setDepError(null);
    setDepName('');
    setDepNumber('');
    clearProof();
  };

  const handleWithdrawalSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setWdBusy(true);
    const numericAmount = Number(wdAmount);
    const err = await onSubmitWithdrawal(
      numericAmount,
      wdMethod,
      wdName,
      wdNumber,
      wdNote
    );
    setWdBusy(false);
    if (err) {
      setWdError(err);
      return;
    }
    setWdError(null);
    setWdAmount('');
    setWdName('');
    setWdNumber('');
    setWdNote('');
  };

  return (
    <div className="space-y-6">
      {/* Focused Mode Switcher so Deposit and Withdraw never stack together */}
      <div
        role="tablist"
        aria-label="Select Deposit or Withdraw"
        className="mx-auto grid max-w-2xl grid-cols-2 gap-1.5 rounded-xl border border-slate-200 bg-white p-1.5 shadow-xs"
      >
        <button
          type="button"
          role="tab"
          aria-selected={mode === 'deposit'}
          onClick={() => handleSelectMode('deposit')}
          className={`rounded-lg px-4 py-2.5 text-sm font-semibold transition-colors duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-700 ${
            mode === 'deposit'
              ? 'bg-gradient-to-r from-[#126BBA] to-[#087C52] text-white shadow-xs'
              : 'text-slate-600 hover:bg-slate-50 hover:text-slate-900'
          }`}
        >
          Deposit
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={mode === 'withdraw'}
          onClick={() => handleSelectMode('withdraw')}
          className={`rounded-lg px-4 py-2.5 text-sm font-semibold transition-colors duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-700 ${
            mode === 'withdraw'
              ? 'bg-[#0F294A] text-white shadow-xs'
              : 'text-slate-600 hover:bg-slate-50 hover:text-slate-900'
          }`}
        >
          Withdraw
        </button>
      </div>

      <div className="mx-auto max-w-2xl">
        {/* Deposit Request Form (shown only in Deposit mode) */}
        {mode === 'deposit' && (
        <section
          aria-label="Deposit Request"
          className="rounded-xl border border-slate-200 bg-white p-6"
        >
          <div className="border-b border-slate-200 pb-4">
            <h2 className="font-display text-lg font-semibold text-slate-900">
              Deposit Request (Plan Wise)
            </h2>
            <p className="mt-1 text-xs text-slate-500">
              Choose your 90-day plan below, send that exact amount to the admin{' '}
              {depMethod} account, and enter your name, mobile number, and
              payment screenshot.
            </p>
          </div>

          <form onSubmit={handleDepositSubmit} className="mt-5 space-y-4">
            <div>
              <span className="block text-xs font-medium text-slate-700">
                Payment Method
              </span>
              <div className="mt-1.5 grid grid-cols-2 gap-1 rounded-lg bg-slate-100 p-1">
                {(['JazzCash', 'Easypaisa'] as const).map((method) => (
                  <button
                    key={method}
                    type="button"
                    onClick={() => setDepMethod(method)}
                    className={`rounded-md px-3 py-2 text-xs font-medium transition-colors duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-700 whitespace-nowrap ${
                      depMethod === method
                        ? 'bg-white text-slate-900 shadow-xs'
                        : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    {method}
                  </button>
                ))}
              </div>
            </div>

            {/* Admin-Configured Receiving Account Numbers */}
            {matchingAccounts.length > 0 ? (
              <div className="space-y-2.5">
                {matchingAccounts.map((acc) => (
                  <div
                    key={acc.id}
                    className="rounded-lg border border-slate-200 bg-slate-50/80 p-4"
                  >
                    <div className="flex items-start justify-between gap-3">
                      <div className="min-w-0">
                        <p className="text-xs font-medium text-slate-500">
                          Transfer To ({acc.method})
                        </p>
                        {acc.accountName && (
                          <p className="mt-1 text-sm font-semibold text-slate-900">
                            {acc.accountName}
                          </p>
                        )}
                        <p className="mt-0.5 font-mono text-base font-semibold tracking-tight text-[#126BBA] tabular-nums">
                          {acc.accountNumber}
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={() =>
                          handleCopyNumber(acc.id, acc.accountNumber)
                        }
                        className="inline-flex items-center gap-1.5 rounded-md border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-700 whitespace-nowrap shrink-0"
                      >
                        {copiedId === acc.id ? (
                          <>
                            <Check className="h-3.5 w-3.5 text-[#087C52]" />
                            Copied
                          </>
                        ) : (
                          <>
                            <Copy className="h-3.5 w-3.5" />
                            Copy Number
                          </>
                        )}
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            ) : (
              <div className="flex items-center justify-between gap-3 rounded-lg border border-dashed border-slate-200 bg-slate-50/60 px-4 py-3 text-xs text-slate-600">
                <span>
                  {isAdmin
                    ? `No ${depMethod} account number added in Admin yet.`
                    : `${depMethod} receiving number will appear here once configured by Admin.`}
                </span>
                {isAdmin && (
                  <button
                    type="button"
                    onClick={onOpenAdmin}
                    className="font-medium text-[#126BBA] hover:underline whitespace-nowrap shrink-0"
                  >
                    Add in Admin
                  </button>
                )}
              </div>
            )}

            <div>
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="block text-xs font-medium text-slate-700">
                  Select Plan to Deposit
                </span>
                <span className="text-xs font-medium text-[#087C52]">
                  {PLAN_DURATION_DAYS}-day plans · min 8%/day
                </span>
              </div>

              <div
                role="radiogroup"
                aria-label="Choose investment plan deposit amount"
                className="mt-2 grid grid-cols-1 gap-2 sm:grid-cols-2"
              >
                {INVESTMENT_PLANS.map((plan) => {
                  const active = plan.id === selectedPlan.id;
                  return (
                    <button
                      key={plan.id}
                      type="button"
                      role="radio"
                      aria-checked={active}
                      onClick={() => {
                        setSelectedPlanId(plan.id);
                        if (depError) setDepError(null);
                      }}
                      className={`group flex items-center gap-3 rounded-lg border p-2 text-left transition-colors duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-700 ${
                        active
                          ? 'border-[#126BBA] bg-sky-50/75 ring-1 ring-[#126BBA]/25'
                          : 'border-slate-200 bg-white hover:border-slate-300 hover:bg-slate-50'
                      }`}
                    >
                      <PlanThumbnail
                        planId={plan.id}
                        planName={plan.name}
                        className="h-11 w-14 rounded-md"
                      />
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center justify-between gap-2">
                          <span className="truncate text-xs font-semibold text-slate-900">
                            {plan.name}
                          </span>
                          <span className="font-mono text-[11px] font-semibold text-[#087C52] tabular-nums shrink-0">
                            {plan.dailyRate}%
                          </span>
                        </div>
                        <div className="mt-0.5 flex items-center justify-between gap-2">
                          <span className="font-mono text-xs font-semibold text-[#0F294A] tabular-nums">
                            {formatCurrency(plan.amount)}
                          </span>
                          <span className="font-mono text-[11px] text-slate-500 tabular-nums">
                            +{formatCurrency(plan.dailyProfit)}/d
                          </span>
                        </div>
                      </div>
                    </button>
                  );
                })}
              </div>

              <div className="mt-3 space-y-2 rounded-lg border border-emerald-200/80 bg-emerald-50/55 px-3.5 py-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="text-xs text-slate-700">
                    Deposit Amount:{' '}
                    <strong className="font-mono text-sm font-semibold text-[#0F294A] tabular-nums">
                      {formatCurrency(selectedPlan.amount)}
                    </strong>
                    <span className="mx-1.5 text-slate-300" aria-hidden="true">
                      ·
                    </span>
                    <span className="font-medium text-slate-800">
                      {selectedPlan.name}
                    </span>
                  </div>
                  <div className="font-mono text-xs text-[#087C52] tabular-nums">
                    +{formatCurrency(selectedPlan.dailyProfit)}/day ·{' '}
                    {formatCurrency(selectedPlan.totalReturn)} (90d)
                  </div>
                </div>
                <p className="border-t border-emerald-200/70 pt-2 text-[11px] leading-relaxed text-slate-700">
                  Once approved, your{' '}
                  <strong className="font-semibold text-[#0F294A]">
                    {selectedPlan.name}
                  </strong>{' '}
                  activates automatically for{' '}
                  <strong className="font-semibold text-[#0F294A]">
                    {PLAN_DURATION_DAYS} days
                  </strong>
                  , and daily profit is added to your withdrawable balance.
                </p>
              </div>
            </div>

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div>
                <label
                  htmlFor="dep-name"
                  className="block text-xs font-medium text-slate-700"
                >
                  Sender Full Name
                </label>
                <input
                  id="dep-name"
                  type="text"
                  value={depName}
                  onChange={(e) => {
                    setDepName(e.target.value);
                    if (depError) setDepError(null);
                  }}
                  placeholder="Account holder name"
                  className="mt-1.5 w-full rounded-lg border border-slate-200 bg-white px-3.5 py-2.5 text-sm text-slate-900 placeholder:text-slate-400 focus:border-[#126BBA] focus:outline-none focus:ring-2 focus:ring-sky-700/20"
                />
              </div>

              <div>
                <label
                  htmlFor="dep-number"
                  className="block text-xs font-medium text-slate-700"
                >
                  Sender Account Number
                </label>
                <input
                  id="dep-number"
                  type="tel"
                  value={depNumber}
                  onChange={(e) => {
                    setDepNumber(e.target.value);
                    if (depError) setDepError(null);
                  }}
                  placeholder="Enter full account number"
                  className="mt-1.5 w-full rounded-lg border border-slate-200 bg-white px-3.5 py-2.5 font-mono text-sm text-slate-900 placeholder:font-sans placeholder:text-slate-400 focus:border-[#126BBA] focus:outline-none focus:ring-2 focus:ring-sky-700/20"
                />
              </div>
            </div>

            {/* Payment Screenshot (Camera or Upload) */}
            <div>
              <div className="flex items-center justify-between gap-2">
                <span className="block text-xs font-medium text-slate-700">
                  Payment Screenshot (Proof)
                </span>
                {proofSizeKb !== null && (
                  <span className="font-mono text-[11px] text-[#087C52] tabular-nums">
                    Ready · {proofSizeKb} KB
                  </span>
                )}
              </div>

              <input
                ref={cameraInputRef}
                type="file"
                accept="image/*"
                capture="environment"
                onChange={(e) => void handleProofFileChange(e)}
                className="hidden"
                aria-label="Take payment photo"
              />
              <input
                ref={galleryInputRef}
                type="file"
                accept="image/*"
                onChange={(e) => void handleProofFileChange(e)}
                className="hidden"
                aria-label="Upload payment screenshot"
              />

              {proofDataUrl ? (
                <div className="mt-1.5 overflow-hidden rounded-lg border border-emerald-200 bg-emerald-50/40 p-2.5">
                  <img
                    src={proofDataUrl}
                    alt="Selected payment proof preview"
                    className="max-h-56 w-full rounded-md border border-slate-200 bg-white object-contain"
                  />
                  <div className="mt-2.5 flex items-center justify-between gap-2">
                    <button
                      type="button"
                      onClick={() => galleryInputRef.current?.click()}
                      className="inline-flex items-center gap-1.5 rounded-md border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50"
                    >
                      <ImagePlus className="h-3.5 w-3.5 text-[#126BBA]" />
                      Change
                    </button>
                    <button
                      type="button"
                      onClick={clearProof}
                      className="inline-flex items-center gap-1.5 rounded-md border border-red-200 bg-white px-3 py-1.5 text-xs font-medium text-[#DC2626] hover:bg-red-50"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                      Remove
                    </button>
                  </div>
                </div>
              ) : (
                <div className="mt-1.5 grid grid-cols-2 gap-2.5">
                  <button
                    type="button"
                    disabled={proofBusy}
                    onClick={() => cameraInputRef.current?.click()}
                    className="flex flex-col items-center justify-center gap-1.5 rounded-lg border border-dashed border-sky-300 bg-sky-50/50 px-3 py-4 text-xs font-semibold text-[#0F294A] hover:bg-sky-50 disabled:opacity-60 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-700"
                  >
                    {proofBusy ? (
                      <Loader2 className="h-5 w-5 animate-spin text-[#126BBA]" />
                    ) : (
                      <Camera className="h-5 w-5 text-[#126BBA]" />
                    )}
                    <span>Take Photo</span>
                  </button>
                  <button
                    type="button"
                    disabled={proofBusy}
                    onClick={() => galleryInputRef.current?.click()}
                    className="flex flex-col items-center justify-center gap-1.5 rounded-lg border border-dashed border-emerald-300 bg-emerald-50/45 px-3 py-4 text-xs font-semibold text-[#0F294A] hover:bg-emerald-50 disabled:opacity-60 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-700"
                  >
                    {proofBusy ? (
                      <Loader2 className="h-5 w-5 animate-spin text-[#087C52]" />
                    ) : (
                      <ImagePlus className="h-5 w-5 text-[#087C52]" />
                    )}
                    <span>Upload Screenshot</span>
                  </button>
                </div>
              )}

              <p className="mt-1.5 text-[11px] text-slate-500">
                Attach your JazzCash or Easypaisa payment receipt screenshot so
                admin can verify your deposit quickly.
              </p>
            </div>

            {depError && (
              <p role="alert" className="text-xs font-medium text-[#DC2626]">
                {depError}
              </p>
            )}

            <button
              type="submit"
              disabled={depBusy || proofBusy}
              className="w-full rounded-lg bg-[#126BBA] px-4 py-2.5 text-sm font-semibold text-white hover:bg-[#0F5A9E] disabled:opacity-60 transition-colors duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-700"
            >
              {depBusy
                ? 'Sending...'
                : proofBusy
                ? 'Processing Screenshot...'
                : `Send Deposit Request (${formatCurrency(selectedPlan.amount)})`}
            </button>
          </form>
        </section>
        )}

        {/* Withdrawal Request Form (shown only in Withdraw mode) */}
        {mode === 'withdraw' && (
        <section
          aria-label="Withdrawal Request"
          className="rounded-xl border border-slate-200 bg-white p-6"
        >
          <div className="border-b border-slate-200 pb-4">
            <h2 className="font-display text-lg font-semibold text-slate-900">
              Withdrawal Request
            </h2>
            <p className="mt-1 text-xs text-slate-500">
              Withdraw your earned profit daily during payout hours (10:00 AM –
              6:00 PM).
            </p>
          </div>

          <div className="mt-4 grid grid-cols-1 gap-2.5 sm:grid-cols-2">
            <div className="rounded-lg border border-emerald-200/80 bg-emerald-50/50 px-3.5 py-2.5">
              <span className="block text-[11px] font-medium text-emerald-900/75">
                Withdrawable Profit Balance
              </span>
              <span className="mt-0.5 block font-mono text-base font-semibold text-[#087C52] tabular-nums">
                {formatCurrency(balance)}
              </span>
            </div>
            <div className="rounded-lg border border-slate-200 bg-slate-50/80 px-3.5 py-2.5">
              <span className="block text-[11px] font-medium text-slate-600">
                Active Plans ({PLAN_DURATION_DAYS}d)
              </span>
              <span className="mt-0.5 block font-mono text-base font-semibold text-[#0F294A] tabular-nums">
                {formatCurrency(lockedPrincipal)}
              </span>
            </div>
          </div>

          <form onSubmit={handleWithdrawalSubmit} className="mt-5 space-y-4">
            <div>
              <span className="block text-xs font-medium text-slate-700">
                Payout Method
              </span>
              <div className="mt-1.5 grid grid-cols-2 gap-1 rounded-lg bg-slate-100 p-1">
                {(['JazzCash', 'Easypaisa'] as const).map((method) => (
                  <button
                    key={method}
                    type="button"
                    onClick={() => setWdMethod(method)}
                    className={`rounded-md px-3 py-2 text-xs font-medium transition-colors duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-700 whitespace-nowrap ${
                      wdMethod === method
                        ? 'bg-white text-slate-900 shadow-xs'
                        : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    {method}
                  </button>
                ))}
              </div>
            </div>

            <div>
              <label
                htmlFor="wd-amount"
                className="block text-xs font-medium text-slate-700"
              >
                Withdrawal Amount (Rs.)
              </label>
              <input
                id="wd-amount"
                type="number"
                min={1}
                step="any"
                value={wdAmount}
                onChange={(e) => {
                  setWdAmount(e.target.value);
                  if (wdError) setWdError(null);
                }}
                placeholder="Enter withdrawal amount"
                className="mt-1.5 w-full rounded-lg border border-slate-200 bg-white px-3.5 py-2.5 font-mono text-sm text-slate-900 placeholder:font-sans placeholder:text-slate-400 focus:border-[#126BBA] focus:outline-none focus:ring-2 focus:ring-sky-700/20 tabular-nums"
              />
            </div>

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div>
                <label
                  htmlFor="wd-name"
                  className="block text-xs font-medium text-slate-700"
                >
                  Account Holder Name
                </label>
                <input
                  id="wd-name"
                  type="text"
                  value={wdName}
                  onChange={(e) => {
                    setWdName(e.target.value);
                    if (wdError) setWdError(null);
                  }}
                  placeholder="Full account title"
                  className="mt-1.5 w-full rounded-lg border border-slate-200 bg-white px-3.5 py-2.5 text-sm text-slate-900 placeholder:text-slate-400 focus:border-[#126BBA] focus:outline-none focus:ring-2 focus:ring-sky-700/20"
                />
              </div>

              <div>
                <label
                  htmlFor="wd-account"
                  className="block text-xs font-medium text-slate-700"
                >
                  Full Account Number
                </label>
                <input
                  id="wd-account"
                  type="tel"
                  value={wdNumber}
                  onChange={(e) => {
                    setWdNumber(e.target.value);
                    if (wdError) setWdError(null);
                  }}
                  placeholder="Enter full account number"
                  className="mt-1.5 w-full rounded-lg border border-slate-200 bg-white px-3.5 py-2.5 font-mono text-sm text-slate-900 placeholder:font-sans placeholder:text-slate-400 focus:border-[#126BBA] focus:outline-none focus:ring-2 focus:ring-sky-700/20"
                />
              </div>
            </div>

            <div>
              <label
                htmlFor="wd-note"
                className="block text-xs font-medium text-slate-700"
              >
                Transfer Note (Optional)
              </label>
              <input
                id="wd-note"
                type="text"
                value={wdNote}
                onChange={(e) => setWdNote(e.target.value)}
                placeholder="Optional note for admin"
                className="mt-1.5 w-full rounded-lg border border-slate-200 bg-white px-3.5 py-2.5 text-sm text-slate-900 placeholder:text-slate-400 focus:border-[#126BBA] focus:outline-none focus:ring-2 focus:ring-sky-700/20"
              />
            </div>

            {wdError && (
              <p role="alert" className="text-xs font-medium text-[#DC2626]">
                {wdError}
              </p>
            )}

            <button
              type="submit"
              disabled={wdBusy}
              className="w-full rounded-lg bg-[#0F294A] px-4 py-2.5 text-sm font-semibold text-white hover:bg-[#183C6B] disabled:opacity-60 transition-colors duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-700"
            >
              {wdBusy ? 'Sending...' : 'Send Withdrawal Request'}
            </button>
          </form>

          {/* Withdrawal Hours & 24/7 Availability Notice */}
          <div className="mt-6 space-y-3 rounded-xl border border-slate-200/90 bg-[#F4F7FB] p-4">
            <div className="flex items-start gap-3">
              <span className="mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-white text-[#126BBA] ring-1 ring-slate-200/80">
                <Clock className="h-4 w-4" />
              </span>
              <div className="min-w-0">
                <p className="text-xs font-semibold text-[#0F294A]">
                  Withdrawal Timing: 10:00 AM – 6:00 PM
                </p>
                <p className="mt-1 text-xs leading-relaxed text-slate-600">
                  All withdrawal requests are reviewed and processed daily between{' '}
                  <strong className="font-mono font-semibold text-slate-800">
                    10:00 AM
                  </strong>{' '}
                  and{' '}
                  <strong className="font-mono font-semibold text-slate-800">
                    6:00 PM
                  </strong>
                  . Requests submitted outside these hours are processed in the next
                  payout window.
                </p>
              </div>
            </div>

            <div className="border-t border-slate-200/80 pt-3">
              <div className="flex items-start gap-3">
                <span className="mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-white text-[#087C52] ring-1 ring-slate-200/80">
                  <Globe className="h-4 w-4" />
                </span>
                <div className="min-w-0">
                  <p className="text-xs font-semibold text-[#087C52]">
                    Open 24/7 For Everyone
                  </p>
                  <p className="mt-1 text-xs leading-relaxed text-slate-600">
                    Our Invest Pro platform remains open{' '}
                    <strong className="font-semibold text-slate-800">
                      24 hours a day, 7 days a week
                    </strong>{' '}
                    — you can view plans, submit deposits, track automatic daily
                    profits, and access your account anytime.
                  </p>
                </div>
              </div>
            </div>
          </div>
        </section>
        )}
      </div>

      {/* Pending Requests Status Table */}
      <section
        aria-label="Pending Transfer Requests"
        className="rounded-xl border border-slate-200 bg-white"
      >
        <div className="flex flex-col gap-3 border-b border-slate-200 px-6 py-4 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h3 className="font-display text-base font-semibold text-slate-900">
              {mode === 'deposit' ? 'Pending Deposits' : 'Pending Withdrawals'} (
              {visiblePendingRequests.length})
            </h3>
            <p className="mt-0.5 text-xs text-slate-500">
              Submitted requests remain pending until reviewed by Super Admin.
            </p>
          </div>

          {isAdmin && visiblePendingRequests.length > 0 && (
            <button
              type="button"
              onClick={onOpenAdmin}
              className="inline-flex items-center rounded-lg border border-slate-200 bg-white px-3.5 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-700 whitespace-nowrap self-start sm:self-auto"
            >
              Open Super Admin
            </button>
          )}
        </div>

        {visiblePendingRequests.length === 0 ? (
          <div className="px-6 py-8 text-center text-xs text-slate-500">
            {mode === 'deposit'
              ? 'No pending deposit requests right now.'
              : 'No pending withdrawal requests right now.'}
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full border-collapse text-left text-sm">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50/70 text-xs font-medium text-slate-500">
                  <th className="py-2.5 pl-6 pr-4 font-medium">Type</th>
                  <th className="px-4 py-2.5 font-medium">Method</th>
                  <th className="px-4 py-2.5 font-medium">Name & Number</th>
                  <th className="px-4 py-2.5 font-medium">Reference / Note</th>
                  <th className="px-4 py-2.5 font-medium">Submitted</th>
                  <th className="px-4 py-2.5 font-medium">Status</th>
                  <th className="py-2.5 pl-4 pr-6 text-right font-medium">
                    Amount
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200">
                {visiblePendingRequests.map((req) => (
                  <tr key={req.id} className="h-12 hover:bg-slate-50/80">
                    <td className="py-2.5 pl-6 pr-4 font-medium text-slate-900 whitespace-nowrap">
                      {req.type}
                    </td>
                    <td className="px-4 py-2.5 text-slate-600 whitespace-nowrap">
                      {req.method}
                    </td>
                    <td className="px-4 py-2.5">
                      <div className="text-xs font-medium text-slate-900">
                        {req.accountName || '—'}
                      </div>
                      <div className="font-mono text-xs text-slate-500 tabular-nums">
                        {req.accountNumber || '—'}
                      </div>
                    </td>
                    <td className="px-4 py-2.5 font-mono text-xs text-slate-700">
                      <div>{req.info || '—'}</div>
                      {req.hasProof && (
                        <button
                          type="button"
                          onClick={() => setProofRequest(req)}
                          className="mt-1 inline-flex items-center gap-1 font-sans text-[11px] font-semibold text-[#126BBA] hover:underline"
                        >
                          <ImagePlus className="h-3 w-3 shrink-0" />
                          View Screenshot
                        </button>
                      )}
                    </td>
                    <td className="px-4 py-2.5 font-mono text-xs text-slate-500 whitespace-nowrap tabular-nums">
                      {formatTimestamp(req.createdAt)}
                    </td>
                    <td className="px-4 py-2.5 whitespace-nowrap">
                      <span className="inline-flex items-center gap-1.5 text-xs font-medium text-[#D97706]">
                        <Clock className="h-3.5 w-3.5 shrink-0" />
                        Pending
                      </span>
                    </td>
                    <td className="py-2.5 pl-4 pr-6 text-right font-mono text-sm font-medium text-slate-900 whitespace-nowrap tabular-nums">
                      {formatCurrency(req.amount)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>

      <PaymentProofModal
        request={proofRequest}
        onClose={() => setProofRequest(null)}
      />
    </div>
  );
}
