import React from 'react';
import { Scale, ShieldCheck, Trash2, X } from 'lucide-react';
import { useMarketplace } from '../context/MarketplaceContext';
import { calculatePropertyPackage } from '../utils/marketplace';

export const CompareDrawer: React.FC = () => {
  const {
    listings,
    compareIds,
    toggleCompare,
    clearCompare,
    isCompareOpen,
    setCompareOpen,
    navigate,
    currency,
    formatPrice,
  } = useMarketplace();

  const comparedListings = listings.filter((l) => compareIds.includes(l.id));

  if (comparedListings.length === 0) return null;

  return (
    <>
      {/* Floating comparison bar when drawer is closed */}
      {!isCompareOpen && (
        <div className="fixed bottom-20 left-1/2 z-40 -translate-x-1/2 md:bottom-6">
          <div className="flex items-center gap-3 rounded-2xl border border-slate-200 bg-slate-900 px-4 py-2.5 text-white shadow-xl dark:border-slate-700 dark:bg-slate-800">
            <Scale className="h-4 w-4 text-violet-400" />
            <span className="text-xs font-semibold tabular-nums whitespace-nowrap">
              Comparing {comparedListings.length}/3 Properties
            </span>
            <button
              type="button"
              onClick={() => setCompareOpen(true)}
              className="rounded-lg bg-violet-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-violet-500 whitespace-nowrap"
            >
              Compare Side-by-Side
            </button>
            <button
              type="button"
              onClick={clearCompare}
              aria-label="Clear property comparison"
              className="rounded-lg p-1 text-slate-400 hover:text-white"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        </div>
      )}

      {/* Full side-by-side comparison drawer */}
      {isCompareOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Property Comparison"
          className="fixed inset-0 z-50 flex items-end justify-center bg-slate-950/60 backdrop-blur-xs sm:items-center sm:p-4"
        >
          <div className="max-h-[90vh] w-full max-w-5xl overflow-y-auto rounded-t-2xl sm:rounded-2xl border border-slate-200 bg-white p-6 shadow-2xl dark:border-slate-800 dark:bg-slate-900">
            <div className="flex items-center justify-between gap-4 border-b border-slate-200 pb-4 dark:border-slate-800">
              <div>
                <h2 className="font-display text-xl font-bold text-slate-900 dark:text-white">
                  Side-by-Side Property Comparison
                </h2>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  Compare specifications, verification status, and total initial packages in {currency}.
                </p>
              </div>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={clearCompare}
                  className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 px-3 py-2 text-xs font-semibold text-slate-600 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-300 dark:hover:bg-slate-800"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                  Clear All
                </button>
                <button
                  type="button"
                  onClick={() => setCompareOpen(false)}
                  aria-label="Close comparison drawer"
                  className="rounded-xl p-2 text-slate-400 hover:bg-slate-100 hover:text-slate-700 dark:hover:bg-slate-800"
                >
                  <X className="h-5 w-5" />
                </button>
              </div>
            </div>

            <div className="mt-6 overflow-x-auto">
              <table className="w-full min-w-[640px] border-collapse text-left text-sm">
                <thead>
                  <tr className="border-b border-slate-200 dark:border-slate-800">
                    <th className="w-44 py-3 pr-4 text-xs font-semibold text-slate-500 dark:text-slate-400">
                      Specification
                    </th>
                    {comparedListings.map((item) => (
                      <th key={item.id} className="min-w-[200px] px-4 py-3 align-top">
                        <div className="flex items-start justify-between gap-2">
                          <button
                            type="button"
                            onClick={() => {
                              setCompareOpen(false);
                              navigate(`/listing/${item.id}`);
                            }}
                            className="text-left font-display text-sm font-bold text-slate-900 hover:text-violet-700 dark:text-white dark:hover:text-violet-400"
                          >
                            {item.title}
                          </button>
                          <button
                            type="button"
                            onClick={() => toggleCompare(item.id)}
                            aria-label={`Remove ${item.title} from comparison`}
                            className="rounded-lg p-1 text-slate-400 hover:bg-slate-100 hover:text-red-600 dark:hover:bg-slate-800"
                          >
                            <X className="h-4 w-4" />
                          </button>
                        </div>
                        <p className="mt-1 text-xs font-normal text-slate-500 dark:text-slate-400">
                          {item.location.neighbourhood}, {item.location.city}
                        </p>
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800 tabular-nums">
                  <tr>
                    <td className="py-3 pr-4 text-xs font-semibold text-slate-500">Base Price</td>
                    {comparedListings.map((item) => (
                      <td key={item.id} className="px-4 py-3 font-bold text-slate-900 dark:text-white">
                        {formatPrice(item.price)}{' '}
                        <span className="text-xs font-normal text-slate-500">{item.priceUnit}</span>
                      </td>
                    ))}
                  </tr>
                  <tr>
                    <td className="py-3 pr-4 text-xs font-semibold text-slate-500">
                      Total Initial Package
                    </td>
                    {comparedListings.map((item) => {
                      const d = item.propertyDetails;
                      const pkg = d
                        ? calculatePropertyPackage(
                            item.price,
                            d.transactionMode,
                            d.cautionFeePct,
                            d.agencyFeePct,
                            d.legalFeePct
                          )
                        : null;
                      return (
                        <td
                          key={item.id}
                          className="px-4 py-3 font-bold text-violet-700 dark:text-violet-400"
                        >
                          {pkg ? formatPrice(pkg.totalPackage) : formatPrice(item.price)}
                        </td>
                      );
                    })}
                  </tr>
                  <tr>
                    <td className="py-3 pr-4 text-xs font-semibold text-slate-500">
                      SMART ASSETZ Verification
                    </td>
                    {comparedListings.map((item) => (
                      <td key={item.id} className="px-4 py-3 text-xs font-semibold">
                        {item.verificationStatus === 'verified' ? (
                          <span className="inline-flex items-center gap-1 text-[#059669]">
                            <ShieldCheck className="h-4 w-4" /> Verified
                          </span>
                        ) : (
                          <span className="text-amber-600">Unverified / Pending</span>
                        )}
                      </td>
                    ))}
                  </tr>
                  <tr>
                    <td className="py-3 pr-4 text-xs font-semibold text-slate-500">
                      Beds / Baths / Toilets
                    </td>
                    {comparedListings.map((item) => (
                      <td key={item.id} className="px-4 py-3 text-xs text-slate-700 dark:text-slate-300">
                        {item.propertyDetails
                          ? `${item.propertyDetails.bedrooms} Bed · ${item.propertyDetails.bathrooms} Bath · ${item.propertyDetails.toilets} Toilet`
                          : '—'}
                      </td>
                    ))}
                  </tr>
                  <tr>
                    <td className="py-3 pr-4 text-xs font-semibold text-slate-500">
                      Size & Parking
                    </td>
                    {comparedListings.map((item) => (
                      <td key={item.id} className="px-4 py-3 text-xs text-slate-700 dark:text-slate-300">
                        {item.propertyDetails
                          ? `${item.propertyDetails.sizeSqm} SQM · ${item.propertyDetails.parkingSpaces} Cars`
                          : '—'}
                      </td>
                    ))}
                  </tr>
                  <tr>
                    <td className="py-3 pr-4 text-xs font-semibold text-slate-500">Furnishing</td>
                    {comparedListings.map((item) => (
                      <td key={item.id} className="px-4 py-3 text-xs text-slate-700 dark:text-slate-300">
                        {item.propertyDetails?.furnishing || '—'}
                      </td>
                    ))}
                  </tr>
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}
    </>
  );
};
