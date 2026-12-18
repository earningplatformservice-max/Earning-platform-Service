import { FormEvent, useEffect, useMemo, useState } from 'react';
import {
  CheckCircle2,
  Clock,
  Eye,
  EyeOff,
  KeyRound,
  Plus,
  RotateCcw,
  Trash2,
  XCircle,
} from 'lucide-react';
import {
  AdminAccount,
  formatCurrency,
  formatTimestamp,
  HelpMessage,
  InvestRequest,
  PaymentMethod,
  ProfitRecord,
  RequestStatus,
} from '../types/investPro';

interface AdminViewProps {
  adminEmail: string;
  managedByEnv: boolean;
  usersCount: number;
  rate: number;
  autoProfitEnabled: boolean;
  totalUserBalances: number;
  totalActivePrincipal: number;
  totalProfitPaid: number;
  adminAccounts: AdminAccount[];
  requests: InvestRequest[];
  helpMessages: HelpMessage[];
  profits: ProfitRecord[];
  onSaveRate: (newRate: number) => Promise<string | null>;
  onToggleAutoProfit: (enabled: boolean) => Promise<void>;
  onChangeAdminPassword: (
    currentPassword: string,
    newPassword: string
  ) => Promise<string | null>;
  onAddAdminAccount: (
    method: PaymentMethod,
    accountName: string,
    accountNumber: string
  ) => Promise<string | null>;
  onRemoveAdminAccount: (id: string) => Promise<void>;
  onApproveRequest: (id: string) => Promise<void>;
  onRejectRequest: (id: string) => Promise<void>;
  onResetAll: () => Promise<void>;
}

type AdminFilter = 'Pending' | 'all' | 'Approved' | 'Rejected';

export function AdminView({
  adminEmail,
  managedByEnv,
  usersCount,
  rate,
  autoProfitEnabled,
  totalUserBalances,
  totalActivePrincipal,
  totalProfitPaid,
  adminAccounts,
  requests,
  helpMessages,
  profits,
  onSaveRate,
  onToggleAutoProfit,
  onChangeAdminPassword,
  onAddAdminAccount,
  onRemoveAdminAccount,
  onApproveRequest,
  onRejectRequest,
  onResetAll,
}: AdminViewProps) {
  const [rateInput, setRateInput] = useState(String(rate));
  const [rateError, setRateError] = useState<string | null>(null);
  const [rateBusy, setRateBusy] = useState(false);

  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmNewPassword, setConfirmNewPassword] = useState('');
  const [showPasswords, setShowPasswords] = useState(false);
  const [passwordError, setPasswordError] = useState<string | null>(null);
  const [passwordBusy, setPasswordBusy] = useState(false);

  const [newAccMethod, setNewAccMethod] = useState<PaymentMethod>('JazzCash');
  const [newAccName, setNewAccName] = useState('');
  const [newAccNumber, setNewAccNumber] = useState('');
  const [accountError, setAccountError] = useState<string | null>(null);
  const [accountBusy, setAccountBusy] = useState(false);

  const [filter, setFilter] = useState<AdminFilter>('Pending');
  const [confirmReset, setConfirmReset] = useState(false);

  useEffect(() => {
    setRateInput(String(rate));
  }, [rate]);

  const counts = useMemo(() => {
    let pending = 0;
    let approved = 0;
    let rejected = 0;
    for (const r of requests) {
      if (r.status === 'Pending') pending += 1;
      else if (r.status === 'Approved') approved += 1;
      else rejected += 1;
    }
    return { pending, approved, rejected, all: requests.length };
  }, [requests]);

  const filteredRequests = useMemo(() => {
    const ordered = requests.slice().reverse();
    if (filter === 'all') return ordered;
    return ordered.filter((r) => r.status === filter);
  }, [requests, filter]);

  const handleRateSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setRateBusy(true);
    const numeric = Number(rateInput);
    const err = await onSaveRate(numeric);
    setRateBusy(false);
    if (err) {
      setRateError(err);
      return;
    }
    setRateError(null);
  };

  const handleAddAccountSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setAccountBusy(true);
    const err = await onAddAdminAccount(newAccMethod, newAccName, newAccNumber);
    setAccountBusy(false);
    if (err) {
      setAccountError(err);
      return;
    }
    setAccountError(null);
    setNewAccName('');
    setNewAccNumber('');
  };

  const handlePasswordSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (!currentPassword) {
      setPasswordError('Enter your current admin password.');
      return;
    }
    if (newPassword.length < 6 || newPassword.length > 128) {
      setPasswordError('New password must be between 6 and 128 characters.');
      return;
    }
    if (newPassword !== confirmNewPassword) {
      setPasswordError('New passwords do not match.');
      return;
    }
    setPasswordBusy(true);
    const err = await onChangeAdminPassword(currentPassword, newPassword);
    setPasswordBusy(false);
    if (err) {
      setPasswordError(err);
      return;
    }
    setPasswordError(null);
    setCurrentPassword('');
    setNewPassword('');
    setConfirmNewPassword('');
  };

  const renderStatus = (status: RequestStatus) => {
    if (status === 'Approved') {
      return (
        <span className="inline-flex items-center gap-1.5 text-xs font-medium text-[#16A34A]">
          <CheckCircle2 className="h-3.5 w-3.5 shrink-0" />
          Approved
        </span>
      );
    }
    if (status === 'Rejected') {
      return (
        <span className="inline-flex items-center gap-1.5 text-xs font-medium text-[#DC2626]">
          <XCircle className="h-3.5 w-3.5 shrink-0" />
          Rejected
        </span>
      );
    }
    return (
      <span className="inline-flex items-center gap-1.5 text-xs font-medium text-[#D97706]">
        <Clock className="h-3.5 w-3.5 shrink-0" />
        Pending
      </span>
    );
  };

  return (
    <div className="space-y-8">
      {/* Super Admin Header & Daily Rate */}
      <section
        aria-label="Super Admin Controls"
        className="rounded-xl border border-slate-200 bg-white"
      >
        <div className="flex flex-col gap-4 border-b border-slate-200 px-6 py-5 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h2 className="font-display text-lg font-semibold text-slate-900">
              Super Admin Panel
            </h2>
            <p className="mt-1 text-xs text-slate-500">
              Signed in as{' '}
              <strong className="font-mono font-medium text-slate-700">
                {adminEmail}
              </strong>{' '}
              · Users:{' '}
              <strong className="font-mono font-semibold text-slate-900 tabular-nums">
                {usersCount}
              </strong>{' '}
              · Balances:{' '}
              <strong className="font-mono font-semibold text-[#087C52] tabular-nums">
                {formatCurrency(totalUserBalances)}
              </strong>{' '}
              · Active Principal:{' '}
              <strong className="font-mono font-semibold text-slate-900 tabular-nums">
                {formatCurrency(totalActivePrincipal)}
              </strong>{' '}
              · Profit Paid:{' '}
              <strong className="font-mono font-semibold text-[#087C52] tabular-nums">
                +{formatCurrency(totalProfitPaid)}
              </strong>{' '}
              · Rate:{' '}
              <strong className="font-mono font-semibold text-[#126BBA] tabular-nums">
                {rate}%
              </strong>
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            {!confirmReset ? (
              <button
                type="button"
                onClick={() => setConfirmReset(true)}
                className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3.5 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-700 whitespace-nowrap shrink-0"
              >
                <RotateCcw className="h-3.5 w-3.5" />
                Reset Ledger
              </button>
            ) : (
              <div className="inline-flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => {
                    onResetAll();
                    setConfirmReset(false);
                  }}
                  className="inline-flex items-center rounded-lg bg-[#DC2626] px-3 py-2 text-xs font-semibold text-white hover:bg-red-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-red-600 whitespace-nowrap"
                >
                  Confirm Reset
                </button>
                <button
                  type="button"
                  onClick={() => setConfirmReset(false)}
                  className="inline-flex items-center rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50 whitespace-nowrap"
                >
                  Cancel
                </button>
              </div>
            )}
          </div>
        </div>

        <form
          onSubmit={handleRateSubmit}
          className="flex flex-col gap-4 px-6 py-5 sm:flex-row sm:items-end sm:justify-between"
        >
          <div className="flex flex-col gap-4 sm:flex-row sm:items-end">
            <div className="w-full sm:w-56">
              <label
                htmlFor="admin-rate"
                className="block text-xs font-medium text-slate-700"
              >
                Daily profit percentage (%)
              </label>
              <input
                id="admin-rate"
                type="number"
                step="0.1"
                min={0}
                max={100}
                value={rateInput}
                onChange={(e) => {
                  setRateInput(e.target.value);
                  if (rateError) setRateError(null);
                }}
                className="mt-1.5 w-full rounded-lg border border-slate-200 bg-white px-3.5 py-2 font-mono text-sm text-slate-900 focus:border-[#126BBA] focus:outline-none focus:ring-2 focus:ring-sky-700/20 tabular-nums"
              />
            </div>

            <button
              type="submit"
              disabled={rateBusy}
              className="inline-flex items-center justify-center rounded-lg bg-[#126BBA] px-4 py-2 text-sm font-semibold text-white hover:bg-[#0F5A9E] disabled:opacity-60 transition-colors duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-700 whitespace-nowrap shrink-0"
            >
              {rateBusy ? 'Saving...' : 'Save Percentage'}
            </button>
          </div>

          <div className="flex flex-col gap-1.5 sm:items-end">
            <button
              type="button"
              onClick={() => onToggleAutoProfit(!autoProfitEnabled)}
              className={`inline-flex items-center justify-center rounded-lg border px-3.5 py-2 text-xs font-semibold transition-colors duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-700 whitespace-nowrap ${
                autoProfitEnabled
                  ? 'border-emerald-200 bg-emerald-50 text-[#087C52] hover:bg-emerald-100'
                  : 'border-slate-200 bg-slate-100 text-slate-700 hover:bg-slate-200'
              }`}
            >
              Auto Daily Profit: {autoProfitEnabled ? 'Active (Every 24h)' : 'Paused'}
            </button>
            <p className="text-[11px] text-slate-500">
              Changing percentage automatically applies to future daily profit credits.
            </p>
          </div>

          {rateError && (
            <p role="alert" className="text-xs font-medium text-[#DC2626]">
              {rateError}
            </p>
          )}
        </form>
      </section>

      {/* Change Admin Password */}
      <section
        aria-label="Admin Password"
        className="rounded-xl border border-slate-200 bg-white"
      >
        <div className="flex flex-col gap-2 border-b border-slate-200 px-6 py-5 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h3 className="flex items-center gap-2 font-display text-base font-semibold text-slate-900">
              <KeyRound className="h-4 w-4 text-slate-600" />
              Admin Password
            </h3>
            <p className="mt-1 text-xs text-slate-500">
              {managedByEnv
                ? 'Controlled by the ADMIN_PASSWORD secret in AI Studio Settings → Secrets.'
                : 'Update the password for your Super Admin account.'}
            </p>
          </div>

          {!managedByEnv && (
            <button
              type="button"
              onClick={() => setShowPasswords((prev) => !prev)}
              className="inline-flex items-center gap-1.5 self-start rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-700 sm:self-auto"
            >
              {showPasswords ? (
                <>
                  <EyeOff className="h-3.5 w-3.5" />
                  Hide passwords
                </>
              ) : (
                <>
                  <Eye className="h-3.5 w-3.5" />
                  Show passwords
                </>
              )}
            </button>
          )}
        </div>

        {managedByEnv ? (
          <div className="px-6 py-5 text-xs leading-relaxed text-slate-600">
            Your Admin password is set through the <span className="font-mono font-medium text-slate-800">ADMIN_PASSWORD</span> secret in AI Studio <strong className="font-medium text-slate-800">Settings → Secrets</strong>. Update that secret to change your password, or remove it from Secrets if you want to manage the password directly here.
          </div>
        ) : (
          <form onSubmit={handlePasswordSubmit} className="px-6 py-5">
            <div className="grid grid-cols-1 gap-4 md:grid-cols-12 md:items-end">
              <div className="md:col-span-3">
                <label
                  htmlFor="admin-current-password"
                  className="block text-xs font-medium text-slate-700"
                >
                  Current Password
                </label>
                <input
                  id="admin-current-password"
                  type={showPasswords ? 'text' : 'password'}
                  value={currentPassword}
                  onChange={(e) => {
                    setCurrentPassword(e.target.value);
                    if (passwordError) setPasswordError(null);
                  }}
                  placeholder="Current password"
                  className="mt-1.5 w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm text-slate-900 placeholder:text-slate-400 focus:border-[#126BBA] focus:outline-none focus:ring-2 focus:ring-sky-700/20"
                />
              </div>

              <div className="md:col-span-3">
                <label
                  htmlFor="admin-new-password"
                  className="block text-xs font-medium text-slate-700"
                >
                  New Password
                </label>
                <input
                  id="admin-new-password"
                  type={showPasswords ? 'text' : 'password'}
                  value={newPassword}
                  onChange={(e) => {
                    setNewPassword(e.target.value);
                    if (passwordError) setPasswordError(null);
                  }}
                  placeholder="Minimum 6 characters"
                  className="mt-1.5 w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm text-slate-900 placeholder:text-slate-400 focus:border-[#126BBA] focus:outline-none focus:ring-2 focus:ring-sky-700/20"
                />
              </div>

              <div className="md:col-span-3">
                <label
                  htmlFor="admin-confirm-password"
                  className="block text-xs font-medium text-slate-700"
                >
                  Confirm New Password
                </label>
                <input
                  id="admin-confirm-password"
                  type={showPasswords ? 'text' : 'password'}
                  value={confirmNewPassword}
                  onChange={(e) => {
                    setConfirmNewPassword(e.target.value);
                    if (passwordError) setPasswordError(null);
                  }}
                  placeholder="Re-enter new password"
                  className="mt-1.5 w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm text-slate-900 placeholder:text-slate-400 focus:border-[#126BBA] focus:outline-none focus:ring-2 focus:ring-sky-700/20"
                />
              </div>

              <div className="md:col-span-3">
                <button
                  type="submit"
                  disabled={passwordBusy}
                  className="inline-flex w-full items-center justify-center rounded-lg bg-[#0F294A] px-4 py-2 text-sm font-semibold text-white hover:bg-[#183C6B] disabled:opacity-60 transition-colors duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-700 whitespace-nowrap"
                >
                  {passwordBusy ? 'Updating...' : 'Update Password'}
                </button>
              </div>
            </div>

            {passwordError && (
              <p role="alert" className="mt-3 text-xs font-medium text-[#DC2626]">
                {passwordError}
              </p>
            )}
          </form>
        )}
      </section>

      {/* Add & Manage Own Receiving Account Numbers */}
      <section
        aria-label="My Receiving Account Numbers"
        className="rounded-xl border border-slate-200 bg-white"
      >
        <div className="border-b border-slate-200 px-6 py-5">
          <h3 className="font-display text-base font-semibold text-slate-900">
            My Account Numbers (For Receiving Deposits)
          </h3>
          <p className="mt-1 text-xs text-slate-500">
            Add your own JazzCash or Easypaisa account numbers and names. Users
            will see these numbers on the Deposit Request page to transfer funds
            to you.
          </p>
        </div>

        <form
          onSubmit={handleAddAccountSubmit}
          className="border-b border-slate-200 px-6 py-5"
        >
          <div className="grid grid-cols-1 gap-4 md:grid-cols-12 md:items-end">
            <div className="md:col-span-3">
              <span className="block text-xs font-medium text-slate-700">
                Account Type
              </span>
              <div className="mt-1.5 grid grid-cols-2 gap-1 rounded-lg bg-slate-100 p-1">
                {(['JazzCash', 'Easypaisa'] as const).map((method) => (
                  <button
                    key={method}
                    type="button"
                    onClick={() => setNewAccMethod(method)}
                    className={`rounded-md px-2.5 py-1.5 text-xs font-medium transition-colors duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-700 whitespace-nowrap ${
                      newAccMethod === method
                        ? 'bg-white text-slate-900 shadow-xs'
                        : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    {method}
                  </button>
                ))}
              </div>
            </div>

            <div className="md:col-span-3">
              <label
                htmlFor="new-acc-name"
                className="block text-xs font-medium text-slate-700"
              >
                Account Holder Name
              </label>
              <input
                id="new-acc-name"
                type="text"
                value={newAccName}
                onChange={(e) => {
                  setNewAccName(e.target.value);
                  if (accountError) setAccountError(null);
                }}
                placeholder="Enter account name"
                className="mt-1.5 w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm text-slate-900 placeholder:text-slate-400 focus:border-[#126BBA] focus:outline-none focus:ring-2 focus:ring-sky-700/20"
              />
            </div>

            <div className="md:col-span-4">
              <label
                htmlFor="new-acc-number"
                className="block text-xs font-medium text-slate-700"
              >
                Full Account / Mobile Number
              </label>
              <input
                id="new-acc-number"
                type="tel"
                value={newAccNumber}
                onChange={(e) => {
                  setNewAccNumber(e.target.value);
                  if (accountError) setAccountError(null);
                }}
                placeholder="Enter full account number"
                className="mt-1.5 w-full rounded-lg border border-slate-200 bg-white px-3 py-2 font-mono text-sm text-slate-900 placeholder:font-sans placeholder:text-slate-400 focus:border-[#126BBA] focus:outline-none focus:ring-2 focus:ring-sky-700/20"
              />
            </div>

            <div className="md:col-span-2">
              <button
                type="submit"
                disabled={accountBusy}
                className="inline-flex w-full items-center justify-center gap-1.5 rounded-lg bg-[#0F294A] px-4 py-2 text-sm font-semibold text-white hover:bg-[#183C6B] disabled:opacity-60 transition-colors duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-700 whitespace-nowrap"
              >
                <Plus className="h-4 w-4 shrink-0" />
                {accountBusy ? 'Adding...' : 'Add Number'}
              </button>
            </div>
          </div>

          {accountError && (
            <p role="alert" className="mt-3 text-xs font-medium text-[#DC2626]">
              {accountError}
            </p>
          )}
        </form>

        {adminAccounts.length === 0 ? (
          <div className="px-6 py-8 text-center text-xs text-slate-500">
            No account numbers added yet. Use the form above to add your
            JazzCash or Easypaisa number.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full border-collapse text-left text-sm">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50/70 text-xs font-medium text-slate-500">
                  <th className="py-2.5 pl-6 pr-4 font-medium">Method</th>
                  <th className="px-4 py-2.5 font-medium">
                    Account Holder Name
                  </th>
                  <th className="px-4 py-2.5 font-medium">Account Number</th>
                  <th className="py-2.5 pl-4 pr-6 text-right font-medium">
                    Action
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200">
                {adminAccounts.map((acc) => (
                  <tr key={acc.id} className="h-11 hover:bg-slate-50/80">
                    <td className="py-2.5 pl-6 pr-4 font-medium text-slate-900 whitespace-nowrap">
                      {acc.method}
                    </td>
                    <td className="px-4 py-2.5 text-slate-700">
                      {acc.accountName || '—'}
                    </td>
                    <td className="px-4 py-2.5 font-mono text-sm font-medium text-[#126BBA] tabular-nums">
                      {acc.accountNumber}
                    </td>
                    <td className="py-2.5 pl-4 pr-6 text-right whitespace-nowrap">
                      <button
                        type="button"
                        onClick={() => onRemoveAdminAccount(acc.id)}
                        className="inline-flex items-center gap-1 rounded-md border border-slate-200 bg-white px-2.5 py-1 text-xs font-medium text-[#DC2626] hover:bg-red-50 transition-colors duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-red-600"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                        Remove
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>

      {/* Requests Management Table */}
      <section
        aria-label="Requests Management"
        className="rounded-xl border border-slate-200 bg-white"
      >
        <div className="flex flex-col gap-4 border-b border-slate-200 px-6 py-5 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h3 className="font-display text-base font-semibold text-slate-900">
              Requests Management
            </h3>
            <p className="mt-0.5 text-xs text-slate-500">
              Review user account info, sender/recipient names, full account
              numbers, and approve or reject requests.
            </p>
          </div>

          <div
            role="group"
            aria-label="Filter admin requests"
            className="inline-flex flex-wrap items-center gap-1 rounded-lg bg-slate-100 p-1 self-start sm:self-auto"
          >
            {(
              [
                ['Pending', `Pending (${counts.pending})`],
                ['all', `All (${counts.all})`],
                ['Approved', `Approved (${counts.approved})`],
                ['Rejected', `Rejected (${counts.rejected})`],
              ] as const
            ).map(([key, label]) => (
              <button
                key={key}
                type="button"
                onClick={() => setFilter(key)}
                className={`rounded-md px-3 py-1.5 text-xs font-medium transition-colors duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-700 whitespace-nowrap shrink-0 tabular-nums ${
                  filter === key
                    ? 'bg-white text-slate-900 shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                {label}
              </button>
            ))}
          </div>
        </div>

        {filteredRequests.length === 0 ? (
          <div className="px-6 py-10 text-center text-xs text-slate-500">
            No requests in this view yet.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full border-collapse text-left text-sm">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50/70 text-xs font-medium text-slate-500">
                  <th className="py-2.5 pl-6 pr-4 font-medium">Type</th>
                  <th className="px-4 py-2.5 font-medium">User Account</th>
                  <th className="px-4 py-2.5 font-medium">Method</th>
                  <th className="px-4 py-2.5 font-medium">Name & Number</th>
                  <th className="px-4 py-2.5 font-medium">Reference / Note</th>
                  <th className="px-4 py-2.5 font-medium">Submitted</th>
                  <th className="px-4 py-2.5 font-medium">Status</th>
                  <th className="px-4 py-2.5 text-right font-medium">Amount</th>
                  <th className="py-2.5 pl-4 pr-6 text-right font-medium">
                    Actions
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200">
                {filteredRequests.map((req) => (
                  <tr key={req.id} className="h-12 hover:bg-slate-50/80">
                    <td className="py-2.5 pl-6 pr-4 font-medium text-slate-900 whitespace-nowrap">
                      {req.type}
                    </td>
                    <td className="px-4 py-2.5">
                      <div className="text-xs font-medium text-slate-900">
                        {req.userName || '—'}
                      </div>
                      <div className="font-mono text-xs text-slate-500">
                        {req.userContact || '—'}
                      </div>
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
                      {renderStatus(req.status)}
                    </td>
                    <td className="px-4 py-2.5 text-right font-mono text-sm font-medium text-slate-900 whitespace-nowrap tabular-nums">
                      {formatCurrency(req.amount)}
                    </td>
                    <td className="py-2.5 pl-4 pr-6 text-right whitespace-nowrap">
                      {req.status === 'Pending' ? (
                        <div className="inline-flex items-center justify-end gap-2">
                          <button
                            type="button"
                            onClick={() => onApproveRequest(req.id)}
                            className="rounded-md bg-[#087C52] px-3 py-1.5 text-xs font-semibold text-white hover:bg-[#066341] transition-colors duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-700 whitespace-nowrap"
                          >
                            Approve
                          </button>
                          <button
                            type="button"
                            onClick={() => onRejectRequest(req.id)}
                            className="rounded-md border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-[#DC2626] hover:bg-red-50 transition-colors duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-red-600 whitespace-nowrap"
                          >
                            Reject
                          </button>
                        </div>
                      ) : (
                        <span className="text-xs text-slate-400">
                          Processed
                        </span>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>

      {/* Recent Automatic Daily Profit Payouts */}
      <section
        aria-label="Automatic Daily Profit Payouts"
        className="rounded-xl border border-slate-200 bg-white p-6"
      >
        <div className="flex flex-col justify-between gap-2 sm:flex-row sm:items-center">
          <h3 className="font-display text-base font-semibold text-slate-900">
            Automatic Daily Profit Payouts ({profits.length})
          </h3>
          <span className="font-mono text-xs font-semibold text-[#087C52] tabular-nums">
            Total Paid: +{formatCurrency(totalProfitPaid)}
          </span>
        </div>
        {profits.length === 0 ? (
          <p className="mt-2 text-xs text-slate-500">
            No automatic daily profits credited yet. Approved deposits (Rs. 100 – Rs. 5,000) receive {rate}% every 24 hours automatically.
          </p>
        ) : (
          <div className="mt-4 overflow-x-auto">
            <table className="w-full border-collapse text-left text-sm">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50/70 text-xs font-medium text-slate-500">
                  <th className="py-2 pr-4 font-medium">User</th>
                  <th className="px-4 py-2 font-medium">Principal</th>
                  <th className="px-4 py-2 font-medium">Rate</th>
                  <th className="px-4 py-2 font-medium">Credited On</th>
                  <th className="py-2 pl-4 text-right font-medium">Amount</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200">
                {profits
                  .slice()
                  .reverse()
                  .slice(0, 25)
                  .map((p) => (
                    <tr key={p.id} className="h-10 hover:bg-slate-50/80">
                      <td className="py-2 pr-4 font-medium text-slate-900">
                        {p.userName}
                      </td>
                      <td className="px-4 py-2 font-mono text-xs text-slate-700 tabular-nums">
                        {formatCurrency(p.principal)}
                      </td>
                      <td className="px-4 py-2 font-mono text-xs text-[#126BBA] tabular-nums">
                        {p.rate}%
                      </td>
                      <td className="px-4 py-2 font-mono text-xs text-slate-500 tabular-nums">
                        {formatTimestamp(p.creditedAt)}
                      </td>
                      <td className="py-2 pl-4 text-right font-mono text-xs font-semibold text-[#087C52] tabular-nums">
                        +{formatCurrency(p.amount)}
                      </td>
                    </tr>
                  ))}
              </tbody>
            </table>
          </div>
        )}
      </section>

      {/* Help Inquiries Log */}
      <section
        aria-label="Help Inquiries Log"
        className="rounded-xl border border-slate-200 bg-white p-6"
      >
        <h3 className="font-display text-base font-semibold text-slate-900">
          Submitted Help Requests ({helpMessages.length})
        </h3>
        {helpMessages.length === 0 ? (
          <p className="mt-2 text-xs text-slate-500">
            No help requests logged yet.
          </p>
        ) : (
          <ul className="mt-4 divide-y divide-slate-200">
            {helpMessages
              .slice()
              .reverse()
              .map((h) => (
                <li
                  key={h.id}
                  className="flex flex-col justify-between gap-1 py-3 sm:flex-row sm:items-center"
                >
                  <div>
                    <p className="text-sm text-slate-800">{h.message}</p>
                    {(h.userName || h.userContact) && (
                      <p className="mt-0.5 text-xs text-slate-500">
                        {h.userName} ·{' '}
                        <span className="font-mono">{h.userContact}</span>
                      </p>
                    )}
                  </div>
                  <span className="font-mono text-xs text-slate-400 whitespace-nowrap tabular-nums">
                    {formatTimestamp(h.createdAt)}
                  </span>
                </li>
              ))}
          </ul>
        )}
      </section>
    </div>
  );
}
