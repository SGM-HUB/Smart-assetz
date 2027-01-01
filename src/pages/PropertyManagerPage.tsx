import React, { useEffect, useMemo, useState } from 'react';
import { Building2, Pencil, Plus } from 'lucide-react';
import { useMarketplace } from '../context/MarketplaceContext';
import { calculatePropertyPackage, formatNaira, isListingOwnedByUser } from '../utils/marketplace';
import { Listing, PropertyAvailabilityStatus } from '../types/marketplace';
import { VerificationBadge } from '../components/VerificationBadge';
import { ListingImageUploader } from '../components/ListingImageUploader';
import { PartnerAccessGate } from '../components/PartnerAccessGate';
import { EditListingModal } from '../components/EditListingModal';

const AVAILABILITY_STATES: PropertyAvailabilityStatus[] = [
  'Available',
  'Under Offer',
  'Rented',
  'Sold',
];

export const PropertyManagerPage: React.FC = () => {
  const {
    user,
    activePartner,
    listings,
    inspections,
    offers,
    updatePropertyAvailability,
    updatePropertyFees,
    updateInspectionStatus,
    respondToOffer,
    openCreateListingModal,
  } = useMarketplace();

  const isAdmin = user.role === 'ADMIN';

  const propertyListings = useMemo(
    () =>
      listings.filter(
        (l) =>
          l.sector === 'properties' &&
          isListingOwnedByUser(l, user.id, activePartner.id, isAdmin)
      ),
    [listings, user.id, activePartner.id, isAdmin]
  );

  const [selectedId, setSelectedId] = useState<string>(propertyListings[0]?.id || '');
  const [editingListing, setEditingListing] = useState<Listing | null>(null);
  const selectedListing =
    propertyListings.find((l) => l.id === selectedId) || propertyListings[0];

  const [basePrice, setBasePrice] = useState(selectedListing?.price || 0);
  const [cautionPct, setCautionPct] = useState(
    selectedListing?.propertyDetails?.cautionFeePct ?? 10
  );
  const [agencyPct, setAgencyPct] = useState(
    selectedListing?.propertyDetails?.agencyFeePct ?? 10
  );
  const [legalPct, setLegalPct] = useState(
    selectedListing?.propertyDetails?.legalFeePct ?? 5
  );

  useEffect(() => {
    if (selectedListing?.propertyDetails) {
      setBasePrice(selectedListing.price);
      setCautionPct(selectedListing.propertyDetails.cautionFeePct);
      setAgencyPct(selectedListing.propertyDetails.agencyFeePct);
      setLegalPct(selectedListing.propertyDetails.legalFeePct);
    }
  }, [selectedListing]);

  const livePackage = useMemo(() => {
    if (!selectedListing?.propertyDetails) return null;
    return calculatePropertyPackage(
      basePrice,
      selectedListing.propertyDetails.transactionMode,
      cautionPct,
      agencyPct,
      legalPct
    );
  }, [basePrice, cautionPct, agencyPct, legalPct, selectedListing]);

  const propertyListingIds = useMemo(
    () => new Set(propertyListings.map((l) => l.id)),
    [propertyListings]
  );
  const propertyEnquiries = useMemo(
    () =>
      inspections.filter(
        (i) => i.sector === 'properties' && (isAdmin || i.hostId === user.id || propertyListingIds.has(i.listingId))
      ),
    [inspections, isAdmin, user.id, propertyListingIds]
  );
  const propertyOffers = useMemo(
    () =>
      offers.filter((o) =>
        isAdmin ? listings.find((l) => l.id === o.listingId)?.sector === 'properties' : o.hostId === user.id || propertyListingIds.has(o.listingId)
      ),
    [offers, propertyListingIds, isAdmin, listings, user.id]
  );

  const handleSaveFees = (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedListing) return;
    updatePropertyFees(selectedListing.id, {
      price: Math.max(0, Number(basePrice) || 0),
      cautionFeePct: Math.max(0, Number(cautionPct) || 0),
      agencyFeePct: Math.max(0, Number(agencyPct) || 0),
      legalFeePct: Math.max(0, Number(legalPct) || 0),
    });
  };

  return (
    <PartnerAccessGate
      portalName="Property Manager Suite"
      portalSummary="Manage residential & commercial rentals/sales, transparent fee breakdowns, and tenant enquiries."
    >
      <div className="mx-auto max-w-7xl space-y-8 px-4 py-6 sm:px-6">
      <div className="flex flex-col justify-between gap-4 border-b border-slate-200 pb-5 sm:flex-row sm:items-end dark:border-slate-800">
        <div>
          <p className="text-xs font-semibold text-[#5B21B6] dark:text-violet-400">
            Property Manager Suite
          </p>
          <h1 className="mt-1 font-display text-2xl font-extrabold text-slate-900 dark:text-white">
            Sales, Rentals & Transparent Fee Structuring
          </h1>
          <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">
            Toggle property availability statuses, calibrate Caution, Agency, and Legal fees in Naira, and manage tenant enquiries.
          </p>
        </div>

        <button
          type="button"
          onClick={() => openCreateListingModal('properties')}
          className="inline-flex h-10 items-center gap-2 rounded-xl bg-[#5B21B6] px-4 text-xs font-semibold text-white hover:bg-[#7C3AED] whitespace-nowrap shrink-0"
        >
          <Plus className="h-4 w-4" />
          <span>Add Sale / Rental Property</span>
        </button>
      </div>

      {/* Main Split: Property Inventory & Fee Editor */}
      <div className="grid gap-6 lg:grid-cols-12">
        <section className="rounded-2xl border border-slate-200 bg-white p-6 lg:col-span-7 dark:border-slate-800 dark:bg-slate-900">
          <h2 className="font-display text-lg font-bold text-slate-900 dark:text-white mb-4">
            Managed Properties ({propertyListings.length})
          </h2>

          <div className="divide-y divide-slate-100 dark:divide-slate-800">
            {propertyListings.length === 0 ? (
              <div className="py-8 text-center space-y-3">
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  No sales or rental properties in your inventory yet. Upload a property to manage availability and fee structures.
                </p>
                <button
                  type="button"
                  onClick={() => openCreateListingModal('properties')}
                  className="inline-flex items-center gap-1.5 rounded-xl bg-[#5B21B6] px-4 py-2 text-xs font-semibold text-white hover:bg-[#7C3AED]"
                >
                  <Plus className="h-3.5 w-3.5" />
                  <span>Add Your First Property</span>
                </button>
              </div>
            ) : (
              propertyListings.map((item) => {
                const status = item.propertyDetails?.availabilityStatus || 'Available';
                const isSelected = selectedListing?.id === item.id;
                return (
                  <div
                    key={item.id}
                    className={`py-4 ${
                      isSelected ? 'bg-violet-50/50 -mx-3 px-3 rounded-xl dark:bg-violet-950/20' : ''
                    }`}
                  >
                    <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-start">
                      <div className="min-w-0">
                        <div className="flex flex-wrap items-center gap-2">
                          <VerificationBadge status={item.verificationStatus} />
                          <span className="text-xs text-slate-500 dark:text-slate-400">
                            {item.propertyDetails?.transactionMode.replace('_', ' ')} ·{' '}
                            {item.location.neighbourhood}, {item.location.city}
                          </span>
                        </div>
                        <h3 className="mt-1.5 text-sm font-bold text-slate-900 dark:text-white">
                          {item.title}
                        </h3>
                        <div className="mt-1 font-mono text-sm font-bold text-[#5B21B6] tabular-nums dark:text-violet-400">
                          {formatNaira(item.price)}{' '}
                          <span className="font-sans text-xs font-normal text-slate-500">
                            {item.priceUnit}
                          </span>
                        </div>
                      </div>

                      <div className="flex flex-wrap items-center gap-1.5 shrink-0">
                        <button
                          type="button"
                          onClick={() => setSelectedId(item.id)}
                          className={`rounded-xl border px-3 py-1.5 text-xs font-semibold whitespace-nowrap ${
                            isSelected
                              ? 'border-[#5B21B6] bg-[#5B21B6] text-white'
                              : 'border-slate-200 text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-200'
                          }`}
                        >
                          {isSelected ? 'Editing Fees' : 'Edit Fees'}
                        </button>
                        <button
                          type="button"
                          onClick={() => setEditingListing(item)}
                          className="inline-flex items-center gap-1 rounded-xl border border-slate-200 px-2.5 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-200"
                        >
                          <Pencil className="h-3 w-3" />
                          <span>Edit</span>
                        </button>
                      </div>
                    </div>

                    {/* Availability Status Toggles */}
                    <div className="mt-3 flex flex-wrap items-center gap-1.5">
                      {AVAILABILITY_STATES.map((st) => {
                        const active = status === st;
                        return (
                          <button
                            key={st}
                            type="button"
                            onClick={() => updatePropertyAvailability(item.id, st)}
                            className={`rounded-lg border px-2.5 py-1 text-xs font-semibold transition-colors whitespace-nowrap ${
                              active
                                ? st === 'Available'
                                  ? 'border-[#059669] bg-emerald-50 text-[#059669] dark:bg-emerald-950/40'
                                  : st === 'Under Offer'
                                  ? 'border-amber-500 bg-amber-50 text-amber-700 dark:bg-amber-950/40 dark:text-amber-400'
                                  : 'border-slate-900 bg-slate-900 text-white dark:border-white dark:bg-white dark:text-slate-900'
                                : 'border-slate-200 text-slate-600 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-400'
                            }`}
                          >
                            {st}
                          </button>
                        );
                      })}
                    </div>
                  </div>
                );
              })
            )}
          </div>
        </section>

        {/* Transparent Fee Editor */}
        <section className="rounded-2xl border border-slate-200 bg-white p-6 lg:col-span-5 dark:border-slate-800 dark:bg-slate-900">
          {selectedListing && livePackage && (
            <form onSubmit={handleSaveFees} className="space-y-4">
              <div className="flex items-center gap-2 border-b border-slate-100 pb-3 dark:border-slate-800">
                <Building2 className="h-4 w-4 text-[#5B21B6] dark:text-violet-400" />
                <div>
                  <h2 className="font-display text-base font-bold text-slate-900 dark:text-white">
                    Transparent Fee Editor (₦)
                  </h2>
                  <p className="text-xs text-slate-500 truncate max-w-[300px]">
                    {selectedListing.title}
                  </p>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div className="col-span-2">
                  <label
                    htmlFor="prop-base-price"
                    className="mb-1 block text-xs font-semibold text-slate-700 dark:text-slate-300"
                  >
                    Base {selectedListing.propertyDetails?.transactionMode === 'buy' ? 'Sale Price' : 'Rent'} (₦)
                  </label>
                  <input
                    id="prop-base-price"
                    type="number"
                    min={0}
                    value={basePrice}
                    onChange={(e) => setBasePrice(Number(e.target.value))}
                    className="h-10 w-full rounded-xl border border-slate-200 px-3 font-mono text-sm tabular-nums dark:border-slate-700 dark:bg-slate-950 dark:text-white"
                  />
                </div>

                <div>
                  <label
                    htmlFor="prop-caution-pct"
                    className="mb-1 block text-xs font-semibold text-slate-700 dark:text-slate-300"
                  >
                    Caution Fee (%)
                  </label>
                  <input
                    id="prop-caution-pct"
                    type="number"
                    min={0}
                    max={50}
                    step="0.5"
                    disabled={selectedListing.propertyDetails?.transactionMode === 'buy'}
                    value={cautionPct}
                    onChange={(e) => setCautionPct(Number(e.target.value))}
                    className="h-10 w-full rounded-xl border border-slate-200 px-3 font-mono text-sm tabular-nums disabled:opacity-50 dark:border-slate-700 dark:bg-slate-950 dark:text-white"
                  />
                </div>

                <div>
                  <label
                    htmlFor="prop-agency-pct"
                    className="mb-1 block text-xs font-semibold text-slate-700 dark:text-slate-300"
                  >
                    Agency Fee (%)
                  </label>
                  <input
                    id="prop-agency-pct"
                    type="number"
                    min={0}
                    max={25}
                    step="0.5"
                    value={agencyPct}
                    onChange={(e) => setAgencyPct(Number(e.target.value))}
                    className="h-10 w-full rounded-xl border border-slate-200 px-3 font-mono text-sm tabular-nums dark:border-slate-700 dark:bg-slate-950 dark:text-white"
                  />
                </div>

                <div className="col-span-2">
                  <label
                    htmlFor="prop-legal-pct"
                    className="mb-1 block text-xs font-semibold text-slate-700 dark:text-slate-300"
                  >
                    Legal / Agreement Fee (%)
                  </label>
                  <input
                    id="prop-legal-pct"
                    type="number"
                    min={0}
                    max={20}
                    step="0.5"
                    value={legalPct}
                    onChange={(e) => setLegalPct(Number(e.target.value))}
                    className="h-10 w-full rounded-xl border border-slate-200 px-3 font-mono text-sm tabular-nums dark:border-slate-700 dark:bg-slate-950 dark:text-white"
                  />
                </div>
              </div>

              {/* Live Calculated Breakdown */}
              <div className="rounded-xl border border-slate-200 bg-slate-50 p-4 text-xs tabular-nums dark:border-slate-800 dark:bg-slate-950">
                <div className="space-y-2">
                  <div className="flex justify-between">
                    <span className="text-slate-500">Base Amount</span>
                    <span className="font-mono font-semibold text-slate-900 dark:text-white">
                      {formatNaira(livePackage.baseAmount)}
                    </span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-slate-500">Caution Deposit</span>
                    <span className="font-mono font-semibold text-slate-900 dark:text-white">
                      {formatNaira(livePackage.cautionFee)}
                    </span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-slate-500">Agency Fee ({agencyPct}%)</span>
                    <span className="font-mono font-semibold text-slate-900 dark:text-white">
                      {formatNaira(livePackage.agencyFee)}
                    </span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-slate-500">Legal Fee ({legalPct}%)</span>
                    <span className="font-mono font-semibold text-slate-900 dark:text-white">
                      {formatNaira(livePackage.legalFee)}
                    </span>
                  </div>
                  <div className="flex justify-between border-t border-slate-200 pt-2 text-sm font-extrabold text-[#5B21B6] dark:border-slate-800 dark:text-violet-400">
                    <span>Total Consumer Package</span>
                    <span className="font-mono">{formatNaira(livePackage.totalPackage)}</span>
                  </div>
                </div>
              </div>

              <button
                type="submit"
                className="w-full rounded-xl bg-[#5B21B6] py-2.5 text-xs font-semibold text-white hover:bg-[#7C3AED]"
              >
                Save Fee Breakdown
              </button>
            </form>
          )}
        </section>
      </div>

      {/* Tenant Enquiries & Purchase Offers */}
      <div className="grid gap-6 lg:grid-cols-2">
        <section className="rounded-2xl border border-slate-200 bg-white p-6 dark:border-slate-800 dark:bg-slate-900">
          <h2 className="font-display text-lg font-bold text-slate-900 dark:text-white mb-4">
            Tenant & Viewing Enquiries ({propertyEnquiries.length})
          </h2>
          <div className="divide-y divide-slate-100 dark:divide-slate-800">
            {propertyEnquiries.map((enq) => (
              <div key={enq.id} className="py-3.5">
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <div className="text-sm font-bold text-slate-900 dark:text-white">
                      {enq.listingTitle}
                    </div>
                    <div className="text-xs text-slate-500 dark:text-slate-400">
                      {enq.visitorName} · {enq.visitorPhone} · {enq.preferredDate} {enq.preferredTime} WAT
                    </div>
                    <div className="mt-0.5 text-[11px] font-semibold text-[#5B21B6] dark:text-violet-400">
                      {enq.inspectionMode === 'virtual'
                        ? `Virtual Live Tour (${enq.virtualPlatform || 'Video'})`
                        : 'Physical On-Site Visit'}
                      {enq.reference ? ` · ${enq.reference}` : ''}
                    </div>
                    {enq.notes && <p className="mt-1 text-xs text-slate-600 dark:text-slate-300">{enq.notes}</p>}
                  </div>
                  <span className="text-xs font-semibold text-[#059669]">{enq.status}</span>
                </div>
                <div className="mt-2.5 flex gap-2">
                  <button
                    type="button"
                    onClick={() => updateInspectionStatus(enq.id, 'Completed')}
                    className="rounded-lg border border-emerald-200 bg-emerald-50 px-2.5 py-1 text-xs font-semibold text-[#059669]"
                  >
                    Mark Viewed
                  </button>
                  <button
                    type="button"
                    onClick={() => updateInspectionStatus(enq.id, 'Cancelled')}
                    className="rounded-lg border border-slate-200 px-2.5 py-1 text-xs font-semibold text-slate-600 dark:border-slate-700 dark:text-slate-300"
                  >
                    Close Enquiry
                  </button>
                </div>
              </div>
            ))}
          </div>
        </section>

        <section className="rounded-2xl border border-slate-200 bg-white p-6 dark:border-slate-800 dark:bg-slate-900">
          <h2 className="font-display text-lg font-bold text-slate-900 dark:text-white mb-4">
            Property Purchase Offers ({propertyOffers.length})
          </h2>
          <div className="divide-y divide-slate-100 dark:divide-slate-800">
            {propertyOffers.map((off) => (
              <div key={off.id} className="py-3.5">
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <div className="text-sm font-bold text-slate-900 dark:text-white">
                      {off.listingTitle}
                    </div>
                    <div className="text-xs text-slate-500 dark:text-slate-400">
                      {off.buyerName} · {off.paymentTerms}
                    </div>
                  </div>
                  <span className="font-mono text-sm font-bold text-[#5B21B6] tabular-nums dark:text-violet-400">
                    {formatNaira(off.offeredAmount)}
                  </span>
                </div>
                <div className="mt-2 flex items-center justify-between">
                  <span className="text-xs font-semibold text-slate-600 dark:text-slate-300">
                    Status: {off.status}
                  </span>
                  <div className="flex gap-2">
                    <button
                      type="button"
                      onClick={() => respondToOffer(off.id, 'Accepted')}
                      className="rounded-lg bg-[#059669] px-2.5 py-1 text-xs font-semibold text-white"
                    >
                      Accept
                    </button>
                    <button
                      type="button"
                      onClick={() => respondToOffer(off.id, 'Declined')}
                      className="rounded-lg border border-red-200 px-2.5 py-1 text-xs font-semibold text-red-600"
                    >
                      Decline
                    </button>
                  </div>
                </div>
              </div>
            ))}
          </div>
        </section>
      </div>

      {/* Property Photo Uploader & Pre-Live Admin Verification */}
      <ListingImageUploader
        sector="properties"
        title="Property Exterior & Interior Photo Upload"
        description="Upload facade, living room, kitchen, and compound photos for Sales & Rentals. Admin must verify all media before going live."
      />
      <EditListingModal listing={editingListing} onClose={() => setEditingListing(null)} />
      </div>
    </PartnerAccessGate>
  );
};
