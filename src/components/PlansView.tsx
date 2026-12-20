import { useMemo, useState } from 'react';
import {
  ArrowDownLeft,
  ArrowRight,
  ArrowUpRight,
  CalendarClock,
  CheckCircle2,
  Layers,
  Wallet,
} from 'lucide-react';
import {
  formatCurrency,
  formatTimestamp,
  INVESTMENT_PLANS,
  InvestmentPlan,
  PLAN_DURATION_DAYS,
  PurchasedPlan,
} from '../types/investPro';
import { PlanThumbnail } from './PlanThumbnail';

interface PlansViewProps {
  balance: number;
  purchasedPlans: PurchasedPlan[];
  isAdmin: boolean;
  onPurchasePlan: (planId: string) => Promise<string | null>;
  onGoToDeposit: (planId?: string) => void;
  onGoToWithdraw?: () => void;
}

export function PlansView({
  balance,
  purchasedPlans,
  isAdmin,
  onPurchasePlan,
  onGoToDeposit,
  onGoToWithdraw,
}: PlansViewProps) {
  const [selectedPlan, setSelectedPlan] = useState<InvestmentPlan | null>(null);
  const [busyPlanId, setBusyPlanId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [planTab, setPlanTab] = useState<'Active' | 'Completed'>('Active');

  const activePlans = useMemo(
    () => purchasedPlans.filter((p) => p.status === 'Active'),
    [purchasedPlans]
  );

  const completedPlans = useMemo(
    () => purchasedPlans.filter((p) => p.status === 'Completed'),
    [purchasedPlans]
  );

  const totalActiveInvested = useMemo(
    () => activePlans.reduce((sum, p) => sum + p.amount, 0),
    [activePlans]
  );

  const totalDailyProfit = useMemo(
    () => activePlans.reduce((sum, p) => sum + p.dailyProfit, 0),
    [activePlans]
  );

  const visiblePurchasedPlans =
    planTab === 'Active' ? activePlans : completedPlans;

  const handleConfirmPurchase = async () => {
    if (!selectedPlan) return;
    setBusyPlanId(selectedPlan.id);
    setError(null);
    const err = await onPurchasePlan(selectedPlan.id);
    setBusyPlanId(null);
    if (err) {
      setError(err);
      return;
    }
    setSelectedPlan(null);
  };

  return (
    <div className="space-y-8">
      {/* Header Summary Banner */}
      <section
        aria-label="Plans Overview"
        className="overflow-hidden rounded-xl border border-slate-200/90 bg-white shadow-xs"
      >
        <div className="flex flex-col justify-between gap-4 bg-gradient-to-r from-[#0B2240] via-[#103A68] to-[#0B5A53] px-6 py-5 text-white sm:flex-row sm:items-center">
          <div>
            <p className="text-xs font-medium text-sky-200/90">
              Rs. 100 – Rs. 5,000 · {PLAN_DURATION_DAYS}-Day Limit · Minimum 8% Daily Profit
            </p>
            <h2 className="mt-1 font-display text-lg font-semibold text-white">
              Investment Plans
            </h2>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <div className="text-left sm:text-right">
              <span className="block text-[11px] text-sky-200/80">
                {isAdmin ? 'Total User Balances' : 'Available Balance'}
              </span>
              <span className="font-mono text-lg font-semibold text-white tabular-nums">
                {formatCurrency(balance)}
              </span>
            </div>
            {!isAdmin && (
              <button
                type="button"
                onClick={() => onGoToDeposit()}
                className="inline-flex items-center gap-1.5 rounded-lg bg-white px-4 py-2 text-xs font-semibold text-[#0B2240] hover:bg-sky-50 transition-colors duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-300 whitespace-nowrap shrink-0"
              >
                <Wallet className="h-3.5 w-3.5 shrink-0" />
                Deposit Balance
              </button>
            )}
          </div>
        </div>

        <div className="grid grid-cols-1 divide-y divide-slate-200/80 sm:grid-cols-2 sm:divide-y-0 sm:divide-x">
          <div className="bg-sky-50/40 px-6 py-4">
            <p className="text-xs font-medium text-sky-950/75">Active Plans</p>
            <p className="mt-1 font-mono text-xl font-semibold text-[#0F294A] tabular-nums">
              {activePlans.length}
            </p>
            <p className="mt-0.5 font-mono text-xs text-slate-600 tabular-nums">
              {formatCurrency(totalActiveInvested)} invested
            </p>
          </div>

          <div className="bg-emerald-50/45 px-6 py-4">
            <p className="text-xs font-medium text-emerald-900/75">
              Automatic Daily Profit
            </p>
            <p className="mt-1 font-mono text-xl font-semibold text-[#087C52] tabular-nums">
              +{formatCurrency(totalDailyProfit)} / day
            </p>
            <p className="mt-0.5 text-xs text-slate-600">
              Credited automatically every 24 hours
            </p>
          </div>
        </div>
      </section>

      {error && (
        <div
          role="alert"
          className="flex flex-col justify-between gap-3 rounded-xl border border-red-200 bg-red-50 px-5 py-3.5 text-xs font-medium text-[#DC2626] sm:flex-row sm:items-center"
        >
          <span>{error}</span>
          {!isAdmin && (
            <button
              type="button"
              onClick={() => onGoToDeposit(selectedPlan?.id)}
              className="self-start rounded-lg bg-[#0F294A] px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-[#183C6B] whitespace-nowrap sm:self-auto"
            >
              Add Balance Now
            </button>
          )}
        </div>
      )}

      {/* Prominent Deposit & Withdraw Bar Directly Above Plans */}
      {!isAdmin && (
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
            onClick={() => (onGoToWithdraw ? onGoToWithdraw() : onGoToDeposit())}
            className="flex items-center justify-center gap-2.5 rounded-xl border border-slate-200 bg-white px-4 py-3.5 text-sm font-semibold text-[#0F294A] shadow-xs hover:border-sky-300 hover:bg-sky-50/70 transition-colors duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-700"
          >
            <ArrowUpRight className="h-5 w-5 shrink-0 text-[#087C52]" />
            <span>Withdraw</span>
          </button>
        </section>
      )}

      {/* Line-Wise Plan Catalog (Rs. 100 to Rs. 5,000) */}
      <section
        aria-label="Available 90-Day Plans"
        className="overflow-hidden rounded-xl border border-slate-200/90 bg-white shadow-xs"
      >
        <div className="border-b border-slate-200 px-6 py-5">
          <h3 className="font-display text-base font-semibold text-slate-900">
            Choose Your Plan (Line Wise)
          </h3>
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
            const canAfford = balance >= plan.amount;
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
                        <h4 className="font-display text-sm font-semibold text-slate-900">
                          {plan.name}
                        </h4>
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
                          {plan.durationDays} days limit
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
                            setError(null);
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

                {/* Inline Confirmation Drawer (no window.confirm) */}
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

      {/* Purchased Plans History & Progress */}
      <section
        aria-label="My Purchased Plans"
        className="overflow-hidden rounded-xl border border-slate-200/90 bg-white shadow-xs"
      >
        <div className="flex flex-col gap-4 border-b border-slate-200 px-6 py-5 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h3 className="font-display text-base font-semibold text-slate-900">
              {isAdmin ? 'All Purchased Plans' : 'My Purchased Plans'}
            </h3>
            <p className="mt-1 text-xs text-slate-500">
              Each plan automatically adds its daily profit every 24 hours up to
              the {PLAN_DURATION_DAYS}-day limit.
            </p>
          </div>

          <div
            role="group"
            aria-label="Filter purchased plans"
            className="inline-flex items-center gap-1 rounded-lg bg-slate-100 p-1 self-start sm:self-auto"
          >
            <button
              type="button"
              onClick={() => setPlanTab('Active')}
              className={`rounded-md px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap tabular-nums ${
                planTab === 'Active'
                  ? 'bg-white text-slate-900 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              Active ({activePlans.length})
            </button>
            <button
              type="button"
              onClick={() => setPlanTab('Completed')}
              className={`rounded-md px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap tabular-nums ${
                planTab === 'Completed'
                  ? 'bg-white text-slate-900 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              Completed ({completedPlans.length})
            </button>
          </div>
        </div>

        {visiblePurchasedPlans.length === 0 ? (
          <div className="px-6 py-10 text-center">
            <p className="text-sm font-medium text-slate-900">
              {planTab === 'Active'
                ? 'No active plans yet'
                : 'No completed 90-day plans yet'}
            </p>
            <p className="mt-1 text-xs text-slate-500">
              {planTab === 'Active'
                ? 'Purchase any plan above (Rs. 100 – Rs. 5,000) to begin automatic daily profits.'
                : 'Plans move here once all 90 daily profit credits are complete.'}
            </p>
          </div>
        ) : (
          <div className="divide-y divide-slate-200">
            {visiblePurchasedPlans.map((p) => {
              const progressPct = Math.min(
                100,
                Math.round((p.daysCredited / Math.max(1, p.durationDays)) * 100)
              );
              const daysLeft = Math.max(0, p.durationDays - p.daysCredited);
              return (
                <div key={p.id} className="group px-6 py-4">
                  <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                    <div className="flex items-start gap-3.5 min-w-0">
                      <PlanThumbnail
                        planId={p.planId}
                        planName={p.planName}
                        className="h-12 w-16 rounded-md"
                      />
                      <div className="min-w-0">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="font-display text-sm font-semibold text-slate-900">
                            {p.planName}
                          </span>
                          {isAdmin && (
                            <>
                              <span className="text-slate-300" aria-hidden="true">·</span>
                              <span className="text-xs text-slate-600">{p.userName}</span>
                            </>
                          )}
                        <span className="text-slate-300" aria-hidden="true">·</span>
                        <span className="font-mono text-xs text-[#087C52] tabular-nums">
                          {p.dailyRate}% daily (+{formatCurrency(p.dailyProfit)})
                        </span>
                        <span className="text-slate-300" aria-hidden="true">·</span>
                        <span
                          className={`inline-flex items-center gap-1 text-xs font-medium ${
                            p.status === 'Active'
                              ? 'text-[#0F294A]'
                              : 'text-slate-600'
                          }`}
                        >
                          {p.status === 'Active' ? (
                            <Layers className="h-3.5 w-3.5 shrink-0" />
                          ) : (
                            <CheckCircle2 className="h-3.5 w-3.5 shrink-0" />
                          )}
                          {p.status === 'Active' ? 'Active' : 'Completed'}
                        </span>
                      </div>
                      <p className="mt-1 flex flex-wrap items-center gap-x-2 text-xs text-slate-500">
                        <span>Purchased {formatTimestamp(p.purchasedAt)}</span>
                        {p.nextProfitAt && (
                          <>
                            <span aria-hidden="true">·</span>
                            <span className="inline-flex items-center gap-1 font-mono text-[#126BBA] tabular-nums">
                              <CalendarClock className="h-3.5 w-3.5 shrink-0" />
                              Next profit: {formatTimestamp(p.nextProfitAt)}
                            </span>
                          </>
                        )}
                      </p>
                      </div>
                    </div>

                    <div className="flex items-center gap-5 shrink-0">
                      <div className="text-left sm:text-right">
                        <span className="block text-[11px] text-slate-500">
                          Plan Cost
                        </span>
                        <span className="font-mono text-xs font-semibold text-slate-900 tabular-nums">
                          {formatCurrency(p.amount)}
                        </span>
                      </div>
                      <div className="text-left sm:text-right">
                        <span className="block text-[11px] text-slate-500">
                          Earned So Far
                        </span>
                        <span className="font-mono text-sm font-semibold text-[#087C52] tabular-nums">
                          +{formatCurrency(p.totalEarned)}
                        </span>
                      </div>
                    </div>
                  </div>

                  <div className="mt-3">
                    <div className="flex items-center justify-between text-[11px] text-slate-500">
                      <span className="font-mono tabular-nums">
                        Day {p.daysCredited} of {p.durationDays}
                      </span>
                      <span className="font-mono tabular-nums">
                        {daysLeft > 0 ? `${daysLeft} days left` : 'Completed'}
                      </span>
                    </div>
                    <div className="mt-1.5 h-2 w-full overflow-hidden rounded-full bg-slate-100">
                      <div
                        className="h-full rounded-full bg-gradient-to-r from-[#126BBA] to-[#087C52] transition-all duration-300"
                        style={{ width: `${progressPct}%` }}
                      />
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </section>
    </div>
  );
}
