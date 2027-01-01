import React, { useEffect, useMemo, useState } from 'react';
import { Calendar, ChevronLeft, ChevronRight, KeyRound, Pencil, Plus } from 'lucide-react';
import { useMarketplace } from '../context/MarketplaceContext';
import { calculateStayCheckout, formatNaira, isListingOwnedByUser } from '../utils/marketplace';
import { Listing } from '../types/marketplace';
import { VerificationBadge } from '../components/VerificationBadge';
import { ListingImageUploader } from '../components/ListingImageUploader';
import { PartnerAccessGate } from '../components/PartnerAccessGate';
import { StayCountdownTimer } from '../components/StayCountdownTimer';
import { EditListingModal } from '../components/EditListingModal';

const MONTH_NAMES = [
  'January',
  'February',
  'March',
  'April',
  'May',
  'June',
  'July',
  'August',
  'September',
  'October',
  'November',
  'December',
];

export const ShortletHostPage: React.FC = () => {
  const {
    user,
    activePartner,
    listings,
    bookings,
    toggleShortletBlockedDate,
    updateShortletPricing,
    updateBookingStayStatus,
    confirmKeyHandover,
    openCreateListingModal,
  } = useMarketplace();

  const isAdmin = user.role === 'ADMIN';

  const shortletListings = useMemo(
    () =>
      listings.filter(
        (l) =>
          l.sector === 'shortlets' &&
          isListingOwnedByUser(l, user.id, activePartner.id, isAdmin)
      ),
    [listings, user.id, activePartner.id, isAdmin]
  );

  const shortletIds = useMemo(() => new Set(shortletListings.map((s) => s.id)), [shortletListings]);

  const [selectedId, setSelectedId] = useState<string>(shortletListings[0]?.id || '');
  const [editingListing, setEditingListing] = useState<Listing | null>(null);
  const selectedListing =
    shortletListings.find((l) => l.id === selectedId) || shortletListings[0];

  // Calendar month/year state (defaults to Nov 2026 to match seed data)
  const [calYear, setCalYear] = useState(2026);
  const [calMonth, setCalMonth] = useState(10); // 0-indexed: 10 = November

  // Pricing editor state
  const [dailyRate, setDailyRate] = useState(selectedListing?.shortletDetails?.dailyRate || 55_000);
  const [weekendRate, setWeekendRate] = useState(
    selectedListing?.shortletDetails?.weekendRate || 65_000
  );
  const [cautionDeposit, setCautionDeposit] = useState(
    selectedListing?.shortletDetails?.cautionDeposit || 30_000
  );
  const [seasonalPct, setSeasonalPct] = useState(
    selectedListing?.shortletDetails?.seasonalMultiplierPct || 0
  );
  const [maxGuests, setMaxGuests] = useState(
    selectedListing?.shortletDetails?.maxGuests || selectedListing?.maxGuests || 4
  );
  const [amenitiesText, setAmenitiesText] = useState(
    (selectedListing?.shortletDetails?.amenities || selectedListing?.amenities || []).join(', ')
  );

  useEffect(() => {
    if (selectedListing?.shortletDetails) {
      setDailyRate(selectedListing.shortletDetails.dailyRate);
      setWeekendRate(selectedListing.shortletDetails.weekendRate);
      setCautionDeposit(selectedListing.shortletDetails.cautionDeposit);
      setSeasonalPct(selectedListing.shortletDetails.seasonalMultiplierPct || 0);
      setMaxGuests(selectedListing.shortletDetails.maxGuests || selectedListing.maxGuests || 4);
      setAmenitiesText(
        (selectedListing.shortletDetails.amenities || selectedListing.amenities || []).join(', ')
      );
    }
  }, [selectedListing]);

  const shortletBookings = useMemo(
    () =>
      bookings.filter(
        (b) =>
          b.sector === 'shortlets' &&
          (isAdmin || b.hostId === user.id || shortletIds.has(b.listingId))
      ),
    [bookings, isAdmin, user.id, shortletIds]
  );

  const effectiveDaily = Math.round(dailyRate * (1 + seasonalPct / 100));
  const effectiveWeekend = Math.round(weekendRate * (1 + seasonalPct / 100));

  const previewStay = useMemo(
    () =>
      calculateStayCheckout(
        '2026-12-18',
        '2026-12-21',
        effectiveDaily,
        effectiveWeekend,
        cautionDeposit,
        selectedListing?.shortletDetails?.blockedDates || []
      ),
    [effectiveDaily, effectiveWeekend, cautionDeposit, selectedListing]
  );

  const calendarDays = useMemo(() => {
    const firstDay = new Date(Date.UTC(calYear, calMonth, 1));
    const startWeekday = firstDay.getUTCDay(); // 0=Sun
    const daysInMonth = new Date(Date.UTC(calYear, calMonth + 1, 0)).getUTCDate();
    const cells: (string | null)[] = [];
    for (let i = 0; i < startWeekday; i++) cells.push(null);
    for (let d = 1; d <= daysInMonth; d++) {
      const mm = String(calMonth + 1).padStart(2, '0');
      const dd = String(d).padStart(2, '0');
      cells.push(`${calYear}-${mm}-${dd}`);
    }
    return cells;
  }, [calYear, calMonth]);

  const bookedDatesForListing = useMemo(() => {
    const set = new Set<string>();
    if (!selectedListing) return set;
    for (const bk of shortletBookings) {
      if (bk.listingId !== selectedListing.id || bk.status === 'Cancelled') continue;
      if (bk.checkIn && bk.checkOut) {
        const start = new Date(`${bk.checkIn}T00:00:00Z`);
        const end = new Date(`${bk.checkOut}T00:00:00Z`);
        for (let t = start.getTime(); t < end.getTime(); t += 86400000) {
          set.add(new Date(t).toISOString().slice(0, 10));
        }
      }
    }
    for (const range of selectedListing.bookedDateRanges || []) {
      const start = new Date(`${range.checkIn}T00:00:00Z`);
      const end = new Date(`${range.checkOut}T00:00:00Z`);
      for (let t = start.getTime(); t < end.getTime(); t += 86400000) {
        set.add(new Date(t).toISOString().slice(0, 10));
      }
    }
    return set;
  }, [shortletBookings, selectedListing]);

  const shiftMonth = (delta: number) => {
    const d = new Date(Date.UTC(calYear, calMonth + delta, 1));
    setCalYear(d.getUTCFullYear());
    setCalMonth(d.getUTCMonth());
  };

  const handleSavePricing = (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedListing) return;
    const parsedAmenities = amenitiesText
      .split(',')
      .map((item) => item.trim())
      .filter(Boolean);
    updateShortletPricing(selectedListing.id, {
      dailyRate: Math.max(5000, Number(dailyRate) || 5000),
      weekendRate: Math.max(5000, Number(weekendRate) || 5000),
      cautionDeposit: Math.max(0, Number(cautionDeposit) || 0),
      seasonalMultiplierPct: Number(seasonalPct) || 0,
      maxGuests: Math.max(1, Number(maxGuests) || 2),
      amenities: parsedAmenities,
    });
  };

  return (
    <PartnerAccessGate
      portalName="Shortlet Host Suite"
      portalSummary="Manage serviced apartment calendars, dynamic weekend/seasonal rates, guest check-ins, and interior galleries."
    >
      <div className="mx-auto max-w-7xl space-y-8 px-4 py-6 sm:px-6">
      <div className="flex flex-col justify-between gap-4 border-b border-slate-200 pb-5 sm:flex-row sm:items-end dark:border-slate-800">
        <div>
          <p className="text-xs font-semibold text-[#5B21B6] dark:text-violet-400">
            Shortlet Host Suite
          </p>
          <h1 className="mt-1 font-display text-2xl font-extrabold text-slate-900 dark:text-white">
            Availability Calendar, Dynamic Pricing & Guest Check-In
          </h1>
          <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">
            Click dates to block or unblock nights, apply weekend or seasonal pricing overrides, and manage guest check-in/out.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          {selectedListing && (
            <button
              type="button"
              onClick={() => setEditingListing(selectedListing)}
              className="inline-flex h-10 items-center gap-2 rounded-xl border border-slate-200 bg-white px-4 text-xs font-semibold text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200 whitespace-nowrap"
            >
              <Pencil className="h-3.5 w-3.5" />
              <span>Edit Selected Apartment</span>
            </button>
          )}
          <button
            type="button"
            onClick={() => openCreateListingModal('shortlets')}
            className="inline-flex h-10 items-center gap-2 rounded-xl bg-[#5B21B6] px-4 text-xs font-semibold text-white hover:bg-[#7C3AED] whitespace-nowrap shrink-0"
          >
            <Plus className="h-4 w-4" />
            <span>Add Shortlet Apartment</span>
          </button>
        </div>
      </div>

      {/* Apartment Selector Strip */}
      {shortletListings.length === 0 ? (
        <div className="rounded-2xl border border-slate-200 bg-white p-8 text-center space-y-3 dark:border-slate-800 dark:bg-slate-900">
          <p className="text-sm font-semibold text-slate-800 dark:text-slate-200">
            No shortlet apartments uploaded to your host account yet.
          </p>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            Upload your serviced apartment (5+ photos) to publish to the Shortlets marketplace and manage calendars.
          </p>
          <button
            type="button"
            onClick={() => openCreateListingModal('shortlets')}
            className="inline-flex items-center gap-1.5 rounded-xl bg-[#5B21B6] px-4 py-2 text-xs font-semibold text-white hover:bg-[#7C3AED]"
          >
            <Plus className="h-3.5 w-3.5" />
            <span>Add Your First Shortlet</span>
          </button>
        </div>
      ) : (
      <div className="grid gap-3 sm:grid-cols-3">
        {shortletListings.map((item) => {
          const active = selectedListing?.id === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => setSelectedId(item.id)}
              className={`rounded-2xl border p-4 text-left transition-colors ${
                active
                  ? 'border-[#5B21B6] bg-violet-50/70 dark:border-violet-500 dark:bg-violet-950/30'
                  : 'border-slate-200 bg-white hover:bg-slate-50 dark:border-slate-800 dark:bg-slate-900'
              }`}
            >
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-medium text-slate-500 dark:text-slate-400">
                  {item.location.neighbourhood}, {item.location.city}
                </span>
                <VerificationBadge status={item.verificationStatus} />
              </div>
              <div className="mt-1.5 truncate text-sm font-bold text-slate-900 dark:text-white">
                {item.title}
              </div>
              <div className="mt-1 font-mono text-xs font-bold text-[#5B21B6] tabular-nums dark:text-violet-400">
                {formatNaira(item.shortletDetails?.dailyRate || item.price)} / night
              </div>
              <div className="mt-1.5 flex items-center justify-between text-[11px] text-slate-500">
                <span>Status: {item.status || item.verificationStatus}</span>
                <span className={item.images.length >= 5 ? 'font-semibold text-[#059669]' : 'font-semibold text-amber-600'}>
                  {item.images.length}/5+ photos
                </span>
              </div>
            </button>
          );
        })}
      </div>
      )}

      {selectedListing && selectedListing.shortletDetails && (
        <div className="grid gap-6 lg:grid-cols-12">
          {/* Interactive Monthly Availability Calendar */}
          <section className="rounded-2xl border border-slate-200 bg-white p-6 lg:col-span-7 dark:border-slate-800 dark:bg-slate-900">
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 pb-4 dark:border-slate-800">
              <div className="flex items-center gap-2">
                <Calendar className="h-4 w-4 text-[#5B21B6] dark:text-violet-400" />
                <h2 className="font-display text-lg font-bold text-slate-900 dark:text-white">
                  {MONTH_NAMES[calMonth]} {calYear} Availability
                </h2>
              </div>

              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => shiftMonth(-1)}
                  aria-label="Previous month"
                  className="flex h-8 w-8 items-center justify-center rounded-lg border border-slate-200 hover:bg-slate-50 dark:border-slate-700"
                >
                  <ChevronLeft className="h-4 w-4" />
                </button>
                <button
                  type="button"
                  onClick={() => shiftMonth(1)}
                  aria-label="Next month"
                  className="flex h-8 w-8 items-center justify-center rounded-lg border border-slate-200 hover:bg-slate-50 dark:border-slate-700"
                >
                  <ChevronRight className="h-4 w-4" />
                </button>
              </div>
            </div>

            <p className="mt-3 text-xs text-slate-500 dark:text-slate-400">
              Click any open date to toggle host block status. Blocked dates:{' '}
              <span className="font-mono font-bold text-slate-900 dark:text-white">
                {selectedListing.shortletDetails.blockedDates.length}
              </span>
            </p>

            {/* Weekday headers */}
            <div className="mt-4 grid grid-cols-7 gap-1.5 text-center text-[11px] font-semibold text-slate-500">
              {['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'].map((d) => (
                <div key={d} className="py-1">
                  {d}
                </div>
              ))}
            </div>

            {/* Day Grid */}
            <div className="grid grid-cols-7 gap-1.5">
              {calendarDays.map((iso, idx) => {
                if (!iso) return <div key={`empty-${idx}`} className="h-12" />;
                const dayNum = Number(iso.slice(-2));
                const isBlocked = selectedListing.shortletDetails!.blockedDates.includes(iso);
                const isBooked = bookedDatesForListing.has(iso);
                return (
                  <button
                    key={iso}
                    type="button"
                    onClick={() => toggleShortletBlockedDate(selectedListing.id, iso)}
                    className={`flex h-12 flex-col items-center justify-center rounded-xl border text-xs font-semibold tabular-nums transition-colors ${
                      isBooked
                        ? 'border-emerald-300 bg-emerald-50 text-[#059669] dark:border-emerald-900 dark:bg-emerald-950/40'
                        : isBlocked
                        ? 'border-red-300 bg-red-50 text-red-700 line-through dark:border-red-900 dark:bg-red-950/40 dark:text-red-400'
                        : 'border-slate-200 bg-white text-slate-800 hover:border-[#5B21B6] hover:bg-violet-50/50 dark:border-slate-800 dark:bg-slate-950 dark:text-slate-200'
                    }`}
                  >
                    <span>{dayNum}</span>
                    <span className="text-[10px] font-normal">
                      {isBooked ? 'Booked' : isBlocked ? 'Blocked' : 'Open'}
                    </span>
                  </button>
                );
              })}
            </div>

            {/* Legend */}
            <div className="mt-4 flex flex-wrap items-center gap-4 border-t border-slate-100 pt-3 text-xs text-slate-600 dark:border-slate-800 dark:text-slate-400">
              <span>Open = Available for booking</span>
              <span aria-hidden="true">·</span>
              <span className="font-semibold text-red-600">Blocked = Host Hold</span>
              <span aria-hidden="true">·</span>
              <span className="font-semibold text-[#059669]">Booked = Confirmed Guest Stay</span>
            </div>
          </section>

          {/* Dynamic Pricing & Seasonal Override Panel */}
          <section className="rounded-2xl border border-slate-200 bg-white p-6 lg:col-span-5 dark:border-slate-800 dark:bg-slate-900">
            <form onSubmit={handleSavePricing} className="space-y-4">
              <div className="flex items-center gap-2 border-b border-slate-100 pb-3 dark:border-slate-800">
                <KeyRound className="h-4 w-4 text-[#5B21B6] dark:text-violet-400" />
                <h2 className="font-display text-base font-bold text-slate-900 dark:text-white">
                  Weekend & Seasonal Pricing Overrides
                </h2>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label
                    htmlFor="sl-daily-rate"
                    className="mb-1 block text-xs font-semibold text-slate-700 dark:text-slate-300"
                  >
                    Weekday Rate (₦)
                  </label>
                  <input
                    id="sl-daily-rate"
                    type="number"
                    min={5000}
                    value={dailyRate}
                    onChange={(e) => setDailyRate(Number(e.target.value))}
                    className="h-10 w-full rounded-xl border border-slate-200 px-3 font-mono text-sm tabular-nums dark:border-slate-700 dark:bg-slate-950 dark:text-white"
                  />
                </div>
                <div>
                  <label
                    htmlFor="sl-weekend-rate"
                    className="mb-1 block text-xs font-semibold text-slate-700 dark:text-slate-300"
                  >
                    Fri/Sat Weekend Rate (₦)
                  </label>
                  <input
                    id="sl-weekend-rate"
                    type="number"
                    min={5000}
                    value={weekendRate}
                    onChange={(e) => setWeekendRate(Number(e.target.value))}
                    className="h-10 w-full rounded-xl border border-slate-200 px-3 font-mono text-sm tabular-nums dark:border-slate-700 dark:bg-slate-950 dark:text-white"
                  />
                </div>
                <div>
                  <label
                    htmlFor="sl-caution"
                    className="mb-1 block text-xs font-semibold text-slate-700 dark:text-slate-300"
                  >
                    Caution Deposit (₦)
                  </label>
                  <input
                    id="sl-caution"
                    type="number"
                    min={0}
                    value={cautionDeposit}
                    onChange={(e) => setCautionDeposit(Number(e.target.value))}
                    className="h-10 w-full rounded-xl border border-slate-200 px-3 font-mono text-sm tabular-nums dark:border-slate-700 dark:bg-slate-950 dark:text-white"
                  />
                </div>
                <div>
                  <label
                    htmlFor="sl-seasonal"
                    className="mb-1 block text-xs font-semibold text-slate-700 dark:text-slate-300"
                  >
                    Detty December Surge (%)
                  </label>
                  <input
                    id="sl-seasonal"
                    type="number"
                    min={-30}
                    max={150}
                    value={seasonalPct}
                    onChange={(e) => setSeasonalPct(Number(e.target.value))}
                    className="h-10 w-full rounded-xl border border-slate-200 px-3 font-mono text-sm tabular-nums dark:border-slate-700 dark:bg-slate-950 dark:text-white"
                  />
                </div>
                <div>
                  <label
                    htmlFor="sl-maxguests"
                    className="mb-1 block text-xs font-semibold text-slate-700 dark:text-slate-300"
                  >
                    Max Guests
                  </label>
                  <input
                    id="sl-maxguests"
                    type="number"
                    min={1}
                    max={16}
                    value={maxGuests}
                    onChange={(e) => setMaxGuests(Number(e.target.value))}
                    className="h-10 w-full rounded-xl border border-slate-200 px-3 font-mono text-sm tabular-nums dark:border-slate-700 dark:bg-slate-950 dark:text-white"
                  />
                </div>
                <div>
                  <label
                    htmlFor="sl-amenities"
                    className="mb-1 block text-xs font-semibold text-slate-700 dark:text-slate-300"
                  >
                    Amenities (comma separated)
                  </label>
                  <input
                    id="sl-amenities"
                    type="text"
                    value={amenitiesText}
                    onChange={(e) => setAmenitiesText(e.target.value)}
                    className="h-10 w-full rounded-xl border border-slate-200 px-3 text-xs dark:border-slate-700 dark:bg-slate-950 dark:text-white"
                  />
                </div>
              </div>

              <div className="rounded-xl border border-slate-200 bg-slate-50 p-4 text-xs tabular-nums dark:border-slate-800 dark:bg-slate-950">
                <div className="font-semibold text-slate-800 dark:text-slate-200 mb-2">
                  3-Night Weekend Rate Estimate
                </div>
                <div className="space-y-1.5">
                  <div className="flex justify-between">
                    <span className="text-slate-500">Effective Weekday / Weekend</span>
                    <span className="font-mono font-semibold text-slate-900 dark:text-white">
                      {formatNaira(effectiveDaily)} / {formatNaira(effectiveWeekend)}
                    </span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-slate-500">Accommodation (3 nights)</span>
                    <span className="font-mono font-semibold">
                      {formatNaira(previewStay.accommodationTotal)}
                    </span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-slate-500">Caution + 4% Service Fee</span>
                    <span className="font-mono font-semibold">
                      {formatNaira(previewStay.cautionDeposit + previewStay.serviceFee)}
                    </span>
                  </div>
                  <div className="flex justify-between border-t border-slate-200 pt-1.5 text-sm font-extrabold text-[#5B21B6] dark:border-slate-800 dark:text-violet-400">
                    <span>Guest Checkout Total</span>
                    <span className="font-mono">{formatNaira(previewStay.grandTotal)}</span>
                  </div>
                </div>
              </div>

              <button
                type="submit"
                className="w-full rounded-xl bg-[#5B21B6] py-2.5 text-xs font-semibold text-white hover:bg-[#7C3AED]"
              >
                Save Rates & Seasonal Override
              </button>
            </form>
          </section>
        </div>
      )}

      {/* Guest Check-In / Check-Out Status Controls */}
      <section className="rounded-2xl border border-slate-200 bg-white p-6 dark:border-slate-800 dark:bg-slate-900">
        <h2 className="font-display text-lg font-bold text-slate-900 dark:text-white mb-4">
          Shortlet Guest Check-In / Check-Out Controls ({shortletBookings.length})
        </h2>

        <div className="overflow-x-auto">
          <table className="w-full min-w-[680px] text-left text-xs tabular-nums">
            <thead className="border-b border-slate-200 text-slate-500 dark:border-slate-800">
              <tr>
                <th className="py-2.5 pr-4">Reference</th>
                <th className="py-2.5 pr-4">Apartment & Guest</th>
                <th className="py-2.5 pr-4">Stay Dates</th>
                <th className="py-2.5 pr-4">Payout Total</th>
                <th className="py-2.5 pr-4">Stay Status</th>
                <th className="py-2.5 text-right">Controls</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
              {shortletBookings.map((bk) => (
                <tr key={bk.id}>
                  <td className="py-3 pr-4 font-mono font-bold text-slate-900 dark:text-white">
                    {bk.reference}
                  </td>
                  <td className="py-3 pr-4">
                    <div className="font-semibold text-slate-900 dark:text-white">
                      {bk.listingTitle}
                    </div>
                    <div className="text-slate-500">
                      {bk.guestName || 'Guest'} · {bk.guests || 2} guest(s)
                    </div>
                  </td>
                  <td className="py-3 pr-4 font-mono text-slate-600 dark:text-slate-300">
                    {bk.checkIn} → {bk.checkOut}
                  </td>
                  <td className="py-3 pr-4 font-mono font-bold text-slate-900 dark:text-white">
                    {formatNaira(bk.totalAmount)}
                  </td>
                  <td className="py-3 pr-4">
                    <div className="font-semibold text-[#059669]">
                      {bk.stayStatus || 'Upcoming'}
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

      {/* Shortlet Photo Uploader & Pre-Live Admin Verification */}
      <ListingImageUploader
        sector="shortlets"
        title="Shortlet Apartment & Interior Photo Upload"
        description="Upload living lounge, bedroom, kitchen, and balcony photos. Admin verifies newly uploaded shortlet photos before going live."
      />
      <EditListingModal listing={editingListing} onClose={() => setEditingListing(null)} />
      </div>
    </PartnerAccessGate>
  );
};
