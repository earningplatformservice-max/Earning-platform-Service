import { FormEvent, useState } from 'react';
import { Check, Clock, Copy } from 'lucide-react';
import {
  AdminAccount,
  formatCurrency,
  formatTimestamp,
  InvestRequest,
  PaymentMethod,
} from '../types/investPro';

interface TransfersViewProps {
  balance: number;
  rate: number;
  autoProfitEnabled: boolean;
  adminAccounts: AdminAccount[];
  pendingRequests: InvestRequest[];
  isAdmin: boolean;
  onSubmitDeposit: (
    amount: number,
    method: PaymentMethod,
    accountName: string,
    accountNumber: string,
    trx: string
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

const DEPOSIT_PRESETS = [100, 500, 1000, 2500, 5000];

export function TransfersView({
  balance,
  rate,
  autoProfitEnabled,
  adminAccounts,
  pendingRequests,
  isAdmin,
  onSubmitDeposit,
  onSubmitWithdrawal,
  onOpenAdmin,
}: TransfersViewProps) {
  const [depAmount, setDepAmount] = useState('');
  const [depMethod, setDepMethod] = useState<PaymentMethod>('JazzCash');
  const [depName, setDepName] = useState('');
  const [depNumber, setDepNumber] = useState('');
  const [depTrx, setDepTrx] = useState('');
  const [depError, setDepError] = useState<string | null>(null);
  const [depBusy, setDepBusy] = useState(false);
  const [copiedId, setCopiedId] = useState<string | null>(null);

  const [wdAmount, setWdAmount] = useState('');
  const [wdMethod, setWdMethod] = useState<PaymentMethod>('JazzCash');
  const [wdName, setWdName] = useState('');
  const [wdNumber, setWdNumber] = useState('');
  const [wdNote, setWdNote] = useState('');
  const [wdError, setWdError] = useState<string | null>(null);
  const [wdBusy, setWdBusy] = useState(false);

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

  const handleDepositSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setDepBusy(true);
    const numericAmount = Number(depAmount);
    const err = await onSubmitDeposit(
      numericAmount,
      depMethod,
      depName,
      depNumber,
      depTrx
    );
    setDepBusy(false);
    if (err) {
      setDepError(err);
      return;
    }
    setDepError(null);
    setDepAmount('');
    setDepName('');
    setDepNumber('');
    setDepTrx('');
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
    <div className="space-y-8">
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        {/* Deposit Request Form */}
        <section
          aria-label="Deposit Request"
          className="rounded-xl border border-slate-200 bg-white p-6"
        >
          <div className="border-b border-slate-200 pb-4">
            <h2 className="font-display text-lg font-semibold text-slate-900">
              Deposit Request
            </h2>
            <p className="mt-1 text-xs text-slate-500">
              Select {depMethod}, send your transfer to an admin account below,
              then submit your name, full number, and transaction ID.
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
              <div className="flex items-center justify-between gap-2">
                <label
                  htmlFor="dep-amount"
                  className="block text-xs font-medium text-slate-700"
                >
                  Deposit Amount (Rs. 100 – Rs. 5,000)
                </label>
                <span className="font-mono text-xs font-medium text-[#087C52] tabular-nums">
                  Daily profit: {rate}%
                </span>
              </div>
              <input
                id="dep-amount"
                type="number"
                min={100}
                max={5000}
                step="any"
                value={depAmount}
                onChange={(e) => {
                  setDepAmount(e.target.value);
                  if (depError) setDepError(null);
                }}
                placeholder="Enter amount (Rs. 100 - 5,000)"
                className="mt-1.5 w-full rounded-lg border border-slate-200 bg-white px-3.5 py-2.5 font-mono text-sm text-slate-900 placeholder:font-sans placeholder:text-slate-400 focus:border-[#126BBA] focus:outline-none focus:ring-2 focus:ring-sky-700/20 tabular-nums"
              />
              <div className="mt-2 flex flex-wrap gap-1.5">
                {DEPOSIT_PRESETS.map((preset) => (
                  <button
                    key={preset}
                    type="button"
                    onClick={() => {
                      setDepAmount(String(preset));
                      if (depError) setDepError(null);
                    }}
                    className="rounded-md border border-slate-200 bg-slate-50 px-2.5 py-1 font-mono text-xs font-medium text-slate-700 hover:bg-slate-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-700 tabular-nums whitespace-nowrap"
                  >
                    Rs. {preset.toLocaleString('en-PK')}
                  </button>
                ))}
              </div>
              {Number(depAmount) >= 100 && Number(depAmount) <= 5000 && (
                <p className="mt-2 text-xs text-slate-600">
                  {autoProfitEnabled
                    ? 'Automatic daily profit after approval: '
                    : 'Estimated daily profit at current rate: '}
                  <strong className="font-mono font-semibold text-[#087C52] tabular-nums">
                    +{formatCurrency((Number(depAmount) * rate) / 100)} / day
                  </strong>{' '}
                  ({rate}%)
                </p>
              )}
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

            <div>
              <label
                htmlFor="dep-trx"
                className="block text-xs font-medium text-slate-700"
              >
                Transaction ID / Reference
              </label>
              <input
                id="dep-trx"
                type="text"
                value={depTrx}
                onChange={(e) => {
                  setDepTrx(e.target.value);
                  if (depError) setDepError(null);
                }}
                placeholder="Enter transaction ID or reference"
                className="mt-1.5 w-full rounded-lg border border-slate-200 bg-white px-3.5 py-2.5 font-mono text-sm text-slate-900 placeholder:font-sans placeholder:text-slate-400 focus:border-[#126BBA] focus:outline-none focus:ring-2 focus:ring-sky-700/20"
              />
            </div>

            {depError && (
              <p role="alert" className="text-xs font-medium text-[#DC2626]">
                {depError}
              </p>
            )}

            <button
              type="submit"
              disabled={depBusy}
              className="w-full rounded-lg bg-[#126BBA] px-4 py-2.5 text-sm font-semibold text-white hover:bg-[#0F5A9E] disabled:opacity-60 transition-colors duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-700"
            >
              {depBusy ? 'Sending...' : 'Send Deposit Request'}
            </button>
          </form>
        </section>

        {/* Withdrawal Request Form */}
        <section
          aria-label="Withdrawal Request"
          className="rounded-xl border border-slate-200 bg-white p-6"
        >
          <div className="flex items-start justify-between gap-4 border-b border-slate-200 pb-4">
            <div>
              <h2 className="font-display text-lg font-semibold text-slate-900">
                Withdrawal Request
              </h2>
              <p className="mt-1 text-xs text-slate-500">
                Enter your full account title and receiving number to request a
                payout.
              </p>
            </div>
            <div className="text-right shrink-0">
              <span className="block text-xs text-slate-500">Available</span>
              <span className="font-mono text-sm font-semibold text-[#087C52] tabular-nums">
                {formatCurrency(balance)}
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
        </section>
      </div>

      {/* Pending Requests Status Table */}
      <section
        aria-label="Pending Transfer Requests"
        className="rounded-xl border border-slate-200 bg-white"
      >
        <div className="flex flex-col gap-3 border-b border-slate-200 px-6 py-4 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h3 className="font-display text-base font-semibold text-slate-900">
              Pending Requests ({pendingRequests.length})
            </h3>
            <p className="mt-0.5 text-xs text-slate-500">
              Submitted requests remain pending until reviewed by Super Admin.
            </p>
          </div>

          {isAdmin && pendingRequests.length > 0 && (
            <button
              type="button"
              onClick={onOpenAdmin}
              className="inline-flex items-center rounded-lg border border-slate-200 bg-white px-3.5 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-700 whitespace-nowrap self-start sm:self-auto"
            >
              Open Super Admin
            </button>
          )}
        </div>

        {pendingRequests.length === 0 ? (
          <div className="px-6 py-8 text-center text-xs text-slate-500">
            No pending deposit or withdrawal requests right now.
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
                {pendingRequests.map((req) => (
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
                      {req.info || '—'}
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
    </div>
  );
}
