import React, { useEffect, useMemo, useState } from 'react';
import {
  ArrowRightLeft,
  Building2,
  Calculator,
  Check,
  Landmark,
  RefreshCw,
  X,
} from 'lucide-react';
import { useMarketplace } from '../context/MarketplaceContext';
import { PropertyTransactionMode, SupportedCurrency } from '../types/marketplace';
import {
  CURRENCY_META,
  calculateMortgagePlan,
  calculatePropertyPackage,
  convertFromNaira,
  convertToNaira,
  formatCurrencyAmount,
  formatNaira,
} from '../utils/marketplace';

type CalculatorTab = 'converter' | 'closing' | 'mortgage';

const CURRENCY_ORDER: SupportedCurrency[] = ['NGN', 'USD', 'GBP', 'EUR'];

export const CurrencyCalculatorModal: React.FC = () => {
  const {
    isCalculatorOpen,
    closeCalculator,
    calculatorSeedNaira,
    currency,
    setCurrency,
    fxRates,
    refreshFxRates,
  } = useMarketplace();

  const [activeTab, setActiveTab] = useState<CalculatorTab>('converter');

  // Tab 1: FX Converter
  const [fxAmountInput, setFxAmountInput] = useState<string>('15000000');
  const [fxFromCurrency, setFxFromCurrency] = useState<SupportedCurrency>('NGN');

  // Tab 2: Closing & Rental Costs
  const [costBaseNaira, setCostBaseNaira] = useState<number>(45_000_000);
  const [txMode, setTxMode] = useState<PropertyTransactionMode>('buy');
  const [agencyPct, setAgencyPct] = useState<number>(5);
  const [legalPct, setLegalPct] = useState<number>(5);
  const [cautionPct, setCautionPct] = useState<number>(10);
  const [surveyPerfectionPct, setSurveyPerfectionPct] = useState<number>(2);

  // Tab 3: Mortgage / Installment Planner
  const [mortgagePriceNaira, setMortgagePriceNaira] = useState<number>(65_000_000);
  const [downPaymentPct, setDownPaymentPct] = useState<number>(25);
  const [tenureMonths, setTenureMonths] = useState<number>(60);
  const [annualAprPct, setAnnualAprPct] = useState<number>(14);

  useEffect(() => {
    if (!isCalculatorOpen) return;
    if (calculatorSeedNaira && calculatorSeedNaira > 0) {
      setFxFromCurrency('NGN');
      setFxAmountInput(String(Math.round(calculatorSeedNaira)));
      setCostBaseNaira(Math.round(calculatorSeedNaira));
      setMortgagePriceNaira(Math.round(calculatorSeedNaira));
    }
  }, [isCalculatorOpen, calculatorSeedNaira]);

  const parsedFxAmount = Math.max(0, Number(fxAmountInput) || 0);
  const fxAmountInNaira = useMemo(
    () => convertToNaira(parsedFxAmount, fxFromCurrency, fxRates.rates),
    [parsedFxAmount, fxFromCurrency, fxRates.rates]
  );

  const fxConversionRows = useMemo(
    () =>
      CURRENCY_ORDER.map((code) => ({
        code,
        meta: CURRENCY_META[code],
        value: convertFromNaira(fxAmountInNaira, code, fxRates.rates),
      })),
    [fxAmountInNaira, fxRates.rates]
  );

  const closingBreakdown = useMemo(() => {
    const base = calculatePropertyPackage(
      costBaseNaira,
      txMode,
      cautionPct,
      agencyPct,
      legalPct
    );
    const perfectionFee =
      txMode === 'buy'
        ? Math.round((base.baseAmount * Math.max(0, surveyPerfectionPct)) / 100)
        : 0;
    return {
      ...base,
      perfectionFee,
      totalOutlay: base.totalPackage + perfectionFee,
    };
  }, [agencyPct, cautionPct, costBaseNaira, legalPct, surveyPerfectionPct, txMode]);

  const mortgageBreakdown = useMemo(
    () =>
      calculateMortgagePlan(
        mortgagePriceNaira,
        downPaymentPct,
        tenureMonths,
        annualAprPct
      ),
    [annualAprPct, downPaymentPct, mortgagePriceNaira, tenureMonths]
  );

  const formatActive = (nairaAmount: number) =>
    formatCurrencyAmount(
      convertFromNaira(nairaAmount, currency, fxRates.rates),
      currency,
      false
    );

  const inverseRateLabel = (code: Exclude<SupportedCurrency, 'NGN'>) => {
    const rate = fxRates.rates[code];
    if (!Number.isFinite(rate) || rate <= 0) return '—';
    return formatNaira(Math.round(1 / rate));
  };

  if (!isCalculatorOpen) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-3 sm:p-4 backdrop-blur-xs"
      role="dialog"
      aria-modal="true"
      aria-labelledby="currency-calculator-title"
    >
      <div className="relative flex max-h-[92vh] w-full max-w-2xl flex-col overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-2xl dark:border-slate-800 dark:bg-slate-900">
        {/* Header */}
        <div className="flex items-start justify-between gap-3 border-b border-slate-200 px-5 py-4 dark:border-slate-800">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-violet-50 text-[#5B21B6] dark:bg-violet-950/60 dark:text-violet-300">
              <Calculator className="h-5 w-5" />
            </div>
            <div>
              <h2
                id="currency-calculator-title"
                className="font-display text-base sm:text-lg font-extrabold text-slate-900 dark:text-white"
              >
                Currency &amp; Real Estate Calculator
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Live FX rates, Nigerian closing fees &amp; installment planning
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={closeCalculator}
            aria-label="Close currency calculator"
            className="rounded-xl p-1.5 text-slate-400 transition hover:bg-slate-100 hover:text-slate-700 dark:hover:bg-slate-800 dark:hover:text-white"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Live Rate Strip */}
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 bg-slate-50 px-5 py-2.5 text-xs dark:border-slate-800 dark:bg-slate-950/60">
          <div className="flex flex-wrap items-center gap-x-3 gap-y-1 font-medium text-slate-700 tabular-nums dark:text-slate-300">
            <span>
              <strong className="text-slate-900 dark:text-white">$1</strong> = {inverseRateLabel('USD')}
            </span>
            <span className="text-slate-300 dark:text-slate-700">·</span>
            <span>
              <strong className="text-slate-900 dark:text-white">£1</strong> = {inverseRateLabel('GBP')}
            </span>
            <span className="text-slate-300 dark:text-slate-700">·</span>
            <span>
              <strong className="text-slate-900 dark:text-white">€1</strong> = {inverseRateLabel('EUR')}
            </span>
          </div>

          <div className="flex items-center gap-2">
            <span className="rounded-md bg-emerald-50 px-2 py-0.5 text-[11px] font-semibold text-emerald-700 dark:bg-emerald-950/50 dark:text-emerald-300">
              {fxRates.providerLabel}
            </span>
            <button
              type="button"
              onClick={() => void refreshFxRates(true)}
              disabled={fxRates.loading}
              className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 py-1 text-[11px] font-semibold text-slate-700 transition hover:bg-slate-100 disabled:opacity-60 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700"
            >
              <RefreshCw className={`h-3 w-3 ${fxRates.loading ? 'animate-spin' : ''}`} />
              Refresh
            </button>
          </div>
        </div>

        {/* Mode Tabs */}
        <div className="grid grid-cols-3 gap-1.5 border-b border-slate-200 bg-white px-5 py-3 dark:border-slate-800 dark:bg-slate-900">
          <button
            type="button"
            onClick={() => setActiveTab('converter')}
            className={`inline-flex items-center justify-center gap-1.5 rounded-xl px-3 py-2 text-xs font-bold transition ${
              activeTab === 'converter'
                ? 'bg-[#5B21B6] text-white shadow-xs'
                : 'bg-slate-100 text-slate-600 hover:bg-slate-200 dark:bg-slate-800 dark:text-slate-300 dark:hover:bg-slate-700'
            }`}
          >
            <ArrowRightLeft className="h-3.5 w-3.5 shrink-0" />
            <span>FX Converter</span>
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('closing')}
            className={`inline-flex items-center justify-center gap-1.5 rounded-xl px-3 py-2 text-xs font-bold transition ${
              activeTab === 'closing'
                ? 'bg-[#5B21B6] text-white shadow-xs'
                : 'bg-slate-100 text-slate-600 hover:bg-slate-200 dark:bg-slate-800 dark:text-slate-300 dark:hover:bg-slate-700'
            }`}
          >
            <Building2 className="h-3.5 w-3.5 shrink-0" />
            <span>Closing Fees</span>
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('mortgage')}
            className={`inline-flex items-center justify-center gap-1.5 rounded-xl px-3 py-2 text-xs font-bold transition ${
              activeTab === 'mortgage'
                ? 'bg-[#5B21B6] text-white shadow-xs'
                : 'bg-slate-100 text-slate-600 hover:bg-slate-200 dark:bg-slate-800 dark:text-slate-300 dark:hover:bg-slate-700'
            }`}
          >
            <Landmark className="h-3.5 w-3.5 shrink-0" />
            <span>Installment Plan</span>
          </button>
        </div>

        {/* Scrollable Content */}
        <div className="flex-1 overflow-y-auto p-5 space-y-5">
          {activeTab === 'converter' && (
            <>
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                <div className="sm:col-span-2">
                  <label className="mb-1 block text-[11px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                    Enter Amount ({fxFromCurrency})
                  </label>
                  <div className="relative">
                    <span className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-sm font-bold text-slate-500">
                      {CURRENCY_META[fxFromCurrency].symbol}
                    </span>
                    <input
                      type="number"
                      min={0}
                      step="any"
                      value={fxAmountInput}
                      onChange={(e) => setFxAmountInput(e.target.value)}
                      className="w-full rounded-xl border border-slate-200 bg-slate-50 py-2.5 pl-8 pr-4 text-base font-bold text-slate-900 tabular-nums outline-none focus:border-[#5B21B6] focus:bg-white dark:border-slate-700 dark:bg-slate-800 dark:text-white dark:focus:border-violet-400"
                    />
                  </div>
                </div>

                <div>
                  <label className="mb-1 block text-[11px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                    Source Currency
                  </label>
                  <select
                    value={fxFromCurrency}
                    onChange={(e) => setFxFromCurrency(e.target.value as SupportedCurrency)}
                    className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2.5 text-sm font-bold text-slate-900 outline-none focus:border-[#5B21B6] dark:border-slate-700 dark:bg-slate-800 dark:text-white"
                  >
                    {CURRENCY_ORDER.map((code) => (
                      <option key={code} value={code}>
                        {code} — {CURRENCY_META[code].name}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              {/* Quick Presets */}
              <div className="flex flex-wrap items-center gap-2">
                <span className="text-[11px] font-semibold text-slate-500 dark:text-slate-400">
                  Quick amounts:
                </span>
                {[
                  { label: '₦5M', amount: 5_000_000, cur: 'NGN' as const },
                  { label: '₦25M', amount: 25_000_000, cur: 'NGN' as const },
                  { label: '₦100M', amount: 100_000_000, cur: 'NGN' as const },
                  { label: '$10,000', amount: 10_000, cur: 'USD' as const },
                  { label: '£25,000', amount: 25_000, cur: 'GBP' as const },
                ].map((preset) => (
                  <button
                    key={preset.label}
                    type="button"
                    onClick={() => {
                      setFxFromCurrency(preset.cur);
                      setFxAmountInput(String(preset.amount));
                    }}
                    className="rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1 text-xs font-semibold text-slate-700 transition hover:border-[#5B21B6] hover:text-[#5B21B6] dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
                  >
                    {preset.label}
                  </button>
                ))}
              </div>

              {/* 4-Currency Result Cards */}
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                {fxConversionRows.map(({ code, meta, value }) => {
                  const isActiveDisplay = currency === code;
                  return (
                    <div
                      key={code}
                      className={`flex items-center justify-between rounded-2xl border p-4 transition ${
                        isActiveDisplay
                          ? 'border-[#5B21B6] bg-violet-50/70 dark:border-violet-500 dark:bg-violet-950/30'
                          : 'border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-800/50'
                      }`}
                    >
                      <div>
                        <div className="flex items-center gap-1.5 text-xs font-bold text-slate-500 dark:text-slate-400">
                          <span>{meta.code}</span>
                          <span>·</span>
                          <span>{meta.name}</span>
                        </div>
                        <div className="mt-1 font-display text-lg sm:text-xl font-extrabold text-slate-900 tabular-nums dark:text-white">
                          {formatCurrencyAmount(value, code, false)}
                        </div>
                      </div>

                      <button
                        type="button"
                        onClick={() => setCurrency(code)}
                        className={`inline-flex items-center gap-1 rounded-xl px-3 py-1.5 text-xs font-bold transition ${
                          isActiveDisplay
                            ? 'bg-[#5B21B6] text-white'
                            : 'border border-slate-200 bg-slate-50 text-slate-700 hover:border-[#5B21B6] hover:text-[#5B21B6] dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200'
                        }`}
                      >
                        {isActiveDisplay ? (
                          <>
                            <Check className="h-3.5 w-3.5" />
                            Active
                          </>
                        ) : (
                          'Display'
                        )}
                      </button>
                    </div>
                  );
                })}
              </div>

              <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-slate-200 bg-slate-50 px-4 py-3 text-xs dark:border-slate-800 dark:bg-slate-800/60">
                <span className="text-slate-600 dark:text-slate-300">
                  Carry <strong className="tabular-nums">{formatNaira(fxAmountInNaira)}</strong> into Closing Fees or Installment Plan?
                </span>
                <div className="flex gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      setCostBaseNaira(Math.round(fxAmountInNaira));
                      setActiveTab('closing');
                    }}
                    className="rounded-lg bg-white px-2.5 py-1 font-semibold text-[#5B21B6] shadow-2xs ring-1 ring-slate-200 hover:bg-violet-50 dark:bg-slate-900 dark:text-violet-300 dark:ring-slate-700"
                  >
                    Estimate Fees
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setMortgagePriceNaira(Math.round(fxAmountInNaira));
                      setActiveTab('mortgage');
                    }}
                    className="rounded-lg bg-white px-2.5 py-1 font-semibold text-[#5B21B6] shadow-2xs ring-1 ring-slate-200 hover:bg-violet-50 dark:bg-slate-900 dark:text-violet-300 dark:ring-slate-700"
                  >
                    Plan Mortgage
                  </button>
                </div>
              </div>
            </>
          )}

          {activeTab === 'closing' && (
            <>
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <div>
                  <label className="mb-1 block text-[11px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                    Transaction Type
                  </label>
                  <select
                    value={txMode}
                    onChange={(e) => {
                      const nextMode = e.target.value as PropertyTransactionMode;
                      setTxMode(nextMode);
                      if (nextMode === 'buy') {
                        setAgencyPct(5);
                        setLegalPct(5);
                      } else {
                        setAgencyPct(10);
                        setLegalPct(10);
                        setCautionPct(10);
                      }
                    }}
                    className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2.5 text-sm font-bold text-slate-900 outline-none focus:border-[#5B21B6] dark:border-slate-700 dark:bg-slate-800 dark:text-white"
                  >
                    <option value="buy">Land / Property Purchase</option>
                    <option value="annual_rent">Annual Rental / Lease</option>
                    <option value="monthly_rent">Monthly Lease</option>
                    <option value="commercial">Commercial Space Lease</option>
                  </select>
                </div>

                <div>
                  <label className="mb-1 block text-[11px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                    Asset / Base Price (NGN ₦)
                  </label>
                  <input
                    type="number"
                    min={0}
                    step={50000}
                    value={costBaseNaira}
                    onChange={(e) => setCostBaseNaira(Math.max(0, Number(e.target.value) || 0))}
                    className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2.5 text-sm font-bold text-slate-900 tabular-nums outline-none focus:border-[#5B21B6] dark:border-slate-700 dark:bg-slate-800 dark:text-white"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
                <div>
                  <label className="mb-1 block text-[11px] font-semibold text-slate-500 dark:text-slate-400">
                    Agency Fee (%)
                  </label>
                  <input
                    type="number"
                    min={0}
                    max={25}
                    step={0.5}
                    value={agencyPct}
                    onChange={(e) => setAgencyPct(Math.max(0, Math.min(25, Number(e.target.value) || 0)))}
                    className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-sm font-bold text-slate-900 tabular-nums dark:border-slate-700 dark:bg-slate-800 dark:text-white"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-[11px] font-semibold text-slate-500 dark:text-slate-400">
                    Legal / Deed (%)
                  </label>
                  <input
                    type="number"
                    min={0}
                    max={20}
                    step={0.5}
                    value={legalPct}
                    onChange={(e) => setLegalPct(Math.max(0, Math.min(20, Number(e.target.value) || 0)))}
                    className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-sm font-bold text-slate-900 tabular-nums dark:border-slate-700 dark:bg-slate-800 dark:text-white"
                  />
                </div>
                {txMode === 'buy' ? (
                  <div className="col-span-2">
                    <label className="mb-1 block text-[11px] font-semibold text-slate-500 dark:text-slate-400">
                      Survey &amp; Title Perfection (%)
                    </label>
                    <input
                      type="number"
                      min={0}
                      max={15}
                      step={0.5}
                      value={surveyPerfectionPct}
                      onChange={(e) =>
                        setSurveyPerfectionPct(Math.max(0, Math.min(15, Number(e.target.value) || 0)))
                      }
                      className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-sm font-bold text-slate-900 tabular-nums dark:border-slate-700 dark:bg-slate-800 dark:text-white"
                    />
                  </div>
                ) : (
                  <div className="col-span-2">
                    <label className="mb-1 block text-[11px] font-semibold text-slate-500 dark:text-slate-400">
                      Refundable Caution (%)
                    </label>
                    <input
                      type="number"
                      min={0}
                      max={30}
                      step={0.5}
                      value={cautionPct}
                      onChange={(e) =>
                        setCautionPct(Math.max(0, Math.min(30, Number(e.target.value) || 0)))
                      }
                      className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-sm font-bold text-slate-900 tabular-nums dark:border-slate-700 dark:bg-slate-800 dark:text-white"
                    />
                  </div>
                )}
              </div>

              <div className="rounded-2xl border border-slate-200 bg-slate-50 p-4 space-y-2.5 text-sm dark:border-slate-800 dark:bg-slate-800/50">
                <div className="flex items-center justify-between">
                  <span className="text-slate-600 dark:text-slate-300">Base Price</span>
                  <span className="font-bold text-slate-900 tabular-nums dark:text-white">
                    {formatActive(closingBreakdown.baseAmount)}
                  </span>
                </div>
                <div className="flex items-center justify-between">
                  <span className="text-slate-600 dark:text-slate-300">
                    Agency Commission ({agencyPct}%)
                  </span>
                  <span className="font-semibold text-slate-800 tabular-nums dark:text-slate-200">
                    {formatActive(closingBreakdown.agencyFee)}
                  </span>
                </div>
                <div className="flex items-center justify-between">
                  <span className="text-slate-600 dark:text-slate-300">
                    Legal &amp; Agreement Fee ({legalPct}%)
                  </span>
                  <span className="font-semibold text-slate-800 tabular-nums dark:text-slate-200">
                    {formatActive(closingBreakdown.legalFee)}
                  </span>
                </div>
                {txMode !== 'buy' ? (
                  <div className="flex items-center justify-between">
                    <span className="text-slate-600 dark:text-slate-300">
                      Refundable Caution Deposit ({cautionPct}%)
                    </span>
                    <span className="font-semibold text-slate-800 tabular-nums dark:text-slate-200">
                      {formatActive(closingBreakdown.cautionFee)}
                    </span>
                  </div>
                ) : (
                  <div className="flex items-center justify-between">
                    <span className="text-slate-600 dark:text-slate-300">
                      Survey &amp; Title Perfection ({surveyPerfectionPct}%)
                    </span>
                    <span className="font-semibold text-slate-800 tabular-nums dark:text-slate-200">
                      {formatActive(closingBreakdown.perfectionFee)}
                    </span>
                  </div>
                )}

                <div className="border-t border-slate-200 pt-3 flex items-center justify-between dark:border-slate-700">
                  <div>
                    <div className="font-bold text-slate-900 dark:text-white">
                      Estimated Total Outlay ({currency})
                    </div>
                    {currency !== 'NGN' && (
                      <div className="text-xs text-slate-500 tabular-nums dark:text-slate-400">
                        NGN settlement equivalent: {formatNaira(closingBreakdown.totalOutlay)}
                      </div>
                    )}
                  </div>
                  <div className="font-display text-xl font-extrabold text-[#5B21B6] tabular-nums dark:text-violet-300">
                    {formatActive(closingBreakdown.totalOutlay)}
                  </div>
                </div>
              </div>
            </>
          )}

          {activeTab === 'mortgage' && (
            <>
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <div>
                  <label className="mb-1 block text-[11px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                    Property Price (NGN ₦)
                  </label>
                  <input
                    type="number"
                    min={0}
                    step={500000}
                    value={mortgagePriceNaira}
                    onChange={(e) => setMortgagePriceNaira(Math.max(0, Number(e.target.value) || 0))}
                    className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2.5 text-sm font-bold text-slate-900 tabular-nums outline-none focus:border-[#5B21B6] dark:border-slate-700 dark:bg-slate-800 dark:text-white"
                  />
                </div>

                <div>
                  <label className="mb-1 block text-[11px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                    Repayment Tenure
                  </label>
                  <select
                    value={tenureMonths}
                    onChange={(e) => setTenureMonths(Number(e.target.value))}
                    className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2.5 text-sm font-bold text-slate-900 outline-none focus:border-[#5B21B6] dark:border-slate-700 dark:bg-slate-800 dark:text-white"
                  >
                    <option value={6}>6 Months (Partner Milestone)</option>
                    <option value={12}>12 Months (1 Year)</option>
                    <option value={24}>24 Months (2 Years)</option>
                    <option value={36}>36 Months (3 Years)</option>
                    <option value={60}>60 Months (5 Years)</option>
                    <option value={120}>120 Months (10 Years)</option>
                    <option value={180}>180 Months (15 Years)</option>
                    <option value={240}>240 Months (20 Years)</option>
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div className="rounded-xl border border-slate-200 bg-slate-50 p-3 dark:border-slate-800 dark:bg-slate-800/40">
                  <div className="flex items-center justify-between text-xs font-bold text-slate-700 dark:text-slate-200">
                    <span>Down Payment</span>
                    <span className="tabular-nums text-[#5B21B6] dark:text-violet-300">
                      {downPaymentPct}% ({formatActive(mortgageBreakdown.downPaymentNaira)})
                    </span>
                  </div>
                  <input
                    type="range"
                    min={10}
                    max={70}
                    step={5}
                    value={downPaymentPct}
                    onChange={(e) => setDownPaymentPct(Number(e.target.value))}
                    className="mt-2 w-full accent-[#5B21B6]"
                  />
                </div>

                <div className="rounded-xl border border-slate-200 bg-slate-50 p-3 dark:border-slate-800 dark:bg-slate-800/40">
                  <div className="flex items-center justify-between text-xs font-bold text-slate-700 dark:text-slate-200">
                    <span>Annual Interest / Markup</span>
                    <span className="tabular-nums text-[#5B21B6] dark:text-violet-300">
                      {annualAprPct}% p.a.
                    </span>
                  </div>
                  <input
                    type="range"
                    min={0}
                    max={28}
                    step={0.5}
                    value={annualAprPct}
                    onChange={(e) => setAnnualAprPct(Number(e.target.value))}
                    className="mt-2 w-full accent-[#5B21B6]"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <div className="rounded-2xl border border-[#5B21B6]/30 bg-violet-50/70 p-4 dark:border-violet-500/40 dark:bg-violet-950/30">
                  <div className="text-[11px] font-bold uppercase tracking-wider text-[#5B21B6] dark:text-violet-300">
                    Monthly Payment ({currency})
                  </div>
                  <div className="mt-1 font-display text-2xl font-extrabold text-slate-900 tabular-nums dark:text-white">
                    {formatActive(mortgageBreakdown.monthlyInstallmentNaira)}
                  </div>
                  {currency !== 'NGN' && (
                    <div className="mt-0.5 text-xs text-slate-600 tabular-nums dark:text-slate-400">
                      {formatNaira(mortgageBreakdown.monthlyInstallmentNaira)} / month
                    </div>
                  )}
                </div>

                <div className="rounded-2xl border border-slate-200 bg-slate-50 p-4 space-y-1.5 text-xs dark:border-slate-800 dark:bg-slate-800/50">
                  <div className="flex justify-between">
                    <span className="text-slate-500 dark:text-slate-400">Upfront Deposit</span>
                    <span className="font-bold text-slate-900 tabular-nums dark:text-white">
                      {formatActive(mortgageBreakdown.downPaymentNaira)}
                    </span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-slate-500 dark:text-slate-400">Financed Principal</span>
                    <span className="font-bold text-slate-900 tabular-nums dark:text-white">
                      {formatActive(mortgageBreakdown.financedPrincipalNaira)}
                    </span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-slate-500 dark:text-slate-400">Total Interest</span>
                    <span className="font-bold text-slate-900 tabular-nums dark:text-white">
                      {formatActive(mortgageBreakdown.totalInterestNaira)}
                    </span>
                  </div>
                  <div className="flex justify-between border-t border-slate-200 pt-1.5 dark:border-slate-700">
                    <span className="font-bold text-slate-700 dark:text-slate-200">Total Payable</span>
                    <span className="font-extrabold text-[#5B21B6] tabular-nums dark:text-violet-300">
                      {formatActive(mortgageBreakdown.totalRepaymentNaira)}
                    </span>
                  </div>
                </div>
              </div>
            </>
          )}
        </div>
      </div>
    </div>
  );
};
