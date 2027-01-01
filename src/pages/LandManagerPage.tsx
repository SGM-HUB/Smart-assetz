import React, { useMemo, useState } from 'react';
import { Calendar, CheckCircle2, FileText, Pencil, Plus, Upload, XCircle } from 'lucide-react';
import { useMarketplace } from '../context/MarketplaceContext';
import { formatNaira, isListingOwnedByUser } from '../utils/marketplace';
import { Listing, TitleDocument } from '../types/marketplace';
import { VerificationBadge } from '../components/VerificationBadge';
import { ListingImageUploader } from '../components/ListingImageUploader';
import { PartnerAccessGate } from '../components/PartnerAccessGate';
import { EditListingModal } from '../components/EditListingModal';

const ALL_TITLE_DOCS: TitleDocument[] = [
  'C of O',
  'Survey Plan',
  'Deed of Assignment',
  'Gazette',
  'Governor Consent',
];

export const LandManagerPage: React.FC = () => {
  const {
    user,
    activePartner,
    listings,
    offers,
    inspections,
    addLandDocument,
    updateLandDetails,
    respondToOffer,
    updateInspectionStatus,
    openCreateListingModal,
  } = useMarketplace();

  const isAdmin = user.role === 'ADMIN';

  const landListings = useMemo(
    () =>
      listings.filter(
        (l) =>
          l.sector === 'land' &&
          isListingOwnedByUser(l, user.id, activePartner.id, isAdmin)
      ),
    [listings, user.id, activePartner.id, isAdmin]
  );

  const [selectedListingId, setSelectedListingId] = useState<string>(
    landListings[0]?.id || ''
  );
  const [editingListing, setEditingListing] = useState<Listing | null>(null);
  const selectedListing =
    landListings.find((l) => l.id === selectedListingId) || landListings[0];

  // Legal Document Uploader state
  const [docType, setDocType] = useState<TitleDocument>('C of O');
  const [docFileName, setDocFileName] = useState('Registry_Title_Scan_2026.pdf');
  const [docRefCode, setDocRefCode] = useState('KW/GIS/2026/8812');

  // Counter offer inline state
  const [counterOfferId, setCounterOfferId] = useState<string | null>(null);
  const [counterAmount, setCounterAmount] = useState('');

  // Inline parcel editor
  const [editPrice, setEditPrice] = useState('');
  const [editPlots, setEditPlots] = useState('');

  const landListingIds = useMemo(() => new Set(landListings.map((l) => l.id)), [landListings]);
  const landOffers = useMemo(
    () =>
      offers.filter((o) =>
        isAdmin ? listings.find((l) => l.id === o.listingId)?.sector === 'land' : o.hostId === user.id || landListingIds.has(o.listingId)
      ),
    [offers, landListingIds, isAdmin, listings, user.id]
  );
  const landInspections = useMemo(
    () =>
      inspections.filter(
        (i) => i.sector === 'land' && (isAdmin || i.hostId === user.id || landListingIds.has(i.listingId))
      ),
    [inspections, isAdmin, user.id, landListingIds]
  );

  const handleUploadDoc = (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedListing) return;
    addLandDocument(selectedListing.id, docType, docFileName.trim() || `${docType}.pdf`, docRefCode.trim());
  };

  return (
    <PartnerAccessGate
      portalName="Land Manager Suite"
      portalSummary="Manage surveyed land parcels, C of O / Survey Plan uploads, buyer offers, and site inspections."
    >
      <div className="mx-auto max-w-7xl space-y-8 px-4 py-6 sm:px-6">
      {/* Header */}
      <div className="flex flex-col justify-between gap-4 border-b border-slate-200 pb-5 sm:flex-row sm:items-end dark:border-slate-800">
        <div>
          <p className="text-xs font-semibold text-[#5B21B6] dark:text-violet-400">
            Land Manager Suite
          </p>
          <h1 className="mt-1 font-display text-2xl font-extrabold text-slate-900 dark:text-white">
            Land Inventory, Legal Titles & Buyer Offers
          </h1>
          <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">
            Upload C of O or Survey Plans for SMART ASSETZ verification, respond to acquisition offers, and track field inspections.
          </p>
        </div>

        <button
          type="button"
          onClick={() => openCreateListingModal('land')}
          className="inline-flex h-10 items-center gap-2 rounded-xl bg-[#5B21B6] px-4 text-xs font-semibold text-white hover:bg-[#7C3AED] whitespace-nowrap shrink-0"
        >
          <Plus className="h-4 w-4" />
          <span>Add Land Parcel</span>
        </button>
      </div>

      {/* Land Parcels Table + Legal Document Uploader */}
      <div className="grid gap-6 lg:grid-cols-12">
        <section className="rounded-2xl border border-slate-200 bg-white p-6 lg:col-span-7 dark:border-slate-800 dark:bg-slate-900">
          <h2 className="font-display text-lg font-bold text-slate-900 dark:text-white mb-4">
            Managed Land Parcels ({landListings.length})
          </h2>

          <div className="divide-y divide-slate-100 dark:divide-slate-800">
            {landListings.length === 0 ? (
              <div className="py-8 text-center space-y-3">
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  No land parcels in your inventory yet. Upload a land listing to manage titles, pricing, and offers.
                </p>
                <button
                  type="button"
                  onClick={() => openCreateListingModal('land')}
                  className="inline-flex items-center gap-1.5 rounded-xl bg-[#5B21B6] px-4 py-2 text-xs font-semibold text-white hover:bg-[#7C3AED]"
                >
                  <Plus className="h-3.5 w-3.5" />
                  <span>Add Your First Land Parcel</span>
                </button>
              </div>
            ) : (
              landListings.map((item) => {
                const selected = selectedListing?.id === item.id;
                return (
                  <div
                    key={item.id}
                    className={`py-4 transition-colors ${
                      selected ? 'bg-violet-50/50 -mx-3 px-3 rounded-xl dark:bg-violet-950/20' : ''
                    }`}
                  >
                    <div className="flex flex-col justify-between gap-2 sm:flex-row sm:items-start">
                      <div className="min-w-0">
                        <div className="flex flex-wrap items-center gap-2">
                          <VerificationBadge status={item.verificationStatus} />
                          <span className="text-xs text-slate-500 dark:text-slate-400">
                            {item.location.neighbourhood}, {item.location.city} ·{' '}
                            {item.landDetails?.category}
                          </span>
                        </div>
                        <h3 className="mt-1.5 text-sm font-bold text-slate-900 dark:text-white">
                          {item.title}
                        </h3>
                        <p className="mt-0.5 text-xs text-slate-600 tabular-nums dark:text-slate-400">
                          {item.landDetails?.sizeSqm.toLocaleString()} SQM ·{' '}
                          {item.landDetails?.plotsCount} plot(s) · Titles:{' '}
                          {item.landDetails?.titleDocuments.join(', ') || 'None'}
                        </p>
                      </div>

                      <div className="flex flex-col items-start gap-2 sm:items-end shrink-0">
                        <div className="font-mono text-sm font-bold text-[#5B21B6] tabular-nums dark:text-violet-400">
                          {formatNaira(item.price)}
                        </div>
                        <div className="flex flex-wrap items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() => {
                              setSelectedListingId(item.id);
                              setEditPrice(String(item.price));
                              setEditPlots(String(item.landDetails?.plotsCount || 1));
                            }}
                            className={`rounded-xl border px-3 py-1 text-xs font-semibold whitespace-nowrap ${
                              selected
                                ? 'border-[#5B21B6] bg-[#5B21B6] text-white'
                                : 'border-slate-200 text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-200'
                            }`}
                          >
                            {selected ? 'Selected' : 'Manage Titles & Price'}
                          </button>
                          <button
                            type="button"
                            onClick={() => setEditingListing(item)}
                            className="inline-flex items-center gap-1 rounded-xl border border-slate-200 px-2.5 py-1 text-xs font-semibold text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-200"
                          >
                            <Pencil className="h-3 w-3" />
                            <span>Edit</span>
                          </button>
                        </div>
                      </div>
                    </div>
                  </div>
                );
              })
            )}
          </div>
        </section>

        {/* Right Panel: Legal Document Uploader & Price/Plot Editor */}
        <section className="space-y-6 lg:col-span-5">
          {selectedListing && (
            <>
              <form
                onSubmit={handleUploadDoc}
                className="rounded-2xl border border-slate-200 bg-white p-6 dark:border-slate-800 dark:bg-slate-900"
              >
                <div className="flex items-center gap-2 mb-3">
                  <FileText className="h-4 w-4 text-[#5B21B6] dark:text-violet-400" />
                  <h2 className="font-display text-base font-bold text-slate-900 dark:text-white">
                    Legal Document Uploader
                  </h2>
                </div>
                <p className="text-xs text-slate-500 dark:text-slate-400 mb-4">
                  Target parcel:{' '}
                  <span className="font-semibold text-slate-900 dark:text-white">
                    {selectedListing.title}
                  </span>
                </p>

                <div className="space-y-3">
                  <div>
                    <label
                      htmlFor="land-doc-type"
                      className="mb-1 block text-xs font-semibold text-slate-700 dark:text-slate-300"
                    >
                      Document Type
                    </label>
                    <select
                      id="land-doc-type"
                      value={docType}
                      onChange={(e) => setDocType(e.target.value as TitleDocument)}
                      className="h-10 w-full rounded-xl border border-slate-200 bg-white px-3 text-sm dark:border-slate-700 dark:bg-slate-950 dark:text-white"
                    >
                      {ALL_TITLE_DOCS.map((d) => (
                        <option key={d} value={d}>
                          {d}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div>
                    <label
                      htmlFor="land-doc-ref"
                      className="mb-1 block text-xs font-semibold text-slate-700 dark:text-slate-300"
                    >
                      GIS / Registry Charting Reference
                    </label>
                    <input
                      id="land-doc-ref"
                      type="text"
                      value={docRefCode}
                      onChange={(e) => setDocRefCode(e.target.value)}
                      required
                      className="h-10 w-full rounded-xl border border-slate-200 bg-white px-3 font-mono text-xs dark:border-slate-700 dark:bg-slate-950 dark:text-white"
                    />
                  </div>

                  <div className="rounded-xl border border-dashed border-slate-300 bg-slate-50 p-3.5 dark:border-slate-700 dark:bg-slate-950">
                    <input
                      type="file"
                      accept=".pdf,.jpg,.jpeg,.png"
                      aria-label="Select title document file"
                      onChange={(e) => {
                        const f = e.target.files?.[0];
                        if (f) setDocFileName(f.name);
                      }}
                      className="block w-full text-xs text-slate-600 file:mr-3 file:rounded-lg file:border-0 file:bg-[#5B21B6] file:px-3 file:py-1.5 file:text-xs file:font-semibold file:text-white dark:text-slate-300"
                    />
                    <div className="mt-1.5 font-mono text-[11px] text-slate-500">
                      File: {docFileName}
                    </div>
                  </div>

                  <button
                    type="submit"
                    className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-[#5B21B6] py-2.5 text-xs font-semibold text-white hover:bg-[#7C3AED]"
                  >
                    <Upload className="h-3.5 w-3.5" />
                    <span>Upload & Submit to SMART ASSETZ Legal</span>
                  </button>
                </div>
              </form>

              {/* Quick Parcel Price & Plots Adjuster */}
              <div className="rounded-2xl border border-slate-200 bg-white p-6 dark:border-slate-800 dark:bg-slate-900">
                <h3 className="font-display text-sm font-bold text-slate-900 dark:text-white mb-3">
                  Parcel Allocation & Pricing
                </h3>
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label
                      htmlFor="land-edit-price"
                      className="mb-1 block text-xs text-slate-500"
                    >
                      Price (₦)
                    </label>
                    <input
                      id="land-edit-price"
                      type="number"
                      value={editPrice || selectedListing.price}
                      onChange={(e) => setEditPrice(e.target.value)}
                      className="h-9 w-full rounded-xl border border-slate-200 px-3 font-mono text-xs tabular-nums dark:border-slate-700 dark:bg-slate-950 dark:text-white"
                    />
                  </div>
                  <div>
                    <label
                      htmlFor="land-edit-plots"
                      className="mb-1 block text-xs text-slate-500"
                    >
                      Available Plots
                    </label>
                    <input
                      id="land-edit-plots"
                      type="number"
                      min={1}
                      value={editPlots || selectedListing.landDetails?.plotsCount || 1}
                      onChange={(e) => setEditPlots(e.target.value)}
                      className="h-9 w-full rounded-xl border border-slate-200 px-3 font-mono text-xs tabular-nums dark:border-slate-700 dark:bg-slate-950 dark:text-white"
                    />
                  </div>
                </div>
                <div className="mt-3 flex items-center justify-between">
                  <label className="flex items-center gap-2 text-xs text-slate-700 dark:text-slate-300">
                    <input
                      type="checkbox"
                      checked={Boolean(selectedListing.landDetails?.negotiable)}
                      onChange={(e) =>
                        updateLandDetails(selectedListing.id, { negotiable: e.target.checked })
                      }
                      className="h-4 w-4 rounded border-slate-300 text-[#5B21B6]"
                    />
                    <span>Open to Negotiation</span>
                  </label>
                  <button
                    type="button"
                    onClick={() =>
                      updateLandDetails(selectedListing.id, {
                        price: Number(editPrice) || selectedListing.price,
                        plotsCount:
                          Number(editPlots) || selectedListing.landDetails?.plotsCount || 1,
                      })
                    }
                    className="rounded-xl bg-slate-900 px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-slate-800 dark:bg-white dark:text-slate-900"
                  >
                    Save Changes
                  </button>
                </div>
              </div>
            </>
          )}
        </section>
      </div>

      {/* Buyer Offer Inbox + Inspection Schedule */}
      <div className="grid gap-6 lg:grid-cols-2">
        {/* Buyer Offer Inbox */}
        <section className="rounded-2xl border border-slate-200 bg-white p-6 dark:border-slate-800 dark:bg-slate-900">
          <h2 className="font-display text-lg font-bold text-slate-900 dark:text-white mb-4">
            Buyer Offer Inbox ({landOffers.length})
          </h2>

          <div className="divide-y divide-slate-100 dark:divide-slate-800">
            {landOffers.map((off) => (
              <div key={off.id} className="py-4">
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <div className="text-sm font-bold text-slate-900 dark:text-white">
                      {off.listingTitle}
                    </div>
                    <div className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
                      Buyer: {off.buyerName} ({off.buyerPhone}) · {off.paymentTerms}
                    </div>
                  </div>
                  <span
                    className={`text-xs font-bold ${
                      off.status === 'Accepted'
                        ? 'text-[#059669]'
                        : off.status === 'Declined'
                        ? 'text-red-600'
                        : 'text-[#5B21B6] dark:text-violet-400'
                    }`}
                  >
                    {off.status}
                  </span>
                </div>

                <div className="mt-2 flex flex-wrap items-center gap-3 text-xs tabular-nums">
                  <span>
                    Offer:{' '}
                    <strong className="font-mono text-slate-900 dark:text-white">
                      {formatNaira(off.offeredAmount)}
                    </strong>
                  </span>
                  <span className="text-slate-400">vs Asking {formatNaira(off.askingAmount)}</span>
                  {off.counterAmount && (
                    <span className="font-semibold text-amber-600">
                      Countered: {formatNaira(off.counterAmount)}
                    </span>
                  )}
                </div>

                {counterOfferId === off.id ? (
                  <div className="mt-3 flex items-center gap-2">
                    <input
                      type="number"
                      value={counterAmount}
                      onChange={(e) => setCounterAmount(e.target.value)}
                      placeholder="Counter amount (₦)"
                      className="h-9 flex-1 rounded-xl border border-slate-200 px-3 font-mono text-xs tabular-nums dark:border-slate-700 dark:bg-slate-950 dark:text-white"
                    />
                    <button
                      type="button"
                      onClick={() => {
                        const amt = Number(counterAmount);
                        if (amt > 0) {
                          respondToOffer(off.id, 'Countered', amt);
                          setCounterOfferId(null);
                          setCounterAmount('');
                        }
                      }}
                      className="h-9 rounded-xl bg-[#5B21B6] px-3 text-xs font-semibold text-white"
                    >
                      Send Counter
                    </button>
                    <button
                      type="button"
                      onClick={() => setCounterOfferId(null)}
                      className="h-9 rounded-xl border border-slate-200 px-3 text-xs font-semibold dark:border-slate-700"
                    >
                      Cancel
                    </button>
                  </div>
                ) : (
                  <div className="mt-3 flex flex-wrap items-center gap-2">
                    <button
                      type="button"
                      onClick={() => respondToOffer(off.id, 'Accepted')}
                      className="inline-flex items-center gap-1 rounded-xl bg-[#059669] px-3 py-1.5 text-xs font-semibold text-white hover:bg-emerald-700"
                    >
                      <CheckCircle2 className="h-3.5 w-3.5" />
                      <span>Accept</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setCounterOfferId(off.id);
                        setCounterAmount(String(Math.round((off.offeredAmount + off.askingAmount) / 2)));
                      }}
                      className="rounded-xl border border-slate-200 px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-200"
                    >
                      Counter
                    </button>
                    <button
                      type="button"
                      onClick={() => respondToOffer(off.id, 'Declined')}
                      className="inline-flex items-center gap-1 rounded-xl border border-red-200 px-3 py-1.5 text-xs font-semibold text-red-600 hover:bg-red-50 dark:border-red-900/50"
                    >
                      <XCircle className="h-3.5 w-3.5" />
                      <span>Decline</span>
                    </button>
                  </div>
                )}
              </div>
            ))}
          </div>
        </section>

        {/* Inspection Appointment Schedule */}
        <section className="rounded-2xl border border-slate-200 bg-white p-6 dark:border-slate-800 dark:bg-slate-900">
          <div className="flex items-center gap-2 mb-4">
            <Calendar className="h-4 w-4 text-[#5B21B6] dark:text-violet-400" />
            <h2 className="font-display text-lg font-bold text-slate-900 dark:text-white">
              Site Inspection Appointments ({landInspections.length})
            </h2>
          </div>

          <div className="divide-y divide-slate-100 dark:divide-slate-800">
            {landInspections.map((insp) => (
              <div key={insp.id} className="py-4">
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <div className="text-sm font-bold text-slate-900 dark:text-white">
                      {insp.listingTitle}
                    </div>
                    <div className="mt-0.5 text-xs text-slate-600 dark:text-slate-400">
                      {insp.visitorName} · {insp.visitorPhone} ·{' '}
                      <span className="font-mono tabular-nums">
                        {insp.preferredDate} {insp.preferredTime} WAT
                      </span>
                    </div>
                    {insp.notes && (
                      <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">{insp.notes}</p>
                    )}
                  </div>
                  <span
                    className={`text-xs font-bold ${
                      insp.status === 'Completed'
                        ? 'text-[#059669]'
                        : insp.status === 'Cancelled'
                        ? 'text-red-600'
                        : 'text-amber-600'
                    }`}
                  >
                    {insp.status}
                  </span>
                </div>

                <div className="mt-3 flex flex-wrap gap-2">
                  <button
                    type="button"
                    onClick={() => updateInspectionStatus(insp.id, 'Completed')}
                    className="rounded-xl border border-emerald-200 bg-emerald-50 px-3 py-1.5 text-xs font-semibold text-[#059669] hover:bg-emerald-100 dark:border-emerald-900/50 dark:bg-emerald-950/30"
                  >
                    Mark Completed
                  </button>
                  <button
                    type="button"
                    onClick={() => updateInspectionStatus(insp.id, 'Scheduled')}
                    className="rounded-xl border border-slate-200 px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-200"
                  >
                    Confirm Schedule
                  </button>
                  <button
                    type="button"
                    onClick={() => updateInspectionStatus(insp.id, 'Cancelled')}
                    className="rounded-xl border border-red-200 px-3 py-1.5 text-xs font-semibold text-red-600 hover:bg-red-50 dark:border-red-900/50"
                  >
                    Cancel
                  </button>
                </div>
              </div>
            ))}
          </div>
        </section>
      </div>

      {/* Land Photo Uploader & Pre-Live Admin Verification */}
      <ListingImageUploader
        sector="land"
        title="Land Parcel & Survey Beacon Photo Upload"
        description="Upload site frontage, perimeter beacon, and tarred road access photos for Land listings. Admin verification is required before photos go live."
      />
      <EditListingModal listing={editingListing} onClose={() => setEditingListing(null)} />
      </div>
    </PartnerAccessGate>
  );
};
