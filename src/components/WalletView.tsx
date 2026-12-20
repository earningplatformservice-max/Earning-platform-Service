import { useMemo, useState } from 'react';
import {
  ArrowDownLeft,
  ArrowRight,
  ArrowUpRight,
  CheckCircle2,
  Clock,
  Layers,
  Search,
  TrendingUp,
  XCircle,
} from 'lucide-react';
import {
  formatCurrency,
  formatTimestamp,
  INVESTMENT_PLANS,
  InvestmentPlan,
  InvestProData,
  PLAN_DURATION_DAYS,
} from '../types/investPro';
import { PlanThumbnail } from './PlanThumbnail';

interface WalletViewProps {
  data: InvestProData;
  isAdmin: boolean;
  onPurchasePlan: (planId: string) => Promise<string | null>;
  onGoToDeposit: (planId?: string) => void;
  onGoToWithdraw: () => void;
  onGoToPlans: () => void;
}

type WalletTab = 'all' | 'deposits' | 'withdrawals' | 'profits';

interface UnifiedHistoryRow {
  id: string;
  kind: 'Deposit' | 'Withdrawal' | 'Profit';
  title: string;
  subtitle: string;
  status: 'Completed' | 'Pending' | 'Rejected';
  amount: number;
  isCredit: boolean;
  timestamp: string;
}

export function WalletView({
  data,
  isAdmin,
  onPurchasePlan,
  onGoToDeposit,
  onGoToWithdraw,
  onGoToPlans,
}: WalletViewProps) {
  const [activeTab, setActiveTab] = useState<WalletTab>('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedPlan, setSelectedPlan] = useState<InvestmentPlan | null>(null);
  const [busyPlanId, setBusyPlanId] = useState<string | null>(null);
  const [planError, setPlanError] = useState<string | null>(null);

  const handleConfirmPurchase = async () => {
    if (!selectedPlan) return;
    setBusyPlanId(selectedPlan.id);
    setPlanError(null);
    const err = await onPurchasePlan(selectedPlan.id);
    setBusyPlanId(null);
    if (err) {
      setPlanError(err);
      return;
    }
    setSelectedPlan(null);
  };

  const totalDeposited = useMemo(
    () =>
      data.requests
        .filter((r) => r.type === 'Deposit' && r.status === 'Approved')
        .reduce((sum, r) => sum + r.amount, 0),
    [data.requests]
  );

  const totalWithdrawn = useMemo(
    () =>
      data.requests
        .filter((r) => r.type === 'Withdrawal' && r.status === 'Approved')
        .reduce((sum, r) => sum + r.amount, 0),
    [data.requests]
  );

  const pendingWithdrawals = useMemo(
    () =>
      data.requests
        .filter((r) => r.type === 'Withdrawal' && r.status === 'Pending')
        .reduce((sum, r) => sum + r.amount, 0),
    [data.requests]
  );

  const unifiedRows = useMemo<UnifiedHistoryRow[]>(() => {
    const reqRows: UnifiedHistoryRow[] = data.requests.map((r) => ({
      id: `req-${r.id}`,
      kind: r.type,
      title: `${r.type} · ${r.method}`,
      subtitle: r.info || r.accountNumber || r.accountName || '—',
      status:
        r.status === 'Approved'
          ? 'Completed'
          : r.status === 'Pending'
          ? 'Pending'
          : 'Rejected',
      amount: r.amount,
      isCredit: r.type === 'Deposit',
      timestamp: r.processedAt ?? r.createdAt,
    }));

    const profitRows: UnifiedHistoryRow[] = data.profits.map((p) => ({
      id: `prf-${p.id}`,
      kind: 'Profit',
      title: `Daily Profit · ${p.planName || 'Plan'}`,
      subtitle: `${p.rate}% on ${formatCurrency(p.principal)}`,
      status: 'Completed',
      amount: p.amount,
      isCredit: true,
      timestamp: p.creditedAt,
    }));

    return [...reqRows, ...profitRows].sort((a, b) =>
      a.timestamp < b.timestamp ? 1 : -1
    );
  }, [data.requests, data.profits]);

  const filteredRows = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return unifiedRows.filter((row) => {
      if (activeTab === 'deposits' && row.kind !== 'Deposit') return false;
      if (activeTab === 'withdrawals' && row.kind !== 'Withdrawal') return false;
      if (activeTab === 'profits' && row.kind !== 'Profit') return false;
      if (!q) return true;
      return (
        row.title.toLowerCase().includes(q) ||
        row.subtitle.toLowerCase().includes(q) ||
        row.status.toLowerCase().includes(q) ||
        String(row.amount).includes(q)
      );
    });
  }, [unifiedRows, activeTab, searchQuery]);

  const renderStatus = (status: UnifiedHistoryRow['status']) => {
    if (status === 'Completed') {
      return (
        <span className="inline-flex items-center gap-1 text-xs font-medium text-[#16A34A]">
          <CheckCircle2 className="h-3.5 w-3.5 shrink-0" />
          Completed
        </span>
      );
    }
    if (status === 'Pending') {
      return (
        <span className="inline-flex items-center gap-1 text-xs font-medium text-[#D97706]">
          <Clock className="h-3.5 w-3.5 shrink-0" />
          Pending
        </span>
      );
    }
    return (
      <span className="inline-flex items-center gap-1 text-xs font-medium text-[#DC2626]">
        <XCircle className="h-3.5 w-3.5 shrink-0" />
        Rejected
      </span>
    );
  };

  return (
    <div className="space-y-6">
      {/* Wallet Balance Hero */}
      <section
        aria-label="Wallet Overview"
        className="overflow-hidden rounded-xl border border-slate-200/90 bg-white shadow-xs"
      >
        <div className="bg-gradient-to-r from-[#0B2240] via-[#103A68] to-[#0B5A53] px-6 py-5 text-white">
          <p className="text-xs font-medium text-sky-200/90">
            {isAdmin ? 'Platform Wallet Overview' : 'My Wallet · Profit & History'}
          </p>
          <p className="mt-1 font-mono text-3xl font-semibold tracking-tight text-white tabular-nums">
            {formatCurrency(data.balance)}
          </p>
          <p className="mt-1 text-xs text-sky-100/80">
            Withdrawable Profit Balance · Payout hours 10:00 AM – 6:00 PM
          </p>
        </div>

        <div className="grid grid-cols-2 divide-x divide-y divide-slate-200/80 lg:grid-cols-4 lg:divide-y-0">
          <div className="bg-emerald-50/40 px-5 py-4">
            <p className="text-xs font-medium text-emerald-900/75">Total Profit Earned</p>
            <p className="mt-1 font-mono text-lg font-semibold text-[#087C52] tabular-nums">
              +{formatCurrency(data.totalProfitEarned)}
            </p>
            <p className="mt-0.5 text-[11px] text-slate-500">
              {data.profits.length} auto credits
            </p>
          </div>

          <div className="bg-sky-50/40 px-5 py-4">
            <p className="text-xs font-medium text-sky-950/75">Total Deposited</p>
            <p className="mt-1 font-mono text-lg font-semibold text-[#126BBA] tabular-nums">
              {formatCurrency(totalDeposited)}
            </p>
            <p className="mt-0.5 text-[11px] text-slate-500">Approved deposits</p>
          </div>

          <div className="bg-slate-50/60 px-5 py-4">
            <p className="text-xs font-medium text-slate-600">Total Withdrawn</p>
            <p className="mt-1 font-mono text-lg font-semibold text-[#0F294A] tabular-nums">
              {formatCurrency(totalWithdrawn)}
            </p>
            <p className="mt-0.5 font-mono text-[11px] text-slate-500 tabular-nums">
              {pendingWithdrawals > 0
                ? `${formatCurrency(pendingWithdrawals)} pending`
                : 'Completed payouts'}
            </p>
          </div>

          <div className="bg-slate-50/40 px-5 py-4">
            <p className="flex items-center gap-1 text-xs font-medium text-slate-600">
              <Layers className="h-3.5 w-3.5 text-[#0F294A]" />
              Active Plans ({PLAN_DURATION_DAYS}d)
            </p>
            <p className="mt-1 font-mono text-lg font-semibold text-[#0F294A] tabular-nums">
              {formatCurrency(data.activePrincipal)}
            </p>
            <button
              type="button"
              onClick={onGoToPlans}
              className="mt-0.5 text-[11px] font-medium text-[#126BBA] hover:underline"
            >
              View active plans
            </button>
          </div>
        </div>
      </section>

      {/* Prominent Deposit & Withdraw Bar (matches Invest tab) */}
      <section
        aria-label="Deposit and Withdraw actions"
        className="grid grid-cols-2 gap-3 sm:gap-4"
      >
        <button
          type="button"
          onClick={() => onGoToDeposit()}
          className="flex items-center justify-center gap-2.5 rounded-xl bg-gradient-to-r from-[#126BBA] to-[#087C52] px-4 py-3.5 text-sm font-semibold text-white shadow-sm hover:from-[#0F5A9E] hover:to-[#066341] transition-colors duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-700"
        >
          <ArrowDownLeft className="h-5 w-5 shrink-0" />
          <span>Deposit</span>
        </button>
        <button
          type="button"
          onClick={onGoToWithdraw}
          className="flex items-center justify-center gap-2.5 rounded-xl border border-slate-200 bg-white px-4 py-3.5 text-sm font-semibold text-[#0F294A] shadow-xs hover:border-sky-300 hover:bg-sky-50/70 transition-colors duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-700"
        >
          <ArrowUpRight className="h-5 w-5 shrink-0 text-[#087C52]" />
          <span>Withdraw</span>
        </button>
      </section>

      {planError && (
        <div
          role="alert"
          className="flex flex-col justify-between gap-3 rounded-xl border border-red-200 bg-red-50 px-5 py-3.5 text-xs font-medium text-[#DC2626] sm:flex-row sm:items-center"
        >
          <span>{planError}</span>
          {!isAdmin && (
            <button
              type="button"
              onClick={() => onGoToDeposit(selectedPlan?.id)}
              className="self-start rounded-lg bg-[#0F294A] px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-[#183C6B] whitespace-nowrap sm:self-auto"
            >
              Deposit Now
            </button>
          )}
        </div>
      )}

      {/* Line-Wise Investment Plans (directly below Deposit & Withdraw) */}
      <section
        aria-label="Investment Plans"
        className="overflow-hidden rounded-xl border border-slate-200/90 bg-white shadow-xs"
      >
        <div className="border-b border-slate-200 px-6 py-5">
          <h2 className="font-display text-base font-semibold text-slate-900">
            Investment Plans (Line Wise)
          </h2>
          <p className="mt-1 text-xs text-slate-500">
            Select any plan from Rs. 100 to Rs. 5,000. Every plan runs for{' '}
            <strong className="font-medium text-slate-700">
              {PLAN_DURATION_DAYS} days
            </strong>{' '}
            and earns automatic profit every 24 hours (minimum 8% daily).
          </p>
        </div>

        <div className="divide-y divide-slate-200">
          {INVESTMENT_PLANS.map((plan) => {
            const canAfford = data.balance >= plan.amount;
            const isSelected = selectedPlan?.id === plan.id;
            return (
              <div
                key={plan.id}
                className={`group px-6 py-4 transition-colors duration-150 ${
                  isSelected ? 'bg-sky-50/70' : 'hover:bg-slate-50/80'
                }`}
              >
                <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
                  <div className="flex flex-col gap-3.5 sm:flex-row sm:items-center min-w-0">
                    <PlanThumbnail
                      planId={plan.id}
                      planName={plan.name}
                      className="aspect-[4/3] w-full sm:h-20 sm:w-28"
                    />
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-x-2.5 gap-y-0.5">
                        <span className="font-mono text-xs font-medium text-slate-400 tabular-nums">
                          {String(plan.order).padStart(2, '0')}
                        </span>
                        <h3 className="font-display text-sm font-semibold text-slate-900">
                          {plan.name}
                        </h3>
                        <span className="text-xs text-slate-400" aria-hidden="true">
                          ·
                        </span>
                        <span className="font-mono text-xs font-medium text-[#087C52] tabular-nums">
                          {plan.dailyRate}% daily
                        </span>
                        <span className="text-xs text-slate-400" aria-hidden="true">
                          ·
                        </span>
                        <span className="text-xs text-slate-500">
                          {plan.durationDays} days
                        </span>
                      </div>
                      <p className="mt-1 text-xs text-slate-500">
                        {plan.tagline}
                      </p>
                    </div>
                  </div>

                  <div className="grid grid-cols-3 gap-4 sm:gap-6 lg:flex lg:items-center lg:gap-7">
                    <div>
                      <span className="block text-[11px] text-slate-500">
                        Plan Price
                      </span>
                      <span className="font-mono text-sm font-semibold text-[#0F294A] tabular-nums whitespace-nowrap">
                        {formatCurrency(plan.amount)}
                      </span>
                    </div>

                    <div>
                      <span className="block text-[11px] text-slate-500">
                        Daily Profit
                      </span>
                      <span className="font-mono text-sm font-semibold text-[#087C52] tabular-nums whitespace-nowrap">
                        +{formatCurrency(plan.dailyProfit)}
                      </span>
                    </div>

                    <div>
                      <span className="block text-[11px] text-slate-500">
                        90-Day Total
                      </span>
                      <span className="font-mono text-sm font-semibold text-[#126BBA] tabular-nums whitespace-nowrap">
                        {formatCurrency(plan.totalReturn)}
                      </span>
                    </div>

                    {!isAdmin && (
                      <div className="col-span-3 lg:col-span-1">
                        <button
                          type="button"
                          disabled={busyPlanId !== null}
                          onClick={() => {
                            setPlanError(null);
                            if (!canAfford) {
                              setSelectedPlan(null);
                              onGoToDeposit(plan.id);
                              return;
                            }
                            setSelectedPlan(isSelected ? null : plan);
                          }}
                          className={`inline-flex w-full items-center justify-center gap-1.5 rounded-lg px-4 py-2 text-xs font-semibold transition-colors duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-700 whitespace-nowrap lg:w-auto ${
                            canAfford
                              ? 'bg-gradient-to-r from-[#126BBA] to-[#087C52] text-white hover:from-[#0F5A9E] hover:to-[#066341]'
                              : 'border border-slate-200 bg-slate-100 text-slate-700 hover:bg-slate-200'
                          }`}
                        >
                          <Layers className="h-3.5 w-3.5 shrink-0" />
                          {canAfford ? 'Purchase Plan' : 'Deposit for Plan'}
                        </button>
                      </div>
                    )}
                  </div>
                </div>

                {isSelected && !isAdmin && (
                  <div className="mt-4 flex flex-col justify-between gap-3 rounded-lg border border-sky-200 bg-white px-4 py-3 sm:flex-row sm:items-center">
                    <p className="text-xs leading-relaxed text-slate-700">
                      Purchase{' '}
                      <strong className="font-semibold text-slate-900">
                        {plan.name}
                      </strong>{' '}
                      for{' '}
                      <strong className="font-mono font-semibold text-[#0F294A] tabular-nums">
                        {formatCurrency(plan.amount)}
                      </strong>
                      ? This plan runs for{' '}
                      <strong className="font-semibold text-[#0F294A]">
                        {plan.durationDays} days
                      </strong>
                      , and{' '}
                      <strong className="font-mono font-semibold text-[#087C52] tabular-nums">
                        +{formatCurrency(plan.dailyProfit)}/day
                      </strong>{' '}
                      ({plan.dailyRate}%) profit is credited automatically.
                    </p>
                    <div className="flex items-center gap-2 shrink-0">
                      <button
                        type="button"
                        disabled={busyPlanId === plan.id}
                        onClick={() => setSelectedPlan(null)}
                        className="rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50 whitespace-nowrap"
                      >
                        Cancel
                      </button>
                      <button
                        type="button"
                        disabled={busyPlanId === plan.id}
                        onClick={() => void handleConfirmPurchase()}
                        className="inline-flex items-center gap-1.5 rounded-lg bg-[#087C52] px-4 py-1.5 text-xs font-semibold text-white hover:bg-[#066341] disabled:opacity-60 whitespace-nowrap"
                      >
                        {busyPlanId === plan.id ? 'Activating...' : 'Confirm Purchase'}
                        <ArrowRight className="h-3.5 w-3.5 shrink-0" />
                      </button>
                    </div>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </section>

      {/* Complete Wallet History */}
      <section
        aria-label="Wallet History"
        className="overflow-hidden rounded-xl border border-slate-200/90 bg-white shadow-xs"
      >
        <div className="flex flex-col gap-4 border-b border-slate-200 px-6 py-5 lg:flex-row lg:items-center lg:justify-between">
          <div>
            <h2 className="font-display text-base font-semibold text-slate-900">
              Complete Wallet History
            </h2>
            <p className="mt-0.5 text-xs text-slate-500">
              Track every deposit, withdrawal, and automatic daily profit credit.
            </p>
          </div>

          <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
            <div className="relative">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
              <input
                type="search"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search history"
                aria-label="Search wallet history"
                className="w-full rounded-lg border border-slate-200 bg-white py-2 pl-9 pr-3 text-xs text-slate-900 placeholder:text-slate-400 focus:border-[#126BBA] focus:outline-none focus:ring-2 focus:ring-sky-700/20 sm:w-52"
              />
            </div>

            <div
              role="group"
              aria-label="Filter wallet history"
              className="inline-flex flex-wrap items-center gap-1 rounded-lg bg-slate-100 p-1 self-start sm:self-auto"
            >
              {(
                [
                  ['all', 'All'],
                  ['deposits', 'Deposits'],
                  ['withdrawals', 'Withdrawals'],
                  ['profits', 'Profits'],
                ] as const
              ).map(([tabId, label]) => {
                const active = activeTab === tabId;
                return (
                  <button
                    key={tabId}
                    type="button"
                    onClick={() => setActiveTab(tabId)}
                    className={`rounded-md px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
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

        {filteredRows.length === 0 ? (
          <div className="px-6 py-12 text-center">
            <p className="text-sm font-medium text-slate-900">
              No wallet activity found
            </p>
            <p className="mt-1 text-xs text-slate-500">
              Deposits, withdrawals, and daily automatic profit credits will appear
              here.
            </p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full border-collapse text-left text-sm">
              <thead>
                <tr className="border-b border-slate-200 bg-[#F4F7FB] text-xs font-medium text-slate-600">
                  <th className="py-2.5 pl-6 pr-4 font-medium">Activity</th>
                  <th className="px-4 py-2.5 font-medium">Details</th>
                  <th className="px-4 py-2.5 font-medium">Date</th>
                  <th className="px-4 py-2.5 font-medium">Status</th>
                  <th className="py-2.5 pl-4 pr-6 text-right font-medium">
                    Amount
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200">
                {filteredRows.map((row) => (
                  <tr key={row.id} className="h-12 hover:bg-slate-50/80">
                    <td className="py-2.5 pl-6 pr-4 whitespace-nowrap">
                      <span className="inline-flex items-center gap-2 text-xs font-semibold text-slate-900">
                        {row.kind === 'Deposit' && (
                          <ArrowDownLeft className="h-4 w-4 text-[#126BBA]" />
                        )}
                        {row.kind === 'Withdrawal' && (
                          <ArrowUpRight className="h-4 w-4 text-slate-600" />
                        )}
                        {row.kind === 'Profit' && (
                          <TrendingUp className="h-4 w-4 text-[#087C52]" />
                        )}
                        {row.title}
                      </span>
                    </td>
                    <td className="px-4 py-2.5 font-mono text-xs text-slate-600 max-w-xs truncate">
                      {row.subtitle}
                    </td>
                    <td className="px-4 py-2.5 font-mono text-xs text-slate-500 whitespace-nowrap tabular-nums">
                      {formatTimestamp(row.timestamp)}
                    </td>
                    <td className="px-4 py-2.5 whitespace-nowrap">
                      {renderStatus(row.status)}
                    </td>
                    <td
                      className={`py-2.5 pl-4 pr-6 text-right font-mono text-sm font-semibold whitespace-nowrap tabular-nums ${
                        row.isCredit ? 'text-[#087C52]' : 'text-slate-900'
                      }`}
                    >
                      {row.isCredit ? '+' : '-'}
                      {formatCurrency(row.amount)}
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
