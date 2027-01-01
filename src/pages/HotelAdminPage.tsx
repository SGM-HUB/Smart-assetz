import React, { useMemo, useState } from 'react';
import { Hotel, KeyRound, Minus, Pencil, Plus, Star } from 'lucide-react';
import { useMarketplace } from '../context/MarketplaceContext';
import { formatNaira, generateBookingReference, isListingOwnedByUser } from '../utils/marketplace';
import { Listing } from '../types/marketplace';
import { VerificationBadge } from '../components/VerificationBadge';
import { ListingImageUploader } from '../components/ListingImageUploader';
import { PartnerAccessGate } from '../components/PartnerAccessGate';
import { StayCountdownTimer } from '../components/StayCountdownTimer';
import { EditListingModal } from '../components/EditListingModal';

export const HotelAdminPage: React.FC = () => {
  const {
    user,
    activePartner,
    listings,
    bookings,
    inspections,
    updateHotelRoomCategory,
    updateHotelProfile,
    updateBookingStayStatus,
    updateInspectionStatus,
    confirmKeyHandover,
    addBooking,
    openCreateListingModal,
    showToast,
  } = useMarketplace();

  const isAdmin = user.role === 'ADMIN';

  const hotelListings = useMemo(
    () =>
      listings.filter(
        (l) =>
          l.sector === 'hotels' &&
          isListingOwnedByUser(l, user.id, activePartner.id, isAdmin)
      ),
    [listings, user.id, activePartner.id, isAdmin]
  );

  const [selectedId, setSelectedId] = useState<string>(hotelListings[0]?.id || '');
  const [editingListing, setEditingListing] = useState<Listing | null>(null);
  const selectedHotel =
    hotelListings.find((l) => l.id === selectedId) || hotelListings[0];

  const hotelIds = useMemo(() => new Set(hotelListings.map((h) => h.id)), [hotelListings]);

  const hotelBookings = useMemo(
    () =>
      bookings.filter(
        (b) =>
          b.sector === 'hotels' &&
          (isAdmin || b.hostId === user.id || hotelIds.has(b.listingId))
      ),
    [bookings, isAdmin, user.id, hotelIds]
  );
  const hotelInspections = useMemo(
    () =>
      inspections.filter(
        (i) =>
          i.sector === 'hotels' &&
          (isAdmin || i.hostId === user.id || hotelIds.has(i.listingId))
      ),
    [inspections, isAdmin, user.id, hotelIds]
  );

  // Quick Walk-In / Front Desk Reservation form
  const [walkInGuest, setWalkInGuest] = useState('');
  const [walkInTierId, setWalkInTierId] = useState('');
  const [walkInNights, setWalkInNights] = useState(2);

  const handleWalkInSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedHotel?.hotelDetails || !walkInGuest.trim()) return;
    const tier =
      selectedHotel.hotelDetails.roomCategories.find((c) => c.id === walkInTierId) ||
      selectedHotel.hotelDetails.roomCategories[0];
    if (!tier || tier.roomsRemaining <= 0) {
      showToast('No rooms remaining in selected tier.', 'error');
      return;
    }

    const subtotal = tier.nightlyRate * Math.max(1, walkInNights);
    const totalAmount = Math.round(subtotal * 1.075);

    addBooking({
      id: `bk-desk-${Date.now()}`,
      reference: generateBookingReference('hotels'),
      listingId: selectedHotel.id,
      listingTitle: selectedHotel.title,
      sector: 'hotels',
      city: selectedHotel.location.city,
      guestName: walkInGuest.trim(),
      guestPhone: '+234 800 000 0000',
      checkIn: new Date().toISOString().slice(0, 10),
      checkOut: new Date(Date.now() + walkInNights * 86400000).toISOString().slice(0, 10),
      guests: 1,
      roomSummary: `1× ${tier.name} (${walkInNights} Nights)`,
      totalAmount,
      paymentProvider: 'Paystack',
      status: 'Confirmed',
      stayStatus: 'Checked In',
      createdAt: new Date().toISOString().slice(0, 10),
    });

    updateHotelRoomCategory(selectedHotel.id, tier.id, {
      roomsRemaining: Math.max(0, tier.roomsRemaining - 1),
    });
    setWalkInGuest('');
    showToast(`Walk-in reservation checked in (${tier.name}).`);
  };

  return (
    <PartnerAccessGate
      portalName="Hotel Admin Suite"
      portalSummary="Manage partner hotel profiles, room tiers, front-desk reservations, and facility photography."
    >
      <div className="mx-auto max-w-7xl space-y-8 px-4 py-6 sm:px-6">
      <div className="flex flex-col justify-between gap-4 border-b border-slate-200 pb-5 sm:flex-row sm:items-end dark:border-slate-800">
        <div>
          <p className="text-xs font-semibold text-[#5B21B6] dark:text-violet-400">
            Hotel Admin Suite
          </p>
          <h1 className="mt-1 font-display text-2xl font-extrabold text-slate-900 dark:text-white">
            Hotel Profiles, Room Inventory & Front-Desk Board
          </h1>
          <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">
            Update Standard, Deluxe, and Executive Suite nightly rates, physical room counts, and front-desk check-ins.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          {selectedHotel && (
            <button
              type="button"
              onClick={() => setEditingListing(selectedHotel)}
              className="inline-flex h-10 items-center gap-2 rounded-xl border border-slate-200 bg-white px-4 text-xs font-semibold text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200 whitespace-nowrap"
            >
              <Pencil className="h-3.5 w-3.5" />
              <span>Edit Selected Hotel</span>
            </button>
          )}
          <button
            type="button"
            onClick={() => openCreateListingModal('hotels')}
            className="inline-flex h-10 items-center gap-2 rounded-xl bg-[#5B21B6] px-4 text-xs font-semibold text-white hover:bg-[#7C3AED] whitespace-nowrap shrink-0"
          >
            <Plus className="h-4 w-4" />
            <span>Add Partner Hotel</span>
          </button>
        </div>
      </div>

      {/* Hotel Profile Selector */}
      {hotelListings.length === 0 ? (
        <div className="rounded-2xl border border-slate-200 bg-white p-8 text-center space-y-3 dark:border-slate-800 dark:bg-slate-900">
          <p className="text-sm font-semibold text-slate-800 dark:text-slate-200">
            No partner hotels in your Hotel Admin account yet.
          </p>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            Add your hotel property to manage Standard, Deluxe &amp; Executive Suite inventories and front-desk check-ins.
          </p>
          <button
            type="button"
            onClick={() => openCreateListingModal('hotels')}
            className="inline-flex items-center gap-1.5 rounded-xl bg-[#5B21B6] px-4 py-2 text-xs font-semibold text-white hover:bg-[#7C3AED]"
          >
            <Plus className="h-3.5 w-3.5" />
            <span>Add Your First Hotel</span>
          </button>
        </div>
      ) : (
      <div className="grid gap-3 sm:grid-cols-3">
        {hotelListings.map((hotel) => {
          const active = selectedHotel?.id === hotel.id;
          const totalAvail =
            hotel.hotelDetails?.roomCategories.reduce((s, c) => s + c.roomsRemaining, 0) || 0;
          return (
            <button
              key={hotel.id}
              type="button"
              onClick={() => setSelectedId(hotel.id)}
              className={`rounded-2xl border p-4 text-left transition-colors ${
                active
                  ? 'border-[#5B21B6] bg-violet-50/70 dark:border-violet-500 dark:bg-violet-950/30'
                  : 'border-slate-200 bg-white hover:bg-slate-50 dark:border-slate-800 dark:bg-slate-900'
              }`}
            >
              <div className="flex items-center justify-between gap-2">
                <span className="inline-flex items-center gap-1 text-xs font-semibold text-amber-600">
                  <Star className="h-3.5 w-3.5 fill-current" />
                  {hotel.hotelDetails?.starRating}-Star · {hotel.location.city}
                </span>
                <VerificationBadge status={hotel.verificationStatus} />
              </div>
              <div className="mt-1.5 truncate text-sm font-bold text-slate-900 dark:text-white">
                {hotel.title}
              </div>
              <div className="mt-1 text-xs text-slate-600 tabular-nums dark:text-slate-400">
                From <span className="font-mono font-bold text-[#5B21B6]">{formatNaira(hotel.price)}</span> ·{' '}
                {totalAvail} rooms open
              </div>
            </button>
          );
        })}
      </div>
      )}

      {selectedHotel && selectedHotel.hotelDetails && (
        <div className="grid gap-6 lg:grid-cols-12">
          {/* Room Category Inventory Manager */}
          <section className="rounded-2xl border border-slate-200 bg-white p-6 lg:col-span-8 dark:border-slate-800 dark:bg-slate-900">
            <div className="flex items-center justify-between gap-2 mb-4">
              <div className="flex items-center gap-2">
                <Hotel className="h-4 w-4 text-[#5B21B6] dark:text-violet-400" />
                <h2 className="font-display text-lg font-bold text-slate-900 dark:text-white">
                  Room Category Inventory Manager
                </h2>
              </div>
              <span className="text-xs text-slate-500 dark:text-slate-400">
                {selectedHotel.location.neighbourhood}, {selectedHotel.location.city}
              </span>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full min-w-[560px] text-left text-xs tabular-nums">
                <thead className="border-b border-slate-200 text-slate-500 dark:border-slate-800">
                  <tr>
                    <th className="py-2.5 pr-4">Room Tier</th>
                    <th className="py-2.5 pr-4">Nightly Rate (₦)</th>
                    <th className="py-2.5 pr-4">Physical Rooms</th>
                    <th className="py-2.5 text-right">Breakfast</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                  {selectedHotel.hotelDetails.roomCategories.map((cat) => (
                    <tr key={cat.id}>
                      <td className="py-3.5 pr-4">
                        <div className="font-bold text-slate-900 dark:text-white">{cat.name}</div>
                        <div className="text-slate-500">
                          {cat.bedType} · Max {cat.maxGuests} guests
                        </div>
                      </td>
                      <td className="py-3.5 pr-4">
                        <input
                          type="number"
                          min={5000}
                          step={1000}
                          aria-label={`${cat.name} nightly rate`}
                          value={cat.nightlyRate}
                          onChange={(e) =>
                            updateHotelRoomCategory(selectedHotel.id, cat.id, {
                              nightlyRate: Math.max(5000, Number(e.target.value) || 5000),
                            })
                          }
                          className="h-9 w-32 rounded-xl border border-slate-200 px-3 font-mono text-xs font-bold tabular-nums dark:border-slate-700 dark:bg-slate-950 dark:text-white"
                        />
                      </td>
                      <td className="py-3.5 pr-4">
                        <div className="inline-flex items-center gap-2">
                          <button
                            type="button"
                            aria-label={`Decrease ${cat.name} rooms`}
                            onClick={() =>
                              updateHotelRoomCategory(selectedHotel.id, cat.id, {
                                roomsRemaining: Math.max(0, cat.roomsRemaining - 1),
                              })
                            }
                            className="flex h-8 w-8 items-center justify-center rounded-lg border border-slate-200 hover:bg-slate-100 dark:border-slate-700"
                          >
                            <Minus className="h-3.5 w-3.5" />
                          </button>
                          <span className="w-8 text-center font-mono text-sm font-bold text-[#5B21B6] dark:text-violet-400">
                            {cat.roomsRemaining}
                          </span>
                          <button
                            type="button"
                            aria-label={`Increase ${cat.name} rooms`}
                            onClick={() =>
                              updateHotelRoomCategory(selectedHotel.id, cat.id, {
                                roomsRemaining: cat.roomsRemaining + 1,
                              })
                            }
                            className="flex h-8 w-8 items-center justify-center rounded-lg border border-slate-200 hover:bg-slate-100 dark:border-slate-700"
                          >
                            <Plus className="h-3.5 w-3.5" />
                          </button>
                        </div>
                      </td>
                      <td className="py-3.5 text-right">
                        <button
                          type="button"
                          onClick={() =>
                            updateHotelRoomCategory(selectedHotel.id, cat.id, {
                              breakfastIncluded: !cat.breakfastIncluded,
                            })
                          }
                          className={`rounded-lg border px-2.5 py-1 text-xs font-semibold ${
                            cat.breakfastIncluded
                              ? 'border-emerald-200 bg-emerald-50 text-[#059669] dark:border-emerald-900 dark:bg-emerald-950/40'
                              : 'border-slate-200 text-slate-600 dark:border-slate-700 dark:text-slate-400'
                          }`}
                        >
                          {cat.breakfastIncluded ? 'Included' : 'Room Only'}
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>

          {/* Hotel Profile Settings & Walk-In Form */}
          <div className="space-y-6 lg:col-span-4">
            <section className="rounded-2xl border border-slate-200 bg-white p-6 dark:border-slate-800 dark:bg-slate-900">
              <h3 className="font-display text-base font-bold text-slate-900 dark:text-white mb-3">
                Hotel Operations Profile
              </h3>
              <div className="grid grid-cols-2 gap-3 text-xs">
                <div>
                  <label htmlFor="ht-checkin-time" className="mb-1 block text-slate-500">
                    Check-In Time
                  </label>
                  <input
                    id="ht-checkin-time"
                    type="text"
                    value={selectedHotel.hotelDetails.checkInTime}
                    onChange={(e) =>
                      updateHotelProfile(selectedHotel.id, {
                        checkInTime: e.target.value,
                        checkOutTime: selectedHotel.hotelDetails!.checkOutTime,
                        starRating: selectedHotel.hotelDetails!.starRating,
                      })
                    }
                    className="h-9 w-full rounded-xl border border-slate-200 px-3 dark:border-slate-700 dark:bg-slate-950 dark:text-white"
                  />
                </div>
                <div>
                  <label htmlFor="ht-checkout-time" className="mb-1 block text-slate-500">
                    Check-Out Time
                  </label>
                  <input
                    id="ht-checkout-time"
                    type="text"
                    value={selectedHotel.hotelDetails.checkOutTime}
                    onChange={(e) =>
                      updateHotelProfile(selectedHotel.id, {
                        checkInTime: selectedHotel.hotelDetails!.checkInTime,
                        checkOutTime: e.target.value,
                        starRating: selectedHotel.hotelDetails!.starRating,
                      })
                    }
                    className="h-9 w-full rounded-xl border border-slate-200 px-3 dark:border-slate-700 dark:bg-slate-950 dark:text-white"
                  />
                </div>
              </div>
            </section>

            <form
              onSubmit={handleWalkInSubmit}
              className="rounded-2xl border border-slate-200 bg-white p-6 space-y-3 dark:border-slate-800 dark:bg-slate-900"
            >
              <h3 className="font-display text-base font-bold text-slate-900 dark:text-white">
                Log Walk-In Desk Reservation
              </h3>
              <input
                type="text"
                required
                value={walkInGuest}
                onChange={(e) => setWalkInGuest(e.target.value)}
                placeholder="Guest Full Name"
                className="h-9 w-full rounded-xl border border-slate-200 px-3 text-xs dark:border-slate-700 dark:bg-slate-950 dark:text-white"
              />
              <div className="grid grid-cols-2 gap-2">
                <select
                  value={walkInTierId || selectedHotel.hotelDetails.roomCategories[0]?.id}
                  onChange={(e) => setWalkInTierId(e.target.value)}
                  className="h-9 rounded-xl border border-slate-200 px-2.5 text-xs dark:border-slate-700 dark:bg-slate-950 dark:text-white"
                >
                  {selectedHotel.hotelDetails.roomCategories.map((cat) => (
                    <option key={cat.id} value={cat.id}>
                      {cat.name} ({cat.roomsRemaining})
                    </option>
                  ))}
                </select>
                <input
                  type="number"
                  min={1}
                  max={30}
                  value={walkInNights}
                  onChange={(e) => setWalkInNights(Number(e.target.value))}
                  className="h-9 rounded-xl border border-slate-200 px-3 font-mono text-xs tabular-nums dark:border-slate-700 dark:bg-slate-950 dark:text-white"
                />
              </div>
              <button
                type="submit"
                className="w-full rounded-xl bg-[#5B21B6] py-2 text-xs font-semibold text-white hover:bg-[#7C3AED]"
              >
                Check In Guest Now
              </button>
            </form>
          </div>
        </div>
      )}

      {/* Front-Desk Reservation Board */}
      <section className="rounded-2xl border border-slate-200 bg-white p-6 dark:border-slate-800 dark:bg-slate-900">
        <h2 className="font-display text-lg font-bold text-slate-900 dark:text-white mb-4">
          Front-Desk Reservation Board ({hotelBookings.length})
        </h2>

        <div className="overflow-x-auto">
          <table className="w-full min-w-[680px] text-left text-xs tabular-nums">
            <thead className="border-b border-slate-200 text-slate-500 dark:border-slate-800">
              <tr>
                <th className="py-2.5 pr-4">Reference</th>
                <th className="py-2.5 pr-4">Guest & Hotel</th>
                <th className="py-2.5 pr-4">Room Selection</th>
                <th className="py-2.5 pr-4">Stay Dates</th>
                <th className="py-2.5 pr-4">Total (incl. VAT)</th>
                <th className="py-2.5 pr-4">Desk Status</th>
                <th className="py-2.5 text-right">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
              {hotelBookings.map((bk) => (
                <tr key={bk.id}>
                  <td className="py-3 pr-4 font-mono font-bold text-slate-900 dark:text-white">
                    {bk.reference}
                  </td>
                  <td className="py-3 pr-4">
                    <div className="font-semibold text-slate-900 dark:text-white">
                      {bk.guestName || 'Hotel Guest'}
                    </div>
                    <div className="text-slate-500">{bk.listingTitle}</div>
                  </td>
                  <td className="py-3 pr-4 text-slate-600 dark:text-slate-300">{bk.roomSummary}</td>
                  <td className="py-3 pr-4 font-mono text-slate-600 dark:text-slate-300">
                    {bk.checkIn} → {bk.checkOut}
                  </td>
                  <td className="py-3 pr-4 font-mono font-bold text-slate-900 dark:text-white">
                    {formatNaira(bk.totalAmount)}
                  </td>
                  <td className="py-3 pr-4">
                    <div className="font-semibold text-[#059669]">
                      {bk.stayStatus || bk.status}
                    </div>
                    {bk.keyHandedOver ? (
                      <div className="mt-1">
                        <StayCountdownTimer booking={bk} compact />
                      </div>
                    ) : (
                      <div className="text-[11px] text-amber-600 dark:text-amber-400">
                        Awaiting Key Handover
                      </div>
                    )}
                  </td>
                  <td className="py-3 text-right">
                    <div className="flex flex-wrap items-center justify-end gap-1.5">
                      {!bk.keyHandedOver && bk.status !== 'Cancelled' && (
                        <button
                          type="button"
                          onClick={() => void confirmKeyHandover(bk.id)}
                          className="inline-flex items-center gap-1 rounded-lg bg-[#059669] px-2.5 py-1 text-xs font-semibold text-white hover:bg-emerald-700 whitespace-nowrap"
                        >
                          <KeyRound className="h-3 w-3" />
                          Confirm Key Handover & Start Countdown
                        </button>
                      )}
                      {(['Upcoming', 'Checked In', 'Checked Out'] as const).map((st) => (
                        <button
                          key={st}
                          type="button"
                          onClick={() => updateBookingStayStatus(bk.id, st)}
                          className={`rounded-lg border px-2.5 py-1 text-xs font-semibold whitespace-nowrap ${
                            (bk.stayStatus || 'Upcoming') === st
                              ? 'border-[#5B21B6] bg-[#5B21B6] text-white'
                              : 'border-slate-200 text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-200'
                          }`}
                        >
                          {st}
                        </button>
                      ))}
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      {/* Physical & Virtual Hotel Inspections */}
      <section className="rounded-2xl border border-slate-200 bg-white p-6 dark:border-slate-800 dark:bg-slate-900">
        <h2 className="font-display text-lg font-bold text-slate-900 dark:text-white mb-4">
          Physical &amp; Virtual Hotel Inspection Appointments ({hotelInspections.length})
        </h2>
        {hotelInspections.length === 0 ? (
          <p className="text-xs text-slate-500 dark:text-slate-400">
            No scheduled hotel inspections yet. Guests can book suite or conference hall inspections from any verified hotel card.
          </p>
        ) : (
          <div className="divide-y divide-slate-100 dark:divide-slate-800">
            {hotelInspections.map((insp) => (
              <div
                key={insp.id}
                className="flex flex-col justify-between gap-3 py-3.5 sm:flex-row sm:items-center"
              >
                <div className="text-xs">
                  <div className="font-bold text-slate-900 dark:text-white">
                    {insp.listingTitle}
                    {insp.reference ? ` · ${insp.reference}` : ''}
                  </div>
                  <div className="mt-0.5 text-slate-500 tabular-nums dark:text-slate-400">
                    {insp.visitorName} ({insp.visitorPhone}) · {insp.preferredDate} at{' '}
                    {insp.preferredTime} WAT
                  </div>
                  <div className="mt-0.5 text-[11px] font-semibold text-[#5B21B6] dark:text-violet-400">
                    {insp.inspectionMode === 'virtual'
                      ? `Virtual Tour (${insp.virtualPlatform || 'Live Video'})`
                      : 'Physical Concierge Walkthrough'}
                  </div>
                  {insp.notes && (
                    <p className="mt-1 text-slate-600 dark:text-slate-300">{insp.notes}</p>
                  )}
                </div>

                <div className="flex flex-wrap items-center gap-2 shrink-0">
                  <span className="text-xs font-semibold text-[#059669]">{insp.status}</span>
                  {insp.status === 'Scheduled' && (
                    <>
                      <button
                        type="button"
                        onClick={() => updateInspectionStatus(insp.id, 'Completed')}
                        className="rounded-lg border border-emerald-200 bg-emerald-50 px-2.5 py-1 text-xs font-semibold text-[#059669]"
                      >
                        Mark Completed
                      </button>
                      <button
                        type="button"
                        onClick={() => updateInspectionStatus(insp.id, 'Cancelled')}
                        className="rounded-lg border border-slate-200 px-2.5 py-1 text-xs font-semibold text-slate-600 dark:border-slate-700 dark:text-slate-300"
                      >
                        Cancel
                      </button>
                    </>
                  )}
                </div>
              </div>
            ))}
          </div>
        )}
      </section>

      {/* Hotel Suite & Facilities Photo Uploader */}
      <ListingImageUploader
        sector="hotels"
        title="Hotel Rooms, Lobby & Facilities Photo Upload"
        description="Upload Standard, Deluxe, Executive Suite, pool, and conference hall images. AYSMART Admin verifies all images before publishing live."
      />
      <EditListingModal listing={editingListing} onClose={() => setEditingListing(null)} />
      </div>
    </PartnerAccessGate>
  );
};
