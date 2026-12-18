import { FormEvent, useState } from 'react';
import { formatCurrency } from '../types/investPro';

interface CalculatorViewProps {
  rate: number;
  balance: number;
}

export function CalculatorView({ rate, balance }: CalculatorViewProps) {
  const [amountInput, setAmountInput] = useState('');
  const [calculatedAmount, setCalculatedAmount] = useState<number | null>(null);
  const [error, setError] = useState<string | null>(null);

  const handleCalculate = (e: FormEvent) => {
    e.preventDefault();
    const numeric = Number(amountInput);
    if (!Number.isFinite(numeric) || numeric <= 0) {
      setError('Enter an amount greater than 0.');
      setCalculatedAmount(null);
      return;
    }
    setError(null);
    setCalculatedAmount(numeric);
  };

  const dailyAmount =
    calculatedAmount !== null ? (calculatedAmount * rate) / 100 : null;

  return (
    <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
      <section
        aria-label="Daily Percentage Calculator"
        className="rounded-xl border border-slate-200 bg-white p-6 lg:col-span-7"
      >
        <div className="flex items-start justify-between gap-4 border-b border-slate-200 pb-4">
          <div>
            <h2 className="font-display text-lg font-semibold text-slate-900">
              Daily Percentage Calculator
            </h2>
            <p className="mt-1 text-xs text-slate-500">
              Calculate an illustrative daily figure using the current daily
              rate.
            </p>
          </div>
          <div className="text-right shrink-0">
            <span className="block text-xs text-slate-500">
              Current daily rate
            </span>
            <span className="font-mono text-lg font-semibold text-[#126BBA] tabular-nums">
              {rate}%
            </span>
          </div>
        </div>

        <form onSubmit={handleCalculate} className="mt-5 space-y-4">
          <div>
            <div className="flex items-center justify-between gap-2">
              <label
                htmlFor="calc-amount"
                className="block text-xs font-medium text-slate-700"
              >
                Principal Amount (Rs.)
              </label>
              {balance > 0 && (
                <button
                  type="button"
                  onClick={() => {
                    setAmountInput(String(balance));
                    setCalculatedAmount(balance);
                    setError(null);
                  }}
                  className="text-xs font-medium text-[#126BBA] hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-700"
                >
                  Use Available Balance ({formatCurrency(balance)})
                </button>
              )}
            </div>
            <input
              id="calc-amount"
              type="number"
              min={1}
              step="any"
              value={amountInput}
              onChange={(e) => {
                setAmountInput(e.target.value);
                if (error) setError(null);
              }}
              placeholder="Enter amount"
              className="mt-1.5 w-full rounded-lg border border-slate-200 bg-white px-3.5 py-2.5 font-mono text-sm text-slate-900 placeholder:font-sans placeholder:text-slate-400 focus:border-[#126BBA] focus:outline-none focus:ring-2 focus:ring-sky-700/20 tabular-nums"
            />
          </div>

          {error && (
            <p role="alert" className="text-xs font-medium text-[#DC2626]">
              {error}
            </p>
          )}

          <button
            type="submit"
            className="w-full rounded-lg bg-[#126BBA] px-4 py-2.5 text-sm font-semibold text-white hover:bg-[#0F5A9E] transition-colors duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-700"
          >
            Calculate
          </button>
        </form>

        <p className="mt-5 border-t border-slate-200 pt-4 text-xs text-slate-500">
          Illustrative calculation only, not a promised return.
        </p>
      </section>

      <section
        aria-label="Calculation Output"
        className="rounded-xl border border-slate-200 bg-white p-6 lg:col-span-5"
      >
        <h3 className="font-display text-base font-semibold text-slate-900">
          Illustrative Breakdown
        </h3>
        <p className="mt-1 text-xs text-slate-500">
          Simple rate breakdown at {rate}% per day.
        </p>

        {dailyAmount === null || calculatedAmount === null ? (
          <div className="mt-6 rounded-lg border border-dashed border-slate-200 bg-slate-50/70 px-4 py-8 text-center">
            <p className="text-xs text-slate-500">
              Enter an amount and click Calculate to view illustrative daily
              figures.
            </p>
          </div>
        ) : (
          <div className="mt-5 space-y-5">
            <div className="border-b border-slate-200 pb-4">
              <p className="text-xs font-medium text-slate-500">
                Illustrative daily amount
              </p>
              <p className="mt-1 font-mono text-2xl font-semibold text-[#087C52] tabular-nums">
                {formatCurrency(dailyAmount)}
              </p>
            </div>

            <dl className="divide-y divide-slate-200 text-sm">
              <div className="flex items-center justify-between py-2.5">
                <dt className="text-xs text-slate-500">Principal Entered</dt>
                <dd className="font-mono font-medium text-slate-900 tabular-nums">
                  {formatCurrency(calculatedAmount)}
                </dd>
              </div>
              <div className="flex items-center justify-between py-2.5">
                <dt className="text-xs text-slate-500">7-Day Simple Total</dt>
                <dd className="font-mono font-medium text-slate-900 tabular-nums">
                  {formatCurrency(dailyAmount * 7)}
                </dd>
              </div>
              <div className="flex items-center justify-between py-2.5">
                <dt className="text-xs text-slate-500">30-Day Simple Total</dt>
                <dd className="font-mono font-medium text-slate-900 tabular-nums">
                  {formatCurrency(dailyAmount * 30)}
                </dd>
              </div>
            </dl>
          </div>
        )}
      </section>
    </div>
  );
}
