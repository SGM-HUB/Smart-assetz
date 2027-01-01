import React from 'react';
import { Globe } from 'lucide-react';
import { useMarketplace } from '../context/MarketplaceContext';
import { SupportedCurrency } from '../types/marketplace';
import { CURRENCY_META } from '../utils/marketplace';

const CURRENCY_ORDER: SupportedCurrency[] = ['NGN', 'USD', 'GBP', 'EUR'];

interface CurrencySwitcherProps {
  variant?: 'select' | 'segmented';
  compact?: boolean;
  className?: string;
}

export const CurrencySwitcher: React.FC<CurrencySwitcherProps> = ({
  variant = 'select',
  compact = false,
  className = '',
}) => {
  const { currency, setCurrency } = useMarketplace();

  if (variant === 'segmented') {
    return (
      <div
        role="group"
        aria-label="Select display currency"
        className={`inline-flex items-center rounded-xl border border-slate-200 bg-slate-100/90 p-0.5 dark:border-slate-700 dark:bg-slate-800 ${className}`}
      >
        {CURRENCY_ORDER.map((code) => {
          const meta = CURRENCY_META[code];
          const active = currency === code;
          return (
            <button
              key={code}
              type="button"
              onClick={() => setCurrency(code)}
              aria-pressed={active}
              title={meta.name}
              className={`rounded-lg px-2.5 py-1.5 text-xs font-bold tabular-nums transition ${
                active
                  ? 'bg-[#5B21B6] text-white shadow-xs'
                  : 'text-slate-600 hover:text-slate-900 dark:text-slate-300 dark:hover:text-white'
              }`}
            >
              {meta.symbol} {code}
            </button>
          );
        })}
      </div>
    );
  }

  return (
    <div
      className={`relative inline-flex items-center rounded-xl border border-slate-200 bg-slate-50 text-slate-800 transition hover:border-slate-300 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100 ${className}`}
    >
      <Globe className="pointer-events-none ml-2.5 h-3.5 w-3.5 shrink-0 text-[#5B21B6] dark:text-violet-400" />
      <select
        aria-label="Display currency"
        value={currency}
        onChange={(e) => setCurrency(e.target.value as SupportedCurrency)}
        className={`cursor-pointer appearance-none bg-transparent pr-6 font-bold outline-none tabular-nums ${
          compact ? 'py-1.5 pl-1.5 text-[11px]' : 'py-1.5 pl-1.5 text-xs'
        }`}
      >
        {CURRENCY_ORDER.map((code) => {
          const meta = CURRENCY_META[code];
          return (
            <option
              key={code}
              value={code}
              className="bg-white text-slate-900 dark:bg-slate-900 dark:text-slate-100"
            >
              {code} ({meta.symbol})
            </option>
          );
        })}
      </select>
      <span className="pointer-events-none absolute right-2 text-[9px] text-slate-400">▾</span>
    </div>
  );
};
