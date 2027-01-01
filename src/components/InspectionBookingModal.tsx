import React, { useEffect, useMemo, useState } from 'react';
import {
  Calendar,
  Check,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Clock,
  Copy,
  ExternalLink,
  MapPin,
  MessageSquare,
  ShieldAlert,
  ShieldCheck,
  Video,
  X,
} from 'lucide-react';
import {
  InspectionMode,
  InspectionRequest,
  Listing,
  VirtualInspectionPlatform,
} from '../types/marketplace';
import { isListingApprovedPublic, useMarketplace } from '../context/MarketplaceContext';
import {
  buildVirtualMeetingChannel,
  generateInspectionReference,
  getAvailableInspectionSlots,
  getBookedSlotCountsByDate,
  getDefaultNextInspectionDate,
  getInspectionCalendarMonth,
  toLocalIsoDate,
} from '../utils/marketplace';
import { createWorkspaceCalendarEvent } from '../services/googleWorkspace';
import { InspectionLocationProof } from './InspectionLocationProof';

interface InspectionBookingModalProps {
  listing: Listing | null;
  isOpen: boolean;
  onClose: () => void;
  defaultMode?: InspectionMode;
}

const WEEKDAY_LABELS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
const VIRTUAL_PLATFORMS: VirtualInspectionPlatform[] = [
  'Google Meet',
  'WhatsApp Video',
  'Zoom',
];

function formatReadableDate(isoDate: string): string {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(isoDate)) return isoDate;
  const [y, m, d] = isoDate.split('-').map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d));
  return dt.toLocaleDateString('en-NG', {
    weekday: 'short',
    month: 'short',
    day: 'numeric',
    year: 'numeric',
    timeZone: 'UTC',
  });
}

export const InspectionBookingModal: React.FC<InspectionBookingModalProps> = ({
  listing,
  isOpen,
  onClose,
  defaultMode = 'physical',
}) => {
  const {
    inspections,
    addInspection,
    user,
    openAuthModal,
    workspaceToken,
    connectGoogleWorkspace,
    openChatForListing,
    navigate,
    showToast,
  } = useMarketplace();

  const todayIso = useMemo(() => toLocalIsoDate(new Date()), []);
  const defaultNextDate = useMemo(() => getDefaultNextInspectionDate(new Date()), []);

  const [mode, setMode] = useState<InspectionMode>(defaultMode);
  const [virtualPlatform, setVirtualPlatform] =
    useState<VirtualInspectionPlatform>('Google Meet');
  const [selectedDate, setSelectedDate] = useState<string>(defaultNextDate);
  const [selectedTime, setSelectedTime] = useState<string>('10:30');
  const [viewMonth, setViewMonth] = useState<{ year: number; month: number }>(() => {
    const [y, m] = defaultNextDate.split('-').map(Number);
    return { year: y, month: m - 1 };
  });

  const [visitorName, setVisitorName] = useState(user.fullName || user.name || '');
  const [visitorPhone, setVisitorPhone] = useState(user.phone || '');
  const [visitorEmail, setVisitorEmail] = useState(user.email || '');
  const [notes, setNotes] = useState('');
  const [syncToCalendar, setSyncToCalendar] = useState(true);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [isCalendarSyncing, setIsCalendarSyncing] = useState(false);
  const [copiedLink, setCopiedLink] = useState(false);
  const [confirmedInspection, setConfirmedInspection] =
    useState<InspectionRequest | null>(null);

  // Sync defaults when opening for a listing
  useEffect(() => {
    if (!isOpen || !listing) return;
    setMode(defaultMode);
    setConfirmedInspection(null);
    setNotes('');
    setCopiedLink(false);
    setSelectedDate(defaultNextDate);
    const [y, m] = defaultNextDate.split('-').map(Number);
    setViewMonth({ year: y, month: m - 1 });
  }, [isOpen, listing?.id, defaultMode, defaultNextDate]);

  // Keep user profile fields hydrated when user logs in while modal is open
  useEffect(() => {
    if (!isOpen) return;
    if (user.isAuthenticated) {
      setVisitorName((prev) => prev || user.fullName || user.name || '');
      setVisitorPhone((prev) => prev || user.phone || '');
      setVisitorEmail((prev) => prev || user.email || '');
    }
  }, [isOpen, user.isAuthenticated, user.fullName, user.name, user.phone, user.email]);

  useEffect(() => {
    if (!isOpen) return;
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [isOpen, onClose]);

  const bookedCountsByDate = useMemo(
    () => (listing ? getBookedSlotCountsByDate(listing.id, inspections) : {}),
    [listing, inspections]
  );

  const calendarDays = useMemo(
    () =>
      getInspectionCalendarMonth(
        viewMonth.year,
        viewMonth.month,
        todayIso,
        bookedCountsByDate
      ),
    [viewMonth.year, viewMonth.month, todayIso, bookedCountsByDate]
  );

  const timeSlots = useMemo(
    () =>
      listing
        ? getAvailableInspectionSlots(listing.id, selectedDate, inspections)
        : [],
    [listing, selectedDate, inspections]
  );

  // Auto-select first open slot when date changes or current slot becomes unavailable
  useEffect(() => {
    if (!timeSlots.length) return;
    const currentOpen = timeSlots.find((s) => s.time === selectedTime && s.available);
    if (!currentOpen) {
      const firstOpen = timeSlots.find((s) => s.available);
      setSelectedTime(firstOpen ? firstOpen.time : '');
    }
  }, [timeSlots, selectedTime]);

  if (!isOpen || !listing) return null;

  const isApproved = isListingApprovedPublic(listing);
  const sectorLabel =
    listing.sector === 'hotels'
      ? `${listing.hotelDetails?.starRating || 4}-Star Verified Hotel`
      : listing.sector === 'properties'
        ? listing.propertyDetails?.propertyType || 'Verified Property'
        : `${listing.sector.charAt(0).toUpperCase()}${listing.sector.slice(1)}`;

  const [todayYear, todayMonth] = todayIso.split('-').map(Number);
  const canGoPrevMonth =
    viewMonth.year > todayYear ||
    (viewMonth.year === todayYear && viewMonth.month > todayMonth - 1);

  const monthTitle = new Date(Date.UTC(viewMonth.year, viewMonth.month, 1)).toLocaleDateString(
    'en-NG',
    { month: 'long', year: 'numeric', timeZone: 'UTC' }
  );

  const shiftMonth = (delta: number) => {
    const next = new Date(Date.UTC(viewMonth.year, viewMonth.month + delta, 1));
    setViewMonth({ year: next.getUTCFullYear(), month: next.getUTCMonth() });
  };

  const handleConfirmInspection = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!isApproved) {
      showToast('Inspections are available once listing verification is complete.', 'info');
      return;
    }
    if (!user.isAuthenticated) {
      showToast('Sign in or create an account to confirm your inspection slot.', 'info');
      openAuthModal();
      return;
    }
    if (!selectedDate || !selectedTime) {
      showToast('Select an available date and time slot on the calendar.', 'error');
      return;
    }

    const chosenSlot = timeSlots.find((s) => s.time === selectedTime && s.available);
    if (!chosenSlot) {
      showToast('That time slot was just reserved. Please pick another open slot.', 'error');
      return;
    }

    setIsSubmitting(true);
    const reference = generateInspectionReference(listing.sector);
    const virtualChannel =
      mode === 'virtual'
        ? buildVirtualMeetingChannel(virtualPlatform, reference, listing.partner.whatsapp)
        : null;

    let calendarEventId: string | undefined;
    if (syncToCalendar && workspaceToken) {
      try {
        const startDt = new Date(`${selectedDate}T${selectedTime}:00+01:00`);
        const endDt = new Date(startDt.getTime() + 45 * 60 * 1000);
        const modeText =
          mode === 'virtual'
            ? `Virtual Live Walkthrough (${virtualPlatform})`
            : 'Physical On-Site Inspection';
        const event = await createWorkspaceCalendarEvent(workspaceToken, {
          summary: `SMART ASSETZ ${modeText}: ${listing.title}`,
          location:
            mode === 'virtual'
              ? virtualChannel?.link || virtualPlatform
              : `${listing.location.address}, ${listing.location.city}`,
          description: `Ref: ${reference}\nMode: ${modeText}\nPartner: ${listing.partner.company} (${listing.partner.name} · ${listing.partner.phone})${virtualChannel ? `\nJoin Link: ${virtualChannel.link}` : ''}\nNotes: ${notes.trim() || 'Property & verification walkthrough'}`,
          startIso: startDt.toISOString(),
          endIso: endDt.toISOString(),
        });
        calendarEventId = event.id;
      } catch (err) {
        showToast(
          err instanceof Error
            ? err.message
            : 'Google Calendar sync skipped; inspection pass saved.',
          'info'
        );
      }
    }

    const created: InspectionRequest = {
      id: `insp-${Date.now()}`,
      reference,
      listingId: listing.id,
      listingTitle: listing.title,
      sector: listing.sector,
      city: listing.location.city,
      listingAddress: `${listing.location.address}, ${listing.location.neighbourhood}`,
      inspectionMode: mode,
      virtualPlatform: mode === 'virtual' ? virtualPlatform : undefined,
      meetingLink: virtualChannel?.link,
      preferredDate: selectedDate,
      preferredTime: selectedTime,
      visitorName: visitorName.trim() || user.fullName || user.name || 'Guest Visitor',
      visitorPhone: visitorPhone.trim() || user.phone || 'Not provided',
      visitorEmail: (visitorEmail || user.email || '').trim() || undefined,
      notes: notes.trim(),
      status: 'Scheduled',
      calendarEventId,
      createdAt: toLocalIsoDate(new Date()),
    };

    addInspection(created);
    setConfirmedInspection(created);
    setIsSubmitting(false);
    showToast(
      calendarEventId
        ? `${mode === 'virtual' ? 'Virtual tour' : 'Physical inspection'} booked & synced to Google Calendar.`
        : `${mode === 'virtual' ? 'Virtual tour' : 'Physical inspection'} confirmed! Ref: ${reference}`
    );
  };

  const handleManualGoogleCalendarSync = async () => {
    if (!confirmedInspection) return;
    setIsCalendarSyncing(true);
    try {
      const token = workspaceToken || (await connectGoogleWorkspace());
      if (!token) return;
      const startDt = new Date(
        `${confirmedInspection.preferredDate}T${confirmedInspection.preferredTime}:00+01:00`
      );
      const endDt = new Date(startDt.getTime() + 45 * 60 * 1000);
      const isVirtual = confirmedInspection.inspectionMode === 'virtual';
      const event = await createWorkspaceCalendarEvent(token, {
        summary: `SMART ASSETZ ${isVirtual ? 'Virtual Tour' : 'Physical Inspection'}: ${listing.title}`,
        location: isVirtual
          ? confirmedInspection.meetingLink || confirmedInspection.virtualPlatform || 'Online'
          : `${listing.location.address}, ${listing.location.city}`,
        description: `Ref: ${confirmedInspection.reference || confirmedInspection.id}\nHost: ${listing.partner.company} (${listing.partner.phone})\nNotes: ${confirmedInspection.notes || 'Inspection appointment'}`,
        startIso: startDt.toISOString(),
        endIso: endDt.toISOString(),
      });
      setConfirmedInspection({ ...confirmedInspection, calendarEventId: event.id });
      showToast('Inspection added to your Google Calendar.');
    } catch (err) {
      showToast(
        err instanceof Error ? err.message : 'Unable to sync with Google Calendar.',
        'error'
      );
    } finally {
      setIsCalendarSyncing(false);
    }
  };

  const handleCopyVirtualLink = async () => {
    if (!confirmedInspection?.meetingLink) return;
    try {
      await navigator.clipboard.writeText(confirmedInspection.meetingLink);
      setCopiedLink(true);
      window.setTimeout(() => setCopiedLink(false), 2000);
    } catch {
      showToast('Copy failed; select the link directly.', 'info');
    }
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="inspection-calendar-modal-title"
      className="fixed inset-0 z-50 flex items-end justify-center bg-slate-950/65 p-0 backdrop-blur-xs sm:items-center sm:p-4"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="flex max-h-[92vh] w-full max-w-3xl flex-col overflow-hidden rounded-t-2xl border border-slate-200 bg-white shadow-2xl sm:rounded-2xl dark:border-slate-800 dark:bg-slate-900">
        {/* Modal Header */}
        <div className="flex items-start justify-between gap-3 border-b border-slate-200 px-4 py-4 sm:px-6 dark:border-slate-800">
          <div className="flex min-w-0 items-center gap-3">
            {listing.images[0] && (
              <img
                src={listing.images[0]}
                alt={listing.title}
                referrerPolicy="no-referrer"
                className="h-12 w-14 shrink-0 rounded-xl object-cover bg-slate-100 dark:bg-slate-800"
              />
            )}
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-2 text-[11px] font-semibold">
                {isApproved ? (
                  <span className="inline-flex items-center gap-1 text-[#059669]">
                    <ShieldCheck className="h-3.5 w-3.5" />
                    Verified Listing
                  </span>
                ) : (
                  <span className="inline-flex items-center gap-1 text-amber-600 dark:text-amber-400">
                    <ShieldAlert className="h-3.5 w-3.5" />
                    Verification Pending
                  </span>
                )}
                <span className="text-slate-400" aria-hidden="true">
                  ·
                </span>
                <span className="text-slate-600 dark:text-slate-300">{sectorLabel}</span>
                <span className="text-slate-400" aria-hidden="true">
                  ·
                </span>
                <span className="text-slate-600 dark:text-slate-300">{listing.location.city}</span>
              </div>
              <h2
                id="inspection-calendar-modal-title"
                className="mt-0.5 truncate font-display text-base sm:text-lg font-extrabold text-slate-900 dark:text-white"
              >
                {confirmedInspection
                  ? 'Inspection Appointment Confirmed'
                  : 'Book Physical or Virtual Inspection'}
              </h2>
              <p className="truncate text-xs text-slate-500 dark:text-slate-400">
                {listing.title}
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Close inspection booking modal"
            className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-slate-200 text-slate-500 hover:bg-slate-50 hover:text-slate-900 dark:border-slate-700 dark:text-slate-400 dark:hover:bg-slate-800 dark:hover:text-white"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Scrollable Modal Body */}
        <div className="overflow-y-auto px-4 py-5 sm:px-6">
          {!isApproved ? (
            <div className="rounded-2xl border border-amber-200 bg-amber-50 p-5 text-sm dark:border-amber-900/50 dark:bg-amber-950/30">
              <div className="flex items-start gap-3">
                <ShieldAlert className="mt-0.5 h-5 w-5 shrink-0 text-amber-600 dark:text-amber-400" />
                <div>
                  <h3 className="font-display font-bold text-amber-950 dark:text-amber-200">
                    Verification Required Before Scheduling Inspections
                  </h3>
                  <p className="mt-1 text-xs leading-relaxed text-amber-900 dark:text-amber-300">
                    SMART ASSETZ restricts physical and virtual inspection calendar bookings to listings whose GPS address, Street View coordinates, and host KYC have passed review.
                  </p>
                  <button
                    type="button"
                    onClick={() => {
                      onClose();
                      void openChatForListing(listing);
                    }}
                    className="mt-4 inline-flex items-center gap-1.5 rounded-xl bg-amber-700 px-4 py-2 text-xs font-semibold text-white hover:bg-amber-800"
                  >
                    <MessageSquare className="h-3.5 w-3.5" />
                    Ask Host About Verification Status
                  </button>
                </div>
              </div>
            </div>
          ) : confirmedInspection ? (
            /* CONFIRMED INSPECTION PASS */
            <div className="space-y-5">
              <div className="rounded-2xl border border-emerald-200 bg-emerald-50/70 p-5 dark:border-emerald-900/60 dark:bg-emerald-950/30">
                <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
                  <div className="flex items-center gap-3">
                    <CheckCircle2 className="h-9 w-9 shrink-0 text-[#059669]" />
                    <div>
                      <div className="text-xs font-semibold text-emerald-800 dark:text-emerald-300">
                        Inspection Pass Locked
                      </div>
                      <div className="font-mono text-lg font-extrabold text-slate-900 tabular-nums dark:text-white">
                        {confirmedInspection.reference || confirmedInspection.id}
                      </div>
                    </div>
                  </div>
                  <div className="text-xs font-semibold text-[#059669]">
                    Status: {confirmedInspection.status}
                  </div>
                </div>

                <div className="mt-4 grid gap-3 border-t border-emerald-200/80 pt-4 text-xs sm:grid-cols-2 dark:border-emerald-900/60">
                  <div>
                    <div className="text-slate-500 dark:text-slate-400">Date & Time (WAT)</div>
                    <div className="mt-0.5 font-semibold text-slate-900 tabular-nums dark:text-white">
                      {formatReadableDate(confirmedInspection.preferredDate)} ·{' '}
                      {confirmedInspection.preferredTime} WAT
                    </div>
                  </div>
                  <div>
                    <div className="text-slate-500 dark:text-slate-400">Inspection Type</div>
                    <div className="mt-0.5 font-semibold text-slate-900 dark:text-white">
                      {confirmedInspection.inspectionMode === 'virtual'
                        ? `Virtual Live Tour · ${confirmedInspection.virtualPlatform}`
                        : 'Physical On-Site Walkthrough'}
                    </div>
                  </div>
                  <div className="sm:col-span-2">
                    <div className="text-slate-500 dark:text-slate-400">
                      {confirmedInspection.inspectionMode === 'virtual'
                        ? 'Live Walkthrough Channel'
                        : 'Verified Meeting Location'}
                    </div>
                    {confirmedInspection.inspectionMode === 'virtual' &&
                    confirmedInspection.meetingLink ? (
                      <div className="mt-1 flex flex-wrap items-center gap-2">
                        <a
                          href={confirmedInspection.meetingLink}
                          target="_blank"
                          rel="noreferrer"
                          className="inline-flex items-center gap-1.5 font-mono text-xs font-semibold text-[#5B21B6] hover:underline dark:text-violet-400"
                        >
                          <Video className="h-3.5 w-3.5 shrink-0" />
                          <span className="break-all">{confirmedInspection.meetingLink}</span>
                          <ExternalLink className="h-3 w-3 shrink-0" />
                        </a>
                        <button
                          type="button"
                          onClick={handleCopyVirtualLink}
                          className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 py-1 text-[11px] font-semibold text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200"
                        >
                          {copiedLink ? (
                            <>
                              <Check className="h-3 w-3 text-[#059669]" />
                              Copied
                            </>
                          ) : (
                            <>
                              <Copy className="h-3 w-3" />
                              Copy Link
                            </>
                          )}
                        </button>
                      </div>
                    ) : (
                      <div className="mt-0.5 font-semibold text-slate-900 dark:text-white">
                        {listing.location.address}, {listing.location.neighbourhood},{' '}
                        {listing.location.city}
                        <span className="ml-2 font-mono text-[11px] font-normal text-slate-500 tabular-nums">
                          ({listing.location.coordinates.lat.toFixed(4)},{' '}
                          {listing.location.coordinates.lng.toFixed(4)})
                        </span>
                      </div>
                    )}
                  </div>
                </div>
              </div>

              <InspectionLocationProof
                listing={listing}
                heading={
                  confirmedInspection.inspectionMode === 'physical'
                    ? 'On-Site Inspection Pin & Street View'
                    : 'Property Verification Pin & Street View'
                }
                onInspectFullMap={() => {
                  onClose();
                  navigate(
                    `/search?view=map&focus=${encodeURIComponent(listing.id)}&lat=${listing.location.coordinates.lat}&lng=${listing.location.coordinates.lng}`
                  );
                }}
              />

              <div className="flex flex-col justify-between gap-3 rounded-xl border border-slate-200 bg-slate-50 p-4 text-xs sm:flex-row sm:items-center dark:border-slate-800 dark:bg-slate-950">
                <div>
                  <div className="font-bold text-slate-900 dark:text-white">
                    Host Representative: {listing.partner.name}
                  </div>
                  <div className="mt-0.5 text-slate-500 dark:text-slate-400">
                    {listing.partner.company} · {listing.partner.phone}
                  </div>
                </div>
                {confirmedInspection.calendarEventId ? (
                  <span className="inline-flex items-center gap-1.5 font-semibold text-[#059669]">
                    <Calendar className="h-4 w-4" />
                    Synced to Google Calendar
                  </span>
                ) : (
                  <button
                    type="button"
                    disabled={isCalendarSyncing}
                    onClick={handleManualGoogleCalendarSync}
                    className="inline-flex items-center justify-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-xs font-semibold text-slate-800 hover:border-[#5B21B6] dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100"
                  >
                    <Calendar className="h-3.5 w-3.5 text-[#5B21B6] dark:text-violet-400" />
                    {isCalendarSyncing ? 'Syncing...' : 'Add to Google Calendar'}
                  </button>
                )}
              </div>

              <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-3">
                <button
                  type="button"
                  onClick={() => {
                    onClose();
                    void openChatForListing(listing);
                  }}
                  className="inline-flex h-11 items-center justify-center gap-2 rounded-xl border border-slate-200 px-4 text-xs font-semibold text-slate-800 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-200 dark:hover:bg-slate-800"
                >
                  <MessageSquare className="h-4 w-4 text-[#5B21B6] dark:text-violet-400" />
                  Message Host
                </button>
                <button
                  type="button"
                  onClick={() => {
                    onClose();
                    navigate('/account?tab=inspections');
                  }}
                  className="inline-flex h-11 items-center justify-center gap-2 rounded-xl border border-slate-200 px-4 text-xs font-semibold text-slate-800 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-200 dark:hover:bg-slate-800"
                >
                  <Calendar className="h-4 w-4 text-[#059669]" />
                  View Inspections
                </button>
                <button
                  type="button"
                  onClick={onClose}
                  className="inline-flex h-11 items-center justify-center rounded-xl bg-[#5B21B6] px-4 text-xs font-semibold text-white hover:bg-[#7C3AED]"
                >
                  Done
                </button>
              </div>
            </div>
          ) : (
            /* BOOKING FORM + INTERACTIVE CALENDAR */
            <form onSubmit={handleConfirmInspection} className="space-y-5">
              {/* Step 1: Inspection Mode Switch */}
              <div>
                <span className="mb-2 block text-xs font-semibold text-slate-700 dark:text-slate-300">
                  1. Choose Inspection Format
                </span>
                <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                  <button
                    type="button"
                    onClick={() => setMode('physical')}
                    className={`flex items-start gap-3 rounded-xl border p-3.5 text-left transition-colors ${
                      mode === 'physical'
                        ? 'border-[#5B21B6] bg-violet-50/80 dark:border-violet-500 dark:bg-violet-950/40'
                        : 'border-slate-200 bg-white hover:bg-slate-50 dark:border-slate-800 dark:bg-slate-950 dark:hover:bg-slate-800/60'
                    }`}
                  >
                    <div
                      className={`mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-lg ${
                        mode === 'physical'
                          ? 'bg-[#5B21B6] text-white'
                          : 'bg-slate-100 text-slate-700 dark:bg-slate-800 dark:text-slate-300'
                      }`}
                    >
                      <MapPin className="h-4 w-4" />
                    </div>
                    <div className="min-w-0">
                      <div className="text-xs font-bold text-slate-900 dark:text-white">
                        Physical On-Site Visit
                      </div>
                      <p className="mt-0.5 text-[11px] leading-snug text-slate-500 dark:text-slate-400">
                        Meet {listing.partner.name} at {listing.location.address}
                      </p>
                    </div>
                  </button>

                  <button
                    type="button"
                    onClick={() => setMode('virtual')}
                    className={`flex items-start gap-3 rounded-xl border p-3.5 text-left transition-colors ${
                      mode === 'virtual'
                        ? 'border-[#5B21B6] bg-violet-50/80 dark:border-violet-500 dark:bg-violet-950/40'
                        : 'border-slate-200 bg-white hover:bg-slate-50 dark:border-slate-800 dark:bg-slate-950 dark:hover:bg-slate-800/60'
                    }`}
                  >
                    <div
                      className={`mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-lg ${
                        mode === 'virtual'
                          ? 'bg-[#5B21B6] text-white'
                          : 'bg-slate-100 text-slate-700 dark:bg-slate-800 dark:text-slate-300'
                      }`}
                    >
                      <Video className="h-4 w-4" />
                    </div>
                    <div className="min-w-0">
                      <div className="text-xs font-bold text-slate-900 dark:text-white">
                        Virtual Live Walkthrough
                      </div>
                      <p className="mt-0.5 text-[11px] leading-snug text-slate-500 dark:text-slate-400">
                        Real-time video inspection via Google Meet, WhatsApp, or Zoom
                      </p>
                    </div>
                  </button>
                </div>

                {mode === 'virtual' && (
                  <div className="mt-3 rounded-xl border border-slate-200 bg-slate-50 p-3 dark:border-slate-800 dark:bg-slate-950">
                    <span className="mb-2 block text-[11px] font-semibold text-slate-600 dark:text-slate-400">
                      Select Live Video Platform
                    </span>
                    <div className="grid grid-cols-3 gap-2">
                      {VIRTUAL_PLATFORMS.map((platform) => (
                        <button
                          key={platform}
                          type="button"
                          onClick={() => setVirtualPlatform(platform)}
                          className={`h-10 rounded-lg border px-2 text-xs font-semibold transition-colors ${
                            virtualPlatform === platform
                              ? 'border-[#5B21B6] bg-[#5B21B6] text-white'
                              : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-300'
                          }`}
                        >
                          {platform}
                        </button>
                      ))}
                    </div>
                  </div>
                )}

                <div className="mt-3">
                  <InspectionLocationProof
                    listing={listing}
                    compact
                    heading={
                      mode === 'physical'
                        ? 'Exact Meeting Pin & Street View'
                        : 'Verify Property Location Before Virtual Tour'
                    }
                    onInspectFullMap={() => {
                      onClose();
                      navigate(
                        `/search?view=map&focus=${encodeURIComponent(listing.id)}&lat=${listing.location.coordinates.lat}&lng=${listing.location.coordinates.lng}`
                      );
                    }}
                  />
                </div>
              </div>

              {/* Step 2: Interactive Calendar + Time Slots */}
              <div className="grid gap-5 md:grid-cols-12">
                {/* Monthly Calendar Picker */}
                <div className="rounded-xl border border-slate-200 bg-white p-3.5 md:col-span-7 dark:border-slate-800 dark:bg-slate-950">
                  <div className="mb-3 flex items-center justify-between">
                    <span className="text-xs font-bold text-slate-900 dark:text-white">
                      {monthTitle}
                    </span>
                    <div className="flex items-center gap-1">
                      <button
                        type="button"
                        disabled={!canGoPrevMonth}
                        onClick={() => shiftMonth(-1)}
                        aria-label="Previous month"
                        className="flex h-8 w-8 items-center justify-center rounded-lg border border-slate-200 text-slate-700 hover:bg-slate-50 disabled:opacity-35 dark:border-slate-700 dark:text-slate-300 dark:hover:bg-slate-800"
                      >
                        <ChevronLeft className="h-4 w-4" />
                      </button>
                      <button
                        type="button"
                        onClick={() => shiftMonth(1)}
                        aria-label="Next month"
                        className="flex h-8 w-8 items-center justify-center rounded-lg border border-slate-200 text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-300 dark:hover:bg-slate-800"
                      >
                        <ChevronRight className="h-4 w-4" />
                      </button>
                    </div>
                  </div>

                  <div className="mb-1.5 grid grid-cols-7 text-center text-[11px] font-semibold text-slate-400">
                    {WEEKDAY_LABELS.map((wd) => (
                      <div key={wd} className="py-1">
                        {wd}
                      </div>
                    ))}
                  </div>

                  <div className="grid grid-cols-7 gap-1">
                    {calendarDays.map((day) => {
                      const isSelected = day.isoDate === selectedDate;
                      const isDisabled = day.isPast;
                      return (
                        <button
                          key={day.isoDate}
                          type="button"
                          disabled={isDisabled}
                          aria-label={`${formatReadableDate(day.isoDate)}${day.bookedCount > 0 ? `, ${day.bookedCount} booked` : ''}`}
                          aria-pressed={isSelected}
                          onClick={() => {
                            setSelectedDate(day.isoDate);
                            if (!day.isCurrentMonth) {
                              const [y, m] = day.isoDate.split('-').map(Number);
                              setViewMonth({ year: y, month: m - 1 });
                            }
                          }}
                          className={`relative flex h-10 flex-col items-center justify-center rounded-lg text-xs font-semibold tabular-nums transition-colors ${
                            isDisabled
                              ? 'cursor-not-allowed text-slate-300 dark:text-slate-700'
                              : isSelected
                                ? 'bg-[#5B21B6] text-white shadow-xs'
                                : day.isToday
                                  ? 'border border-[#5B21B6]/50 bg-violet-50/70 text-[#5B21B6] hover:bg-violet-100 dark:bg-violet-950/30 dark:text-violet-300'
                                  : day.isCurrentMonth
                                    ? 'text-slate-800 hover:bg-slate-100 dark:text-slate-200 dark:hover:bg-slate-800'
                                    : 'text-slate-400 hover:bg-slate-100 dark:text-slate-500 dark:hover:bg-slate-800'
                          }`}
                        >
                          <span>{day.dayNumber}</span>
                          {day.bookedCount > 0 && !isDisabled && (
                            <span
                              className={`mt-0.5 h-1 w-1 rounded-full ${
                                isSelected ? 'bg-white' : 'bg-amber-500'
                              }`}
                            />
                          )}
                        </button>
                      );
                    })}
                  </div>

                  <div className="mt-3 flex flex-wrap items-center justify-between gap-2 border-t border-slate-100 pt-2.5 text-[11px] text-slate-500 dark:border-slate-800 dark:text-slate-400">
                    <span>Selected: {formatReadableDate(selectedDate)}</span>
                    <span>West Africa Time (WAT)</span>
                  </div>
                </div>

                {/* Time Slots Picker */}
                <div className="flex flex-col justify-between rounded-xl border border-slate-200 bg-white p-3.5 md:col-span-5 dark:border-slate-800 dark:bg-slate-950">
                  <div>
                    <div className="mb-2.5 flex items-center justify-between">
                      <span className="inline-flex items-center gap-1.5 text-xs font-bold text-slate-900 dark:text-white">
                        <Clock className="h-3.5 w-3.5 text-[#5B21B6] dark:text-violet-400" />
                        2. Available Time Slots
                      </span>
                    </div>

                    <div className="grid grid-cols-2 gap-2">
                      {timeSlots.map((slot) => {
                        const active = selectedTime === slot.time && slot.available;
                        return (
                          <button
                            key={slot.time}
                            type="button"
                            disabled={!slot.available}
                            onClick={() => setSelectedTime(slot.time)}
                            className={`flex min-h-[44px] flex-col items-center justify-center rounded-xl border px-2 py-1.5 text-center transition-colors tabular-nums ${
                              !slot.available
                                ? 'cursor-not-allowed border-slate-100 bg-slate-50 text-slate-400 line-through dark:border-slate-800/80 dark:bg-slate-900 dark:text-slate-600'
                                : active
                                  ? 'border-[#5B21B6] bg-[#5B21B6] text-white'
                                  : 'border-slate-200 bg-white text-slate-800 hover:border-[#5B21B6] dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200'
                            }`}
                          >
                            <span className="text-xs font-bold">{slot.label}</span>
                            {!slot.available && (
                              <span className="text-[10px] font-medium no-underline">
                                {slot.reason}
                              </span>
                            )}
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  <p className="mt-3 text-[11px] leading-relaxed text-slate-500 dark:text-slate-400">
                    Each appointment reserves a 45-minute exclusive window with{' '}
                    {listing.partner.company}.
                  </p>
                </div>
              </div>

              {/* Step 3: Visitor Info & Notes */}
              <div className="space-y-3 rounded-xl border border-slate-200 bg-slate-50/70 p-4 dark:border-slate-800 dark:bg-slate-950/60">
                <span className="block text-xs font-bold text-slate-800 dark:text-slate-200">
                  3. Visitor & Contact Details
                </span>
                <div className="grid gap-3 sm:grid-cols-3">
                  <div>
                    <label
                      htmlFor="insp-visitor-name"
                      className="mb-1 block text-[11px] font-semibold text-slate-600 dark:text-slate-400"
                    >
                      Full Name
                    </label>
                    <input
                      id="insp-visitor-name"
                      type="text"
                      required
                      value={visitorName}
                      onChange={(e) => setVisitorName(e.target.value)}
                      placeholder="Your full name"
                      className="h-10 w-full rounded-xl border border-slate-200 bg-white px-3 text-sm text-slate-900 dark:border-slate-700 dark:bg-slate-900 dark:text-white"
                    />
                  </div>
                  <div>
                    <label
                      htmlFor="insp-visitor-phone"
                      className="mb-1 block text-[11px] font-semibold text-slate-600 dark:text-slate-400"
                    >
                      Phone / WhatsApp
                    </label>
                    <input
                      id="insp-visitor-phone"
                      type="tel"
                      required
                      value={visitorPhone}
                      onChange={(e) => setVisitorPhone(e.target.value)}
                      placeholder="+234 800 000 0000"
                      className="h-10 w-full rounded-xl border border-slate-200 bg-white px-3 text-sm text-slate-900 dark:border-slate-700 dark:bg-slate-900 dark:text-white"
                    />
                  </div>
                  <div>
                    <label
                      htmlFor="insp-visitor-email"
                      className="mb-1 block text-[11px] font-semibold text-slate-600 dark:text-slate-400"
                    >
                      Email Address
                    </label>
                    <input
                      id="insp-visitor-email"
                      type="email"
                      value={visitorEmail}
                      onChange={(e) => setVisitorEmail(e.target.value)}
                      placeholder="you@example.com"
                      className="h-10 w-full rounded-xl border border-slate-200 bg-white px-3 text-sm text-slate-900 dark:border-slate-700 dark:bg-slate-900 dark:text-white"
                    />
                  </div>
                </div>

                <div>
                  <label
                    htmlFor="insp-visitor-notes"
                    className="mb-1 block text-[11px] font-semibold text-slate-600 dark:text-slate-400"
                  >
                    Inspection Focus / Notes (Optional)
                  </label>
                  <textarea
                    id="insp-visitor-notes"
                    rows={2}
                    value={notes}
                    onChange={(e) => setNotes(e.target.value)}
                    placeholder={
                      listing.sector === 'hotels'
                        ? 'Suite categories, conference hall capacity, power backup, or group check-in check...'
                        : 'Bedrooms, borehole/solar backup, structural condition, or title deed originals...'
                    }
                    className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm text-slate-900 dark:border-slate-700 dark:bg-slate-900 dark:text-white"
                  />
                </div>

                <label className="flex items-center gap-2 text-xs font-medium text-slate-700 dark:text-slate-300 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={syncToCalendar}
                    onChange={(e) => setSyncToCalendar(e.target.checked)}
                    className="h-4 w-4 rounded border-slate-300 text-[#5B21B6]"
                  />
                  <span>
                    Sync appointment to Google Calendar{' '}
                    {workspaceToken
                      ? '(Connected)'
                      : '(Available on confirmation pass)'}
                  </span>
                </label>
              </div>

              {/* Submit Bar */}
              <div className="flex flex-col-reverse gap-2.5 border-t border-slate-200 pt-4 sm:flex-row sm:items-center sm:justify-between dark:border-slate-800">
                <div className="text-xs text-slate-500 tabular-nums dark:text-slate-400">
                  {selectedTime ? (
                    <>
                      {mode === 'virtual' ? `Virtual (${virtualPlatform})` : 'Physical Visit'} ·{' '}
                      {formatReadableDate(selectedDate)} · {selectedTime} WAT
                    </>
                  ) : (
                    'Pick a date with open slots to continue'
                  )}
                </div>

                <button
                  type="submit"
                  disabled={isSubmitting || !selectedTime}
                  className="inline-flex h-11 items-center justify-center gap-2 rounded-xl bg-[#5B21B6] px-6 text-xs font-bold text-white transition-colors hover:bg-[#7C3AED] disabled:opacity-50"
                >
                  <Calendar className="h-4 w-4" />
                  {!user.isAuthenticated
                    ? 'Sign In & Confirm Inspection'
                    : isSubmitting
                      ? 'Locking Slot...'
                      : mode === 'virtual'
                        ? 'Confirm Virtual Inspection'
                        : 'Confirm Physical Inspection'}
                </button>
              </div>
            </form>
          )}
        </div>
      </div>
    </div>
  );
};
