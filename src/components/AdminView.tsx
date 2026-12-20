import { FormEvent, useMemo, useState } from 'react';
import {
  CheckCircle2,
  Clock,
  Image as ImageIcon,
  Plus,
  RotateCcw,
  ShieldCheck,
  Trash2,
  XCircle,
} from 'lucide-react';
import {
  AdminAccount,
  formatCurrency,
  formatTimestamp,
  HelpMessage,
  INVESTMENT_PLANS,
  InvestRequest,
  PaymentMethod,
  PLAN_DURATION_DAYS,
  ProfitRecord,
  PurchasedPlan,
  RequestStatus,
} from '../types/investPro';
import { PaymentProofModal } from './PaymentProofModal';
import { PlanThumbnail } from './PlanThumbnail';

interface AdminViewProps {
  adminEmail: string;
  usersCount: number;
  activePlansCount: number;
  totalUserBalances: number;
  totalActivePrincipal: number;
  totalProfitPaid: number;
  adminAccounts: AdminAccount[];
  requests: InvestRequest[];
  helpMessages: HelpMessage[];
  profits: ProfitRecord[];
  userPlans: PurchasedPlan[];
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
  usersCount,
  activePlansCount,
  totalUserBalances,
  totalActivePrincipal,
  totalProfitPaid,
  adminAccounts,
  requests,
  helpMessages,
  profits,
  userPlans,
  onAddAdminAccount,
  onRemoveAdminAccount,
  onApproveRequest,
  onRejectRequest,
  onResetAll,
}: AdminViewProps) {
  const [newAccMethod, setNewAccMethod] = useState<PaymentMethod>('JazzCash');
  const [newAccName, setNewAccName] = useState('');
  const [newAccNumber, setNewAccNumber] = useState('');
  const [accountError, setAccountError] = useState<string | null>(null);
  const [accountBusy, setAccountBusy] = useState(false);

  const [filter, setFilter] = useState<AdminFilter>('Pending');
  const [confirmReset, setConfirmReset] = useState(false);
  const [proofRequest, setProofRequest] = useState<InvestRequest | null>(null);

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
      {/* Super Admin Header & Summary Metrics */}
      <section
        aria-label="Super Admin Controls"
        className="overflow-hidden rounded-xl border border-slate-200 bg-white"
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
              · Plan Limits:{' '}
              <strong className="font-mono font-medium text-[#126BBA]">
                Rs. 100 – Rs. 5,000 · {PLAN_DURATION_DAYS} Days · Min 8%/day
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

        <div className="grid grid-cols-2 divide-y divide-slate-200 sm:grid-cols-3 sm:divide-y-0 sm:divide-x lg:grid-cols-5">
          <div className="px-5 py-4">
            <p className="text-xs font-medium text-slate-500">Users</p>
            <p className="mt-1 font-mono text-xl font-semibold text-slate-900 tabular-nums">
              {usersCount}
            </p>
          </div>
          <div className="px-5 py-4">
            <p className="text-xs font-medium text-slate-500">Active Plans</p>
            <p className="mt-1 font-mono text-xl font-semibold text-[#126BBA] tabular-nums">
              {activePlansCount}
            </p>
          </div>
          <div className="px-5 py-4">
            <p className="text-xs font-medium text-slate-500">Active Plan Volume</p>
            <p className="mt-1 font-mono text-lg font-semibold text-[#0F294A] tabular-nums">
              {formatCurrency(totalActivePrincipal)}
            </p>
          </div>
          <div className="px-5 py-4">
            <p className="text-xs font-medium text-slate-500">Balances</p>
            <p className="mt-1 font-mono text-lg font-semibold text-[#087C52] tabular-nums">
              {formatCurrency(totalUserBalances)}
            </p>
          </div>
          <div className="px-5 py-4">
            <p className="text-xs font-medium text-slate-500">Profit Paid</p>
            <p className="mt-1 font-mono text-lg font-semibold text-[#087C52] tabular-nums">
              +{formatCurrency(totalProfitPaid)}
            </p>
          </div>
        </div>
      </section>

      {/* Locked 90-Day Investment Plans Catalog */}
      <section
        aria-label="90-Day Investment Plans"
        className="rounded-xl border border-slate-200 bg-white"
      >
        <div className="flex flex-col gap-1 border-b border-slate-200 px-6 py-5 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h3 className="font-display text-base font-semibold text-slate-900">
              90-Day Investment Plans (Locked)
            </h3>
            <p className="mt-0.5 text-xs text-slate-500">
              The editable percentage system has been replaced with these fixed
              line-wise plans (Rs. 100 – Rs. 5,000, {PLAN_DURATION_DAYS}-day limit,
              minimum 8% daily profit). Enforced by Firestore security rules.
            </p>
          </div>
          <span className="font-mono text-xs font-medium text-[#087C52] whitespace-nowrap">
            Auto Payout Every 24h
          </span>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full border-collapse text-left text-sm">
            <thead>
              <tr className="border-b border-slate-200 bg-[#F4F7FB] text-xs font-medium text-slate-600">
                <th className="py-2.5 pl-6 pr-4 font-medium">#</th>
                <th className="px-4 py-2.5 font-medium">Plan</th>
                <th className="px-4 py-2.5 font-medium">Price</th>
                <th className="px-4 py-2.5 font-medium">Daily Rate</th>
                <th className="px-4 py-2.5 font-medium">Daily Profit</th>
                <th className="px-4 py-2.5 font-medium">Duration</th>
                <th className="py-2.5 pl-4 pr-6 text-right font-medium">
                  90-Day Return
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200">
              {INVESTMENT_PLANS.map((plan) => (
                <tr key={plan.id} className="group h-14 hover:bg-slate-50/80">
                  <td className="py-2 pl-6 pr-4 font-mono text-xs text-slate-500 tabular-nums">
                    {plan.order}
                  </td>
                  <td className="px-4 py-2 text-sm font-medium text-slate-900 whitespace-nowrap">
                    <div className="flex items-center gap-3">
                      <PlanThumbnail
                        planId={plan.id}
                        planName={plan.name}
                        className="h-9 w-12 rounded-md"
                      />
                      <span>{plan.name}</span>
                    </div>
                  </td>
                  <td className="px-4 py-2 font-mono text-xs font-semibold text-slate-900 tabular-nums whitespace-nowrap">
                    {formatCurrency(plan.amount)}
                  </td>
                  <td className="px-4 py-2 font-mono text-xs font-medium text-[#126BBA] tabular-nums whitespace-nowrap">
                    {plan.dailyRate}%
                  </td>
                  <td className="px-4 py-2 font-mono text-xs font-semibold text-[#087C52] tabular-nums whitespace-nowrap">
                    +{formatCurrency(plan.dailyProfit)}
                  </td>
                  <td className="px-4 py-2 font-mono text-xs text-slate-600 tabular-nums whitespace-nowrap">
                    {plan.durationDays} Days
                  </td>
                  <td className="py-2 pl-4 pr-6 text-right font-mono text-xs font-semibold text-[#0F294A] tabular-nums whitespace-nowrap">
                    {formatCurrency(plan.totalReturn)}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      {/* Cloud Database & Admin Security Status */}
      <section
        aria-label="Cloud Database & Admin Security"
        className="rounded-xl border border-slate-200 bg-white px-6 py-5"
      >
        <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h3 className="flex items-center gap-2 font-display text-base font-semibold text-slate-900">
              <ShieldCheck className="h-4 w-4 text-[#087C52]" />
              Cloud Database & Admin Security
            </h3>
            <p className="mt-1 text-xs leading-relaxed text-slate-500">
              All user accounts, balances, purchased plans, deposit approvals,
              profits, and chat histories are permanently stored in Cloud
              Firestore and secured by verified Admin authentication (
              <span className="font-mono text-slate-700">{adminEmail}</span>).
            </p>
          </div>
        </div>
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
                      <div>{req.info || '—'}</div>
                      {req.hasProof && (
                        <button
                          type="button"
                          onClick={() => setProofRequest(req)}
                          className="mt-1 inline-flex items-center gap-1 font-sans text-[11px] font-semibold text-[#126BBA] hover:underline"
                        >
                          <ImageIcon className="h-3.5 w-3.5 shrink-0" />
                          View Screenshot
                        </button>
                      )}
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

      {/* All Purchased 90-Day Plans */}
      <section
        aria-label="All Purchased Plans"
        className="rounded-xl border border-slate-200 bg-white p-6"
      >
        <div className="flex flex-col justify-between gap-2 sm:flex-row sm:items-center">
          <h3 className="font-display text-base font-semibold text-slate-900">
            All Purchased Plans ({userPlans.length})
          </h3>
          <span className="font-mono text-xs font-medium text-[#126BBA] tabular-nums">
            Active: {activePlansCount} · Volume: {formatCurrency(totalActivePrincipal)}
          </span>
        </div>
        {userPlans.length === 0 ? (
          <p className="mt-2 text-xs text-slate-500">
            No member has purchased a 90-day plan yet. Once a deposit is approved,
            users can purchase any plan from Rs. 100 to Rs. 5,000.
          </p>
        ) : (
          <div className="mt-4 overflow-x-auto">
            <table className="w-full border-collapse text-left text-sm">
              <thead>
                <tr className="border-b border-slate-200 bg-[#F4F7FB] text-xs font-medium text-slate-600">
                  <th className="py-2.5 pr-4 font-medium">User</th>
                  <th className="px-4 py-2.5 font-medium">Plan</th>
                  <th className="px-4 py-2.5 font-medium">Price</th>
                  <th className="px-4 py-2.5 font-medium">Daily Profit</th>
                  <th className="px-4 py-2.5 font-medium">Progress</th>
                  <th className="px-4 py-2.5 font-medium">Status</th>
                  <th className="py-2.5 pl-4 text-right font-medium">Earned</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200">
                {userPlans.slice(0, 50).map((pl) => (
                  <tr key={pl.id} className="h-11 hover:bg-slate-50/80">
                    <td className="py-2 pr-4 font-medium text-slate-900">
                      {pl.userName}
                    </td>
                    <td className="px-4 py-2 text-xs font-medium text-slate-800 whitespace-nowrap">
                      {pl.planName}
                    </td>
                    <td className="px-4 py-2 font-mono text-xs text-slate-700 tabular-nums whitespace-nowrap">
                      {formatCurrency(pl.amount)}
                    </td>
                    <td className="px-4 py-2 font-mono text-xs text-[#126BBA] tabular-nums whitespace-nowrap">
                      +{formatCurrency(pl.dailyProfit)} ({pl.dailyRate}%)
                    </td>
                    <td className="px-4 py-2 font-mono text-xs text-slate-600 tabular-nums whitespace-nowrap">
                      {pl.daysCredited} / {pl.durationDays}
                    </td>
                    <td className="px-4 py-2 whitespace-nowrap">
                      {pl.status === 'Active' ? (
                        <span className="inline-flex items-center gap-1 text-xs font-medium text-[#126BBA]">
                          <Clock className="h-3.5 w-3.5 shrink-0" />
                          Active
                        </span>
                      ) : (
                        <span className="inline-flex items-center gap-1 text-xs font-medium text-[#16A34A]">
                          <CheckCircle2 className="h-3.5 w-3.5 shrink-0" />
                          Completed
                        </span>
                      )}
                    </td>
                    <td className="py-2 pl-4 text-right font-mono text-xs font-semibold text-[#087C52] tabular-nums whitespace-nowrap">
                      +{formatCurrency(pl.totalEarned)}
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
            No automatic daily profits credited yet. Active 90-day plans receive
            minimum 8% daily profit every 24 hours automatically.
          </p>
        ) : (
          <div className="mt-4 overflow-x-auto">
            <table className="w-full border-collapse text-left text-sm">
              <thead>
                <tr className="border-b border-slate-200 bg-[#F4F7FB] text-xs font-medium text-slate-600">
                  <th className="py-2.5 pr-4 font-medium">User</th>
                  <th className="px-4 py-2.5 font-medium">Plan</th>
                  <th className="px-4 py-2.5 font-medium">Amount</th>
                  <th className="px-4 py-2.5 font-medium">Rate</th>
                  <th className="px-4 py-2.5 font-medium">Credited On</th>
                  <th className="py-2.5 pl-4 text-right font-medium">Profit</th>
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
                      <td className="px-4 py-2 text-xs font-medium text-slate-800 whitespace-nowrap">
                        {p.planName || 'Plan'}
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

      <PaymentProofModal
        request={proofRequest}
        onClose={() => setProofRequest(null)}
      />
    </div>
  );
}
