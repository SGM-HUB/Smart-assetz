import React, { useMemo, useState } from 'react';
import { CheckCircle2, GraduationCap, Minus, Pencil, Plus, XCircle } from 'lucide-react';
import { useMarketplace } from '../context/MarketplaceContext';
import { formatNaira, isListingOwnedByUser } from '../utils/marketplace';
import { InstitutionName, Listing } from '../types/marketplace';
import { VerificationBadge } from '../components/VerificationBadge';
import { ListingImageUploader } from '../components/ListingImageUploader';
import { PartnerAccessGate } from '../components/PartnerAccessGate';
import { EditListingModal } from '../components/EditListingModal';

const INSTITUTIONS: (InstitutionName | 'All')[] = [
  'All',
  'KWASU Malete',
  'University of Ilorin',
  'University of Ibadan',
  'Osun State University',
  'UNILAG',
  'University of Abuja',
];

export const HostelManagerPage: React.FC = () => {
  const {
    user,
    activePartner,
    listings,
    bookings,
    adjustHostelRooms,
    updateHostelSessionNote,
    approveHostelReservation,
    openCreateListingModal,
  } = useMarketplace();

  const isAdmin = user.role === 'ADMIN';
  const [institutionFilter, setInstitutionFilter] = useState<InstitutionName | 'All'>('All');
  const [editingNoteId, setEditingNoteId] = useState<string | null>(null);
  const [noteDraft, setNoteDraft] = useState('');
  const [priceDraft, setPriceDraft] = useState('');
  const [editingListing, setEditingListing] = useState<Listing | null>(null);

  const ownedHostels = useMemo(
    () =>
      listings.filter(
        (l) =>
          l.sector === 'hostels' &&
          isListingOwnedByUser(l, user.id, activePartner.id, isAdmin)
      ),
    [listings, user.id, activePartner.id, isAdmin]
  );

  const ownedHostelIds = useMemo(() => new Set(ownedHostels.map((h) => h.id)), [ownedHostels]);

  const hostelListings = useMemo(() => {
    return ownedHostels.filter((l) => {
      if (
        institutionFilter !== 'All' &&
        l.hostelDetails?.institution !== institutionFilter
      ) {
        return false;
      }
      return true;
    });
  }, [ownedHostels, institutionFilter]);

  const hostelBookings = useMemo(
    () =>
      bookings.filter(
        (b) =>
          b.sector === 'hostels' &&
          (isAdmin || b.hostId === user.id || ownedHostelIds.has(b.listingId))
      ),
    [bookings, isAdmin, user.id, ownedHostelIds]
  );

  const totals = useMemo(() => {
    let totalRooms = 0;
    let availableRooms = 0;
    let projectedSessionRent = 0;
    for (const h of hostelListings) {
      if (!h.hostelDetails) continue;
      totalRooms += h.hostelDetails.totalRooms;
      availableRooms += h.hostelDetails.availableRooms;
      const occupied = Math.max(0, h.hostelDetails.totalRooms - h.hostelDetails.availableRooms);
      projectedSessionRent += occupied * h.price;
    }
    return {
      totalRooms,
      availableRooms,
      occupiedRooms: Math.max(0, totalRooms - availableRooms),
      projectedSessionRent,
    };
  }, [hostelListings]);

  return (
    <PartnerAccessGate
      portalName="Hostel Manager Suite"
      portalSummary="Manage campus hostel room counts, academic session rates, and student reservation approvals."
    >
      <div className="mx-auto max-w-7xl space-y-8 px-4 py-6 sm:px-6">
      <div className="flex flex-col justify-between gap-4 border-b border-slate-200 pb-5 sm:flex-row sm:items-end dark:border-slate-800">
        <div>
          <p className="text-xs font-semibold text-[#5B21B6] dark:text-violet-400">
            Hostel Manager Suite
          </p>
          <h1 className="mt-1 font-display text-2xl font-extrabold text-slate-900 dark:text-white">
            Campus Hostels, Vacant Room Counters & Session Approvals
          </h1>
          <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">
            Live room inventory across KWASU Malete, Unilorin, UI, UNIOSUN, UNILAG, and Abuja campuses.
          </p>
        </div>

        <button
          type="button"
          onClick={() => openCreateListingModal('hostels')}
          className="inline-flex h-10 items-center gap-2 rounded-xl bg-[#5B21B6] px-4 text-xs font-semibold text-white hover:bg-[#7C3AED] whitespace-nowrap shrink-0"
        >
          <Plus className="h-4 w-4" />
          <span>Add Campus Hostel</span>
        </button>
      </div>

      {/* Session KPI Strip */}
      <div className="grid gap-4 sm:grid-cols-3">
        <div className="rounded-2xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900">
          <div className="text-xs font-medium text-slate-500">Vacant Rooms Across Campuses</div>
          <div className="mt-1 font-display text-3xl font-extrabold text-slate-900 tabular-nums dark:text-white">
            {totals.availableRooms}{' '}
            <span className="text-sm font-normal text-slate-500">/ {totals.totalRooms}</span>
          </div>
        </div>
        <div className="rounded-2xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900">
          <div className="text-xs font-medium text-slate-500">Occupied Student Units</div>
          <div className="mt-1 font-display text-3xl font-extrabold text-[#059669] tabular-nums">
            {totals.occupiedRooms}
          </div>
        </div>
        <div className="rounded-2xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900">
          <div className="text-xs font-medium text-slate-500">Active Session Rent Roll</div>
          <div className="mt-1 font-display text-3xl font-extrabold text-[#5B21B6] tabular-nums dark:text-violet-400">
            {formatNaira(totals.projectedSessionRent)}
          </div>
        </div>
      </div>

      {/* Institution Filter */}
      <div className="flex flex-wrap items-center gap-2">
        {INSTITUTIONS.map((inst) => (
          <button
            key={inst}
            type="button"
            onClick={() => setInstitutionFilter(inst)}
            className={`rounded-xl border px-3 py-1.5 text-xs font-semibold transition-colors whitespace-nowrap ${
              institutionFilter === inst
                ? 'border-[#5B21B6] bg-[#5B21B6] text-white'
                : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-300'
            }`}
          >
            {inst}
          </button>
        ))}
      </div>

      {/* Hostel Buildings with Quick + / - Vacant Room Counters */}
      {hostelListings.length === 0 ? (
        <div className="rounded-2xl border border-slate-200 bg-white p-8 text-center space-y-3 dark:border-slate-800 dark:bg-slate-900">
          <p className="text-sm font-semibold text-slate-800 dark:text-slate-200">
            No campus hostels uploaded to your Hostel Manager inventory yet.
          </p>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            Upload a verified campus hostel to start receiving student reservations, live chat, and WhatsApp enquiries.
          </p>
          <button
            type="button"
            onClick={() => openCreateListingModal('hostels')}
            className="inline-flex items-center gap-1.5 rounded-xl bg-[#5B21B6] px-4 py-2 text-xs font-semibold text-white hover:bg-[#7C3AED]"
          >
            <Plus className="h-3.5 w-3.5" />
            <span>Add Your First Campus Hostel</span>
          </button>
        </div>
      ) : (
      <div className="grid gap-6 lg:grid-cols-2">
        {hostelListings.map((hostel) => {
          const hd = hostel.hostelDetails!;
          const occupied = Math.max(0, hd.totalRooms - hd.availableRooms);
          const occupancyPct = Math.round((occupied / Math.max(1, hd.totalRooms)) * 100);
          const isEditing = editingNoteId === hostel.id;

          return (
            <div
              key={hostel.id}
              className="rounded-2xl border border-slate-200 bg-white p-6 dark:border-slate-800 dark:bg-slate-900"
            >
              <div className="flex items-start justify-between gap-3">
                <div>
                  <div className="flex flex-wrap items-center gap-2">
                    <VerificationBadge status={hostel.verificationStatus} />
                    <span className="inline-flex items-center gap-1 text-xs font-semibold text-[#5B21B6] dark:text-violet-400">
                      <GraduationCap className="h-3.5 w-3.5" />
                      {hd.institution}
                    </span>
                  </div>
                  <h2 className="mt-2 font-display text-lg font-bold text-slate-900 dark:text-white">
                    {hostel.title}
                  </h2>
                  <p className="text-xs text-slate-500 dark:text-slate-400">
                    {hd.roomCategory} · {hd.genderPolicy} · {hd.distanceKm} km from gate
                  </p>
                </div>

                <div className="text-right shrink-0">
                  <div className="font-mono text-base font-extrabold text-slate-900 tabular-nums dark:text-white">
                    {formatNaira(hostel.price)}
                  </div>
                  <div className="text-[11px] text-slate-500">per academic session</div>
                </div>
              </div>

              {/* Quick + / - Vacant Room Counter */}
              <div className="mt-5 flex flex-wrap items-center justify-between gap-4 rounded-xl border border-slate-200 bg-slate-50 p-4 dark:border-slate-800 dark:bg-slate-950">
                <div>
                  <div className="text-xs font-semibold text-slate-600 dark:text-slate-300">
                    Vacant Rooms Counter
                  </div>
                  <div className="mt-0.5 text-xs text-slate-500 tabular-nums">
                    Occupancy: {occupancyPct}% ({occupied} / {hd.totalRooms} rooms occupied)
                  </div>
                </div>

                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    aria-label={`Decrease vacant rooms for ${hostel.title}`}
                    onClick={() => adjustHostelRooms(hostel.id, -1)}
                    disabled={hd.availableRooms <= 0}
                    className="flex h-10 w-10 items-center justify-center rounded-xl border border-slate-200 bg-white text-slate-800 hover:bg-slate-100 disabled:opacity-40 dark:border-slate-700 dark:bg-slate-900 dark:text-white"
                  >
                    <Minus className="h-4 w-4" />
                  </button>
                  <span className="w-14 text-center font-mono text-xl font-extrabold text-[#5B21B6] tabular-nums dark:text-violet-400">
                    {hd.availableRooms}
                  </span>
                  <button
                    type="button"
                    aria-label={`Increase vacant rooms for ${hostel.title}`}
                    onClick={() => adjustHostelRooms(hostel.id, 1)}
                    disabled={hd.availableRooms >= hd.totalRooms}
                    className="flex h-10 w-10 items-center justify-center rounded-xl border border-slate-200 bg-white text-slate-800 hover:bg-slate-100 disabled:opacity-40 dark:border-slate-700 dark:bg-slate-900 dark:text-white"
                  >
                    <Plus className="h-4 w-4" />
                  </button>
                </div>
              </div>

              {/* Academic Session Tracking */}
              <div className="mt-4 border-t border-slate-100 pt-4 dark:border-slate-800">
                {isEditing ? (
                  <div className="space-y-2">
                    <div className="grid grid-cols-2 gap-2">
                      <input
                        type="number"
                        value={priceDraft}
                        onChange={(e) => setPriceDraft(e.target.value)}
                        placeholder="Session rent (₦)"
                        className="h-9 rounded-xl border border-slate-200 px-3 font-mono text-xs tabular-nums dark:border-slate-700 dark:bg-slate-950 dark:text-white"
                      />
                      <input
                        type="text"
                        value={noteDraft}
                        onChange={(e) => setNoteDraft(e.target.value)}
                        placeholder="Academic session note"
                        className="h-9 rounded-xl border border-slate-200 px-3 text-xs dark:border-slate-700 dark:bg-slate-950 dark:text-white"
                      />
                    </div>
                    <div className="flex gap-2">
                      <button
                        type="button"
                        onClick={() => {
                          updateHostelSessionNote(
                            hostel.id,
                            noteDraft,
                            Number(priceDraft) || hostel.price
                          );
                          setEditingNoteId(null);
                        }}
                        className="rounded-lg bg-[#5B21B6] px-3 py-1.5 text-xs font-semibold text-white"
                      >
                        Save Session Terms
                      </button>
                      <button
                        type="button"
                        onClick={() => setEditingNoteId(null)}
                        className="rounded-lg border border-slate-200 px-3 py-1.5 text-xs font-semibold dark:border-slate-700"
                      >
                        Cancel
                      </button>
                    </div>
                  </div>
                ) : (
                  <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                    <span className="text-slate-600 dark:text-slate-300">
                      Session: <strong className="text-slate-900 dark:text-white">{hd.academicSessionNote}</strong>
                    </span>
                    <div className="flex items-center gap-3">
                      <button
                        type="button"
                        onClick={() => {
                          setEditingNoteId(hostel.id);
                          setNoteDraft(hd.academicSessionNote);
                          setPriceDraft(String(hostel.price));
                        }}
                        className="font-semibold text-[#5B21B6] hover:underline whitespace-nowrap dark:text-violet-400"
                      >
                        Edit Session Rent
                      </button>
                      <button
                        type="button"
                        onClick={() => setEditingListing(hostel)}
                        className="inline-flex items-center gap-1 font-semibold text-slate-700 hover:text-[#5B21B6] dark:text-slate-300"
                      >
                        <Pencil className="h-3 w-3" />
                        <span>Edit Property</span>
                      </button>
                    </div>
                  </div>
                )}
              </div>
            </div>
          );
        })}
      </div>
      )}

      {/* Student Reservation Approvals */}
      <section className="rounded-2xl border border-slate-200 bg-white p-6 dark:border-slate-800 dark:bg-slate-900">
        <h2 className="font-display text-lg font-bold text-slate-900 dark:text-white mb-4">
          Student Reservation Approvals ({hostelBookings.length})
        </h2>

        <div className="overflow-x-auto">
          <table className="w-full min-w-[640px] text-left text-xs tabular-nums">
            <thead className="border-b border-slate-200 text-slate-500 dark:border-slate-800">
              <tr>
                <th className="py-2.5 pr-4">Reference</th>
                <th className="py-2.5 pr-4">Student</th>
                <th className="py-2.5 pr-4">Hostel & Room</th>
                <th className="py-2.5 pr-4">Session Fee</th>
                <th className="py-2.5 pr-4">Approval Status</th>
                <th className="py-2.5 text-right">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
              {hostelBookings.map((bk) => (
                <tr key={bk.id}>
                  <td className="py-3 pr-4 font-mono font-bold text-slate-900 dark:text-white">
                    {bk.reference}
                  </td>
                  <td className="py-3 pr-4">
                    <div className="font-semibold text-slate-900 dark:text-white">
                      {bk.guestName || 'Student Applicant'}
                    </div>
                    <div className="text-slate-500">{bk.guestPhone}</div>
                  </td>
                  <td className="py-3 pr-4">
                    <div className="font-semibold text-slate-800 dark:text-slate-200">
                      {bk.listingTitle}
                    </div>
                    <div className="text-slate-500">{bk.roomSummary}</div>
                  </td>
                  <td className="py-3 pr-4 font-mono font-bold text-slate-900 dark:text-white">
                    {formatNaira(bk.totalAmount)}
                  </td>
                  <td className="py-3 pr-4 font-semibold">
                    <span
                      className={
                        bk.approvalStatus === 'Approved'
                          ? 'text-[#059669]'
                          : bk.approvalStatus === 'Declined'
                          ? 'text-red-600'
                          : 'text-amber-600'
                      }
                    >
                      {bk.approvalStatus || 'Pending Approval'}
                    </span>
                  </td>
                  <td className="py-3 text-right">
                    <div className="inline-flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => approveHostelReservation(bk.id, 'Approved')}
                        className="inline-flex items-center gap-1 rounded-lg bg-[#059669] px-2.5 py-1.5 text-xs font-semibold text-white hover:bg-emerald-700"
                      >
                        <CheckCircle2 className="h-3.5 w-3.5" />
                        <span>Approve</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => approveHostelReservation(bk.id, 'Declined')}
                        className="inline-flex items-center gap-1 rounded-lg border border-red-200 px-2.5 py-1.5 text-xs font-semibold text-red-600 hover:bg-red-50"
                      >
                        <XCircle className="h-3.5 w-3.5" />
                        <span>Decline</span>
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      {/* Hostel Photo Uploader & Pre-Live Admin Verification */}
      <ListingImageUploader
        sector="hostels"
        title="Campus Hostel & Room Photo Upload"
        description="Upload hostel building facade, self-con rooms, solar inverter, and borehole photos. Admin verifies media before going live to students."
      />
      <EditListingModal listing={editingListing} onClose={() => setEditingListing(null)} />
      </div>
    </PartnerAccessGate>
  );
};
