import { useMemo, useState } from 'react';
import {
  ArrowDownLeft,
  ArrowUpRight,
  CheckCircle2,
  Clock,
  Search,
  XCircle,
} from 'lucide-react';
import {
  formatCurrency,
  formatTimestamp,
  InvestProData,
  NavSection,
  PLAN_DURATION_DAYS,
  RequestType,
} from '../types/investPro';
import { PlanThumbnail } from './PlanThumbnail';

interface DashboardViewProps {
  data: InvestProData;
  isAdmin: boolean;
  onNavigate: (section: NavSection) => void;
  onOpenAdmin: () => void;
}

type HistoryFilter = 'all' | RequestType;
type QueueTab = 'Pending' | 'Rejected';

export function DashboardView({
  data,
  isAdmin,
  onNavigate,
  onOpenAdmin,
}: DashboardViewProps) {
  const [historyFilter, setHistoryFilter] = useState<HistoryFilter>('all');
  const [historyQuery, setHistoryQuery] = useState('');
  const [queueTab, setQueueTab] = useState<QueueTab>('Pending');

  const completedTransactions = useMemo(
    () =>
      data.requests
        .filter((r) => r.status === 'Approved')
        .slice()
        .reverse(),
    [data.requests]
  );

  const pendingRequests = useMemo(
    () =>
      data.requests
        .filter((r) => r.status === 'Pending')
        .slice()
        .reverse(),
    [data.requests]
  );

  const rejectedRequests = useMemo(
    () =>
      data.requests
        .filter((r) => r.status === 'Rejected')
        .slice()
        .reverse(),
    [data.requests]
  );

  const filteredHistory = useMemo(() => {
    const q = historyQuery.trim().toLowerCase();
    return completedTransactions.filter((tx) => {
      if (historyFilter !== 'all' && tx.type !== historyFilter) {
        return false;
      }
      if (!q) return true;
      return (
        tx.accountName.toLowerCase().includes(q) ||
        tx.accountNumber.toLowerCase().includes(q) ||
        tx.info.toLowerCase().includes(q) ||
        tx.method.toLowerCase().includes(q) ||
        tx.type.toLowerCase().includes(q) ||
        String(tx.amount).includes(q)
      );
    });
  }, [completedTransactions, historyFilter, historyQuery]);

  const totalApprovedDeposits = useMemo(
    () =>
      completedTransactions
        .filter((tx) => tx.type === 'Deposit')
        .reduce((sum, tx) => sum + tx.amount, 0),
    [completedTransactions]
  );

  const totalApprovedWithdrawals = useMemo(
    () =>
      completedTransactions
        .filter((tx) => tx.type === 'Withdrawal')
        .reduce((sum, tx) => sum + tx.amount, 0),
    [completedTransactions]
  );

  const pendingTotalAmount = useMemo(
    () => pendingRequests.reduce((sum, req) => sum + req.amount, 0),
    [pendingRequests]
  );

  const activePlans = useMemo(
    () => data.purchasedPlans.filter((p) => p.status === 'Active'),
    [data.purchasedPlans]
  );

  const visibleQueueItems =
    queueTab === 'Pending' ? pendingRequests : rejectedRequests;

  return (
    <div className="space-y-8">
      {/* Primary Balance & Summary Strip */}
      <section
        aria-label="Account Overview"
        className="overflow-hidden rounded-xl border border-slate-200/90 bg-white shadow-xs"
      >
        <div className="flex flex-col justify-between gap-4 bg-gradient-to-r from-[#0B2240] via-[#103A68] to-[#0B5A53] px-6 py-5 text-white sm:flex-row sm:items-center">
          <div>
            <p className="text-xs font-medium text-sky-200/90">
              {isAdmin ? 'Admin Overview · Cloud Ledger' : 'Member Dashboard · Account Ledger'}
            </p>
            <h2 className="mt-1 font-display text-lg font-semibold text-white">
              Account Balance Summary
            </h2>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <button
              type="button"
              onClick={() => onNavigate('transfers')}
              className="inline-flex items-center rounded-lg bg-white px-4 py-2 text-xs font-semibold text-[#0B2240] hover:bg-sky-50 transition-colors duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-300 whitespace-nowrap shrink-0"
            >
              Deposit / Withdraw
            </button>
            <button
              type="button"
              onClick={() => onNavigate('plans')}
              className="inline-flex items-center rounded-lg border border-white/25 bg-white/10 px-3.5 py-2 text-xs font-medium text-white hover:bg-white/20 transition-colors duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-300 whitespace-nowrap shrink-0"
            >
              Investment Plans
            </button>
            <button
              type="button"
              onClick={() => onNavigate('share')}
              className="inline-flex items-center rounded-lg border border-white/25 bg-white/10 px-3.5 py-2 text-xs font-medium text-white hover:bg-white/20 transition-colors duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-300 whitespace-nowrap shrink-0"
            >
              Share & Invite
            </button>
            <button
              type="button"
              onClick={() => onNavigate('chat')}
              className="inline-flex items-center rounded-lg border border-white/25 bg-white/10 px-3.5 py-2 text-xs font-medium text-white hover:bg-white/20 transition-colors duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-300 whitespace-nowrap shrink-0"
            >
              Admin Chat
            </button>
          </div>
        </div>

        <div className="grid grid-cols-1 divide-y divide-slate-200/80 sm:grid-cols-2 sm:divide-y-0 sm:divide-x lg:grid-cols-4">
          <div className="bg-emerald-50/45 px-6 py-5">
            <p className="text-xs font-medium text-emerald-900/75">
              {isAdmin ? 'Total User Balances' : 'Withdrawable Profit Balance'}
            </p>
            <p className="mt-1.5 font-mono text-2xl font-semibold tracking-tight text-[#087C52] tabular-nums">
              {formatCurrency(data.balance)}
            </p>
            <p className="mt-1.5 text-xs text-slate-600">
              {isAdmin
                ? 'Combined withdrawable profit balances'
                : 'Withdrawable daily (10:00 AM – 6:00 PM)'}
            </p>
          </div>

          <div className="bg-sky-50/45 px-6 py-5">
            <p className="text-xs font-medium text-sky-950/75">
              Active Plans ({PLAN_DURATION_DAYS}d)
            </p>
            <p className="mt-1.5 font-mono text-2xl font-semibold tracking-tight text-[#0F294A] tabular-nums">
              {activePlans.length}{' '}
              <span className="text-sm font-medium text-slate-500">
                {activePlans.length === 1 ? 'plan' : 'plans'}
              </span>
            </p>
            <p className="mt-1.5 font-mono text-xs text-slate-600 tabular-nums">
              {formatCurrency(data.activePrincipal)} invested
            </p>
          </div>

          <div className="bg-sky-50/30 px-6 py-5">
            <p className="text-xs font-medium text-sky-950/75">
              Daily Auto Profit
            </p>
            <p className="mt-1.5 font-mono text-2xl font-semibold tracking-tight text-[#126BBA] tabular-nums">
              +{formatCurrency(data.dailyAutoProfit)}
            </p>
            <p className="mt-1.5 font-mono text-xs text-slate-600 tabular-nums">
              Min 8%/day · Every 24h auto credit
            </p>
          </div>

          <div className="bg-emerald-50/30 px-6 py-5">
            <p className="text-xs font-medium text-emerald-900/75">
              Total Profit Earned
            </p>
            <p className="mt-1.5 font-mono text-2xl font-semibold tracking-tight text-[#087C52] tabular-nums">
              +{formatCurrency(data.totalProfitEarned)}
            </p>
            <p className="mt-1.5 font-mono text-xs text-slate-600 tabular-nums">
              {data.profits.length} credits
              {data.nextProfitAt
                ? ` · Next: ${formatTimestamp(data.nextProfitAt)}`
                : ''}
            </p>
          </div>
        </div>
      </section>

      {/* Active 90-Day Plans Summary */}
      <section
        aria-label="My Active 90-Day Plans"
        className="rounded-xl border border-slate-200 bg-white"
      >
        <div className="flex flex-col gap-3 border-b border-slate-200 px-6 py-5 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h2 className="font-display text-lg font-semibold text-slate-900">
              {isAdmin ? 'Active 90-Day Plans Across Users' : 'My Active 90-Day Plans'}
            </h2>
            <p className="mt-1 text-xs text-slate-500">
              Line-wise plans from Rs. 100 to Rs. 5,000 with minimum 8% daily
              automatic profit for up to {PLAN_DURATION_DAYS} days.
            </p>
          </div>
          <button
            type="button"
            onClick={() => onNavigate('plans')}
            className="inline-flex items-center self-start rounded-lg bg-[#126BBA] px-4 py-2 text-xs font-semibold text-white hover:bg-[#0F5A9E] transition-colors duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-700 whitespace-nowrap shrink-0 sm:self-auto"
          >
            {isAdmin ? 'View All Plans' : 'View / Buy Plans'}
          </button>
        </div>

        {activePlans.length === 0 ? (
          <div className="px-6 py-8 text-center">
            <p className="text-sm font-medium text-slate-900">
              No active 90-day plans yet
            </p>
            <p className="mx-auto mt-1 max-w-md text-xs text-slate-500">
              {isAdmin
                ? 'Active plans purchased by members will appear here with 90-day progress.'
                : 'Deposit between Rs. 100 and Rs. 5,000, then choose any plan to start earning automatic daily profit (min 8%/day).'}
            </p>
          </div>
        ) : (
          <div className="divide-y divide-slate-200">
            {activePlans.slice(0, 6).map((plan) => {
              const pct = Math.min(
                100,
                Math.round((plan.daysCredited / plan.durationDays) * 100)
              );
              return (
                <div
                  key={plan.id}
                  className="group flex flex-col gap-3 px-6 py-4 sm:flex-row sm:items-center sm:justify-between"
                >
                  <div className="flex items-center gap-3.5 min-w-0 flex-1">
                    <PlanThumbnail
                      planId={plan.planId}
                      planName={plan.planName}
                      className="h-12 w-16 rounded-md"
                    />
                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1">
                        <span className="text-sm font-semibold text-slate-900">
                          {plan.planName}
                        </span>
                        <span className="font-mono text-xs text-slate-500 tabular-nums">
                          {formatCurrency(plan.amount)} · {plan.dailyRate}%/day
                        </span>
                        {isAdmin && (
                          <span className="text-xs text-slate-500">
                            · {plan.userName}
                          </span>
                        )}
                      </div>
                      <div className="mt-2 flex items-center gap-3">
                        <div className="h-2 w-full max-w-xs overflow-hidden rounded-full bg-slate-100">
                          <div
                            className="h-full rounded-full bg-gradient-to-r from-[#126BBA] to-[#087C52]"
                            style={{ width: `${pct}%` }}
                          />
                        </div>
                        <span className="font-mono text-xs text-slate-600 whitespace-nowrap tabular-nums">
                          Active · Day {plan.daysCredited} / {plan.durationDays}
                        </span>
                      </div>
                    </div>
                  </div>
                  <div className="flex items-center gap-6 sm:text-right">
                    <div>
                      <p className="text-[11px] text-slate-500">Daily Profit</p>
                      <p className="font-mono text-sm font-semibold text-[#126BBA] tabular-nums whitespace-nowrap">
                        +{formatCurrency(plan.dailyProfit)}
                      </p>
                    </div>
                    <div>
                      <p className="text-[11px] text-slate-500">Earned</p>
                      <p className="font-mono text-sm font-semibold text-[#087C52] tabular-nums whitespace-nowrap">
                        +{formatCurrency(plan.totalEarned)}
                      </p>
                    </div>
                    <div className="hidden md:block">
                      <p className="text-[11px] text-slate-500">Next Credit</p>
                      <p className="font-mono text-xs text-slate-600 tabular-nums whitespace-nowrap">
                        {plan.nextProfitAt
                          ? formatTimestamp(plan.nextProfitAt)
                          : 'Scheduled'}
                      </p>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </section>

      {/* Dedicated Transaction History Section (Approved & Completed Only) */}
      <section
        id="transaction-history"
        aria-label="Transaction History"
        className="rounded-xl border border-slate-200 bg-white"
      >
        <div className="flex flex-col gap-4 border-b border-slate-200 px-6 py-5 lg:flex-row lg:items-center lg:justify-between">
          <div>
            <h2 className="font-display text-lg font-semibold text-slate-900">
              Transaction History
            </h2>
            <p className="mt-1 text-xs text-slate-500">
              Approved and completed deposits and withdrawals, listed separately
              from pending requests.
            </p>
          </div>

          <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
            <div className="relative">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
              <input
                type="search"
                value={historyQuery}
                onChange={(e) => setHistoryQuery(e.target.value)}
                placeholder="Search name, number, or ref"
                aria-label="Search transaction history"
                className="w-full rounded-lg border border-slate-200 bg-white py-2 pl-9 pr-3 text-xs text-slate-900 placeholder:text-slate-400 focus:border-[#126BBA] focus:outline-none focus:ring-2 focus:ring-sky-700/20 sm:w-56"
              />
            </div>

            <div
              role="group"
              aria-label="Filter transaction history by type"
              className="inline-flex items-center gap-1 rounded-lg bg-slate-100 p-1 self-start sm:self-auto"
            >
              {(['all', 'Deposit', 'Withdrawal'] as const).map((typeOpt) => {
                const active = historyFilter === typeOpt;
                const label =
                  typeOpt === 'all'
                    ? 'All'
                    : typeOpt === 'Deposit'
                    ? 'Deposits'
                    : 'Withdrawals';
                return (
                  <button
                    key={typeOpt}
                    type="button"
                    onClick={() => setHistoryFilter(typeOpt)}
                    className={`rounded-md px-3 py-1.5 text-xs font-medium transition-colors duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-700 whitespace-nowrap shrink-0 ${
                      active
                        ? 'bg-white text-slate-900 shadow-xs'
                        : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    {label}
                  </button>
                );
              })}
            </div>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-x-6 gap-y-2 border-b border-slate-200 bg-[#F4F7FB] px-6 py-3 text-xs text-slate-600">
          <span>
            Completed Deposits:{' '}
            <strong className="font-mono font-semibold text-[#087C52] tabular-nums">
              {formatCurrency(totalApprovedDeposits)}
            </strong>
          </span>
          <span aria-hidden="true" className="text-slate-300">
            ·
          </span>
          <span>
            Completed Withdrawals:{' '}
            <strong className="font-mono font-semibold text-slate-900 tabular-nums">
              {formatCurrency(totalApprovedWithdrawals)}
            </strong>
          </span>
          <span aria-hidden="true" className="text-slate-300">
            ·
          </span>
          <span>
            Showing{' '}
            <strong className="font-mono font-semibold text-slate-900 tabular-nums">
              {filteredHistory.length}
            </strong>{' '}
            of{' '}
            <strong className="font-mono font-semibold text-slate-900 tabular-nums">
              {completedTransactions.length}
            </strong>{' '}
            completed records
          </span>
        </div>

        {completedTransactions.length === 0 ? (
          <div className="px-6 py-12 text-center">
            <p className="text-sm font-medium text-slate-900">
              No completed transactions yet
            </p>
            <p className="mx-auto mt-1 max-w-md text-xs leading-relaxed text-slate-500">
              Approved deposits and withdrawals will appear in this transaction
              history once reviewed in the Super Admin panel.
            </p>
            <div className="mt-5 flex flex-wrap items-center justify-center gap-3">
              {!isAdmin && (
                <button
                  type="button"
                  onClick={() => onNavigate('transfers')}
                  className="inline-flex items-center rounded-lg bg-[#126BBA] px-4 py-2 text-xs font-semibold text-white hover:bg-[#0F5A9E] transition-colors duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-700 whitespace-nowrap"
                >
                  Submit Deposit Request
                </button>
              )}
              {isAdmin && pendingRequests.length > 0 && (
                <button
                  type="button"
                  onClick={onOpenAdmin}
                  className="inline-flex items-center rounded-lg border border-slate-200 bg-white px-4 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50 transition-colors duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-700 whitespace-nowrap"
                >
                  Review Pending ({pendingRequests.length})
                </button>
              )}
            </div>
          </div>
        ) : filteredHistory.length === 0 ? (
          <div className="px-6 py-10 text-center">
            <p className="text-sm font-medium text-slate-900">
              No matching completed transactions
            </p>
            <p className="mt-1 text-xs text-slate-500">
              Clear your search filter or switch transaction type to view all
              completed records.
            </p>
            <button
              type="button"
              onClick={() => {
                setHistoryFilter('all');
                setHistoryQuery('');
              }}
              className="mt-4 inline-flex items-center rounded-lg border border-slate-200 bg-white px-3.5 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-700"
            >
              Reset Filters
            </button>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full border-collapse text-left text-sm">
              <thead>
                <tr className="border-b border-slate-200 bg-[#F4F7FB] text-xs font-medium text-slate-600">
                  <th className="py-2.5 pl-6 pr-4 font-medium">Type</th>
                  <th className="px-4 py-2.5 font-medium">Method</th>
                  <th className="px-4 py-2.5 font-medium">Name & Number</th>
                  <th className="px-4 py-2.5 font-medium">Reference / Note</th>
                  <th className="px-4 py-2.5 font-medium">Completed</th>
                  <th className="px-4 py-2.5 font-medium">Status</th>
                  <th className="py-2.5 pl-4 pr-6 text-right font-medium">
                    Amount
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200">
                {filteredHistory.map((tx) => {
                  const isDeposit = tx.type === 'Deposit';
                  return (
                    <tr
                      key={tx.id}
                      className="h-12 transition-colors hover:bg-slate-50/80"
                    >
                      <td className="py-2.5 pl-6 pr-4 whitespace-nowrap">
                        <span className="inline-flex items-center gap-2 font-medium text-slate-900">
                          {isDeposit ? (
                            <ArrowDownLeft className="h-4 w-4 text-[#087C52]" />
                          ) : (
                            <ArrowUpRight className="h-4 w-4 text-slate-600" />
                          )}
                          {tx.type}
                        </span>
                      </td>
                      <td className="px-4 py-2.5 text-slate-600 whitespace-nowrap">
                        {tx.method}
                      </td>
                      <td className="px-4 py-2.5">
                        <div className="text-xs font-medium text-slate-900">
                          {tx.accountName || '—'}
                        </div>
                        <div className="font-mono text-xs text-slate-500 tabular-nums">
                          {tx.accountNumber || '—'}
                        </div>
                      </td>
                      <td className="px-4 py-2.5 font-mono text-xs text-slate-700">
                        {tx.info || '—'}
                      </td>
                      <td className="px-4 py-2.5 font-mono text-xs text-slate-500 whitespace-nowrap tabular-nums">
                        {formatTimestamp(tx.processedAt ?? tx.createdAt)}
                      </td>
                      <td className="px-4 py-2.5 whitespace-nowrap">
                        <span className="inline-flex items-center gap-1.5 text-xs font-medium text-[#16A34A]">
                          <CheckCircle2 className="h-3.5 w-3.5 shrink-0" />
                          Completed
                        </span>
                      </td>
                      <td
                        className={`py-2.5 pl-4 pr-6 text-right font-mono text-sm font-semibold whitespace-nowrap tabular-nums ${
                          isDeposit ? 'text-[#087C52]' : 'text-slate-900'
                        }`}
                      >
                        {isDeposit ? '+' : '-'}
                        {formatCurrency(tx.amount)}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </section>

      {/* Automatic Daily Profit Credits */}
      <section
        aria-label="Automatic Daily Profit History"
        className="rounded-xl border border-slate-200 bg-white"
      >
        <div className="flex flex-col gap-2 border-b border-slate-200 px-6 py-5 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h2 className="font-display text-lg font-semibold text-slate-900">
              Automatic Daily Profit Credits
            </h2>
            <p className="mt-1 text-xs text-slate-500">
              Active 90-day plans (Rs. 100 – Rs. 5,000) automatically earn at
              least <strong className="font-mono font-semibold text-slate-700">8%</strong>{' '}
              daily profit every 24 hours directly into your balance.
            </p>
          </div>
          <div className="font-mono text-xs font-semibold text-[#087C52] tabular-nums whitespace-nowrap">
            Total Credited: +{formatCurrency(data.totalProfitEarned)}
          </div>
        </div>

        {data.profits.length === 0 ? (
          <div className="px-6 py-8 text-center">
            <p className="text-sm font-medium text-slate-900">
              No automatic profit credits yet
            </p>
            <p className="mt-1 text-xs text-slate-500">
              Purchase any 90-day plan (Rs. 100 – Rs. 5,000) to receive daily
              automatic profit (minimum 8%/day) every 24 hours.
            </p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full border-collapse text-left text-sm">
              <thead>
                <tr className="border-b border-slate-200 bg-[#F4F7FB] text-xs font-medium text-slate-600">
                  {isAdmin && (
                    <th className="py-2.5 pl-6 pr-4 font-medium">User</th>
                  )}
                  <th
                    className={`py-2.5 font-medium ${
                      isAdmin ? 'px-4' : 'pl-6 pr-4'
                    }`}
                  >
                    Plan
                  </th>
                  <th className="px-4 py-2.5 font-medium">Plan Amount</th>
                  <th className="px-4 py-2.5 font-medium">Daily Rate</th>
                  <th className="px-4 py-2.5 font-medium">Credited On</th>
                  <th className="py-2.5 pl-4 pr-6 text-right font-medium">
                    Profit Added
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200">
                {data.profits
                  .slice()
                  .reverse()
                  .map((prf) => (
                    <tr key={prf.id} className="h-11 hover:bg-slate-50/80">
                      {isAdmin && (
                        <td className="py-2.5 pl-6 pr-4 font-medium text-slate-900">
                          {prf.userName}
                        </td>
                      )}
                      <td
                        className={`py-2.5 text-xs font-medium text-slate-800 whitespace-nowrap ${
                          isAdmin ? 'px-4' : 'pl-6 pr-4'
                        }`}
                      >
                        {prf.planName || 'Plan'}
                      </td>
                      <td className="px-4 py-2.5 font-mono text-xs text-slate-700 tabular-nums">
                        {formatCurrency(prf.principal)}
                      </td>
                      <td className="px-4 py-2.5 font-mono text-xs font-medium text-[#126BBA] tabular-nums">
                        {prf.rate}%
                      </td>
                      <td className="px-4 py-2.5 font-mono text-xs text-slate-500 whitespace-nowrap tabular-nums">
                        {formatTimestamp(prf.creditedAt)}
                      </td>
                      <td className="py-2.5 pl-4 pr-6 text-right font-mono text-sm font-semibold text-[#087C52] whitespace-nowrap tabular-nums">
                        +{formatCurrency(prf.amount)}
                      </td>
                    </tr>
                  ))}
              </tbody>
            </table>
          </div>
        )}
      </section>

      {/* Separate Pending & Rejected Requests Queue */}
      <section
        aria-label="Pending Requests Queue"
        className="rounded-xl border border-slate-200 bg-white"
      >
        <div className="flex flex-col gap-4 border-b border-slate-200 px-6 py-5 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h2 className="font-display text-lg font-semibold text-slate-900">
              Pending Requests Queue
            </h2>
            <p className="mt-1 text-xs text-slate-500">
              Unprocessed deposit and withdrawal requests awaiting Super Admin
              action.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <div
              role="group"
              aria-label="Filter queue status"
              className="inline-flex items-center gap-1 rounded-lg bg-slate-100 p-1"
            >
              <button
                type="button"
                onClick={() => setQueueTab('Pending')}
                className={`rounded-md px-3 py-1.5 text-xs font-medium transition-colors duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-700 whitespace-nowrap shrink-0 tabular-nums ${
                  queueTab === 'Pending'
                    ? 'bg-white text-slate-900 shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                Pending ({pendingRequests.length})
              </button>
              <button
                type="button"
                onClick={() => setQueueTab('Rejected')}
                className={`rounded-md px-3 py-1.5 text-xs font-medium transition-colors duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-700 whitespace-nowrap shrink-0 tabular-nums ${
                  queueTab === 'Rejected'
                    ? 'bg-white text-slate-900 shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                Rejected ({rejectedRequests.length})
              </button>
            </div>

            {isAdmin && pendingRequests.length > 0 && (
              <button
                type="button"
                onClick={onOpenAdmin}
                className="inline-flex items-center rounded-lg border border-slate-200 bg-white px-3.5 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50 transition-colors duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-700 whitespace-nowrap shrink-0"
              >
                Review in Super Admin
              </button>
            )}
          </div>
        </div>

        {visibleQueueItems.length === 0 ? (
          <div className="px-6 py-10 text-center">
            <p className="text-sm font-medium text-slate-900">
              {queueTab === 'Pending'
                ? 'No pending requests'
                : 'No rejected requests'}
            </p>
            <p className="mt-1 text-xs text-slate-500">
              {queueTab === 'Pending'
                ? 'New deposit and withdrawal submissions appear here until approved or rejected.'
                : 'Any requests declined by Super Admin will appear here.'}
            </p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full border-collapse text-left text-sm">
              <thead>
                <tr className="border-b border-slate-200 bg-[#F4F7FB] text-xs font-medium text-slate-600">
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
                {visibleQueueItems.map((req) => (
                  <tr
                    key={req.id}
                    className="h-12 transition-colors hover:bg-slate-50/80"
                  >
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
                      {req.status === 'Pending' ? (
                        <span className="inline-flex items-center gap-1.5 text-xs font-medium text-[#D97706]">
                          <Clock className="h-3.5 w-3.5 shrink-0" />
                          Pending
                        </span>
                      ) : (
                        <span className="inline-flex items-center gap-1.5 text-xs font-medium text-[#DC2626]">
                          <XCircle className="h-3.5 w-3.5 shrink-0" />
                          Rejected
                        </span>
                      )}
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
