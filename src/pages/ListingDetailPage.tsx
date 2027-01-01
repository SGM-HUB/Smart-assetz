import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowLeft,
  Bath,
  BedDouble,
  Building2,
  Calculator,
  Calendar,
  Car,
  CheckCircle2,
  ChefHat,
  Compass,
  ExternalLink,
  FileText,
  Flag,
  FolderUp,
  GraduationCap,
  Heart,
  MailCheck,
  MapPin,
  MessageCircle,
  MessageSquare,
  PlayCircle,
  Scale,
  Send,
  ShieldAlert,
  ShieldCheck,
  Star,
  Utensils,
  X,
} from 'lucide-react';
import { isListingApprovedPublic, useMarketplace } from '../context/MarketplaceContext';
import { InspectionMode, StayDurationUnit } from '../types/marketplace';
import {
  buildWhatsAppUrl,
  calculateHotelSummary,
  calculatePropertyPackage,
  calculateStayCheckout,
  computeCheckOutFromDuration,
  formatNaira,
  formatStayDurationLabel,
  generateBookingReference,
  supportsVirtualTour360,
} from '../utils/marketplace';
import {
  createWorkspaceDocument,
  saveDossierToGoogleDrive,
} from '../services/googleWorkspace';
import { CurrencySwitcher } from '../components/CurrencySwitcher';
import { LocationMapPreview } from '../components/LocationMapPreview';
import { VerificationScorecard } from '../components/VerificationScorecard';
import { InspectionBookingModal } from '../components/InspectionBookingModal';
import { VirtualTour360Modal } from '../components/VirtualTour360Modal';

interface ListingDetailPageProps {
  listingId: string;
}

export const ListingDetailPage: React.FC<ListingDetailPageProps> = ({ listingId }) => {
  const {
    listings,
    navigate,
    savedIds,
    toggleSave,
    compareIds,
    toggleCompare,
    setCompareOpen,
    addBooking,
    createShortletBooking,
    initializeBookingPaystack,
    verifyBookingPaystack,
    addOffer,
    addReport,
    sendPartnerEnquiry,
    requestListingVerification,
    openChatForListing,
    user,
    authReady,
    liveEmailConfigured,
    openAuthModal,
    workspaceToken,
    connectGoogleWorkspace,
    showToast,
    currency,
    formatPrice,
    openCalculator,
  } = useMarketplace();

  const listing = listings.find((l) => l.id === listingId);

  const [activeImageIdx, setActiveImageIdx] = useState(0);
  const [showVideoMode, setShowVideoMode] = useState(false);

  // Shortlet / Hotel stay state
  const [checkIn, setCheckIn] = useState('2026-11-26');
  const [shortletUnit, setShortletUnit] = useState<StayDurationUnit>('night');
  const [shortletCount, setShortletCount] = useState<number>(3);
  const [hotelUnit, setHotelUnit] = useState<'night' | 'month'>('night');
  const [hotelCount, setHotelCount] = useState<number>(2);
  const [checkOut, setCheckOut] = useState(() =>
    computeCheckOutFromDuration('2026-11-26', 'night', 3).checkOutIso
  );
  const [hotelGuests, setHotelGuests] = useState(2);
  const [roomQuantities, setRoomQuantities] = useState<Record<string, number>>({});

  const updateStayDuration = (
    nextCheckIn: string,
    unit: StayDurationUnit,
    count: number,
    sectorType?: string
  ) => {
    const safeCount = Math.max(1, count);
    if (sectorType === 'hotels') {
      setHotelUnit(unit === 'month' ? 'month' : 'night');
      setHotelCount(safeCount);
    } else {
      setShortletUnit(unit);
      setShortletCount(safeCount);
    }
    setCheckOut(computeCheckOutFromDuration(nextCheckIn, unit, safeCount).checkOutIso);
  };

  // Modals
  const [virtualTourOpen, setVirtualTourOpen] = useState(false);
  const [inspectionModalOpen, setInspectionModalOpen] = useState(false);
  const [inspectionDefaultMode, setInspectionDefaultMode] = useState<InspectionMode>('physical');
  const [offerModalOpen, setOfferModalOpen] = useState(false);
  const [reportModalOpen, setReportModalOpen] = useState(false);
  const [checkoutModalOpen, setCheckoutModalOpen] = useState(false);
  const [enquiryModalOpen, setEnquiryModalOpen] = useState(false);
  const [enquiryMessage, setEnquiryMessage] = useState('');
  const [enquiryBusy, setEnquiryBusy] = useState(false);

  // Offer Form State
  const [offerAmount, setOfferAmount] = useState(listing ? String(Math.round(listing.price * 0.92)) : '');
  const [offerTerms, setOfferTerms] = useState<'Outright Payment' | '3-Month Installment' | '6-Month Milestone'>('Outright Payment');
  const [offerName, setOfferName] = useState(user.name);
  const [offerPhone, setOfferPhone] = useState(user.phone);

  // Report Form State
  const [reportReason, setReportReason] = useState('');

  // Checkout Modal State
  const [paymentProvider, setPaymentProvider] = useState<'Paystack' | 'Flutterwave'>('Paystack');
  const [confirmedRef, setConfirmedRef] = useState<string | null>(null);
  const [confirmedBookingMeta, setConfirmedBookingMeta] = useState<{
    emailSent: boolean;
    whatsappBackupUrl: string;
    mode: 'paystack_verified' | 'escrow_reserve';
  } | null>(null);
  const [checkoutError, setCheckoutError] = useState('');
  const [isCheckoutBusy, setIsCheckoutBusy] = useState(false);
  const [isWorkspaceBusy, setIsWorkspaceBusy] = useState(false);
  const verifiedCallbackRef = useRef<string | null>(null);

  useEffect(() => {
    if (typeof window === 'undefined' || !listing || !authReady || !user.isAuthenticated) return;
    const params = new URLSearchParams(window.location.search);
    const ref =
      params.get('reference') || params.get('trxref') || params.get('paystackBookingRef');
    if (!ref || verifiedCallbackRef.current === ref) return;

    verifiedCallbackRef.current = ref;
    setCheckoutModalOpen(true);
    setCheckoutError('');
    setIsCheckoutBusy(true);

    void verifyBookingPaystack(ref, listing)
      .then((result) => {
        setConfirmedRef(result.booking.reference);
        setConfirmedBookingMeta({
          emailSent: result.emailSent,
          whatsappBackupUrl: result.whatsappBackupUrl,
          mode: 'paystack_verified',
        });
        try {
          window.sessionStorage.removeItem('sa_pending_booking_checkout');
        } catch {
          // ignore storage errors
        }
        const cleanedUrl = new URL(window.location.href);
        cleanedUrl.searchParams.delete('reference');
        cleanedUrl.searchParams.delete('trxref');
        cleanedUrl.searchParams.delete('paystackBookingRef');
        window.history.replaceState(null, '', `${cleanedUrl.pathname}${cleanedUrl.search}`);
      })
      .catch((err) => {
        const msg =
          err instanceof Error ? err.message : 'Unable to verify Paystack transaction.';
        setCheckoutError(msg);
        showToast(msg, 'error');
      })
      .finally(() => {
        setIsCheckoutBusy(false);
      });
  }, [authReady, listing, showToast, user.isAuthenticated, verifyBookingPaystack]);

  const combinedUnavailableDates = useMemo(() => {
    const blocked = new Set<string>(listing?.shortletDetails?.blockedDates || []);
    for (const range of listing?.bookedDateRanges || []) {
      const start = new Date(`${range.checkIn}T00:00:00Z`);
      const end = new Date(`${range.checkOut}T00:00:00Z`);
      for (let t = start.getTime(); t < end.getTime(); t += 86400000) {
        blocked.add(new Date(t).toISOString().slice(0, 10));
      }
    }
    return Array.from(blocked).sort();
  }, [listing]);

  const hotelNights = useMemo(() => {
    const d1 = new Date(checkIn);
    const d2 = new Date(checkOut);
    const diff = Math.round((d2.getTime() - d1.getTime()) / (1000 * 60 * 60 * 24));
    return Number.isFinite(diff) && diff > 0 ? diff : 1;
  }, [checkIn, checkOut]);

  if (!listing) {
    return (
      <div className="mx-auto max-w-4xl px-4 py-16 text-center">
        <h1 className="font-display text-2xl font-bold text-slate-900 dark:text-white">
          Listing not found
        </h1>
        <p className="mt-2 text-sm text-slate-600 dark:text-slate-400">
          This property may have been archived or removed.
        </p>
        <button
          type="button"
          onClick={() => navigate('/')}
          className="mt-6 rounded-xl bg-[#5B21B6] px-5 py-2.5 text-sm font-semibold text-white"
        >
          Back to Homepage
        </button>
      </div>
    );
  }

  const isSaved = savedIds.includes(listing.id);
  const isCompared = compareIds.includes(listing.id);
  const has360Tour = supportsVirtualTour360(listing);

  // Calculations
  const propertyPkg = listing.propertyDetails
    ? calculatePropertyPackage(
        listing.price,
        listing.propertyDetails.transactionMode,
        listing.propertyDetails.cautionFeePct,
        listing.propertyDetails.agencyFeePct,
        listing.propertyDetails.legalFeePct
      )
    : null;

  const stayCalc = listing.shortletDetails
    ? calculateStayCheckout(
        checkIn,
        checkOut,
        listing.shortletDetails.dailyRate,
        listing.shortletDetails.weekendRate,
        listing.shortletDetails.cautionDeposit,
        combinedUnavailableDates
      )
    : null;

  const hotelSummary = listing.hotelDetails
    ? calculateHotelSummary(
        listing.hotelDetails.roomCategories.map((cat) => ({
          category: cat,
          quantity: roomQuantities[cat.id] || 0,
        })),
        hotelNights
      )
    : null;

  const ensureWorkspaceToken = async (): Promise<string | null> => {
    if (workspaceToken) return workspaceToken;
    return await connectGoogleWorkspace();
  };

  const handleSaveDossierToDrive = async () => {
    setIsWorkspaceBusy(true);
    try {
      const token = await ensureWorkspaceToken();
      if (!token) return;
      const content = [
        `SMART ASSETZ — PROPERTY DOSSIER`,
        `Operated by AYSMART INVESTMENT LIMITED`,
        `----------------------------------------`,
        `Title: ${listing.title}`,
        `Sector: ${listing.sector.toUpperCase()}`,
        `Price: ${formatNaira(listing.price)} (${listing.priceUnit})`,
        `Location: ${listing.location.address}, ${listing.location.neighbourhood}, ${listing.location.city}, ${listing.location.state}`,
        `Verification Status: ${listing.verificationStatus.toUpperCase()} — ${listing.verificationNote || ''}`,
        `Partner: ${listing.partner.company} (${listing.partner.name} · ${listing.partner.phone})`,
        listing.landDetails
          ? `Land Specs: ${listing.landDetails.sizeSqm} SQM (${listing.landDetails.plotsCount} plot(s)) | Titles: ${listing.landDetails.titleDocuments.join(', ')}`
          : '',
        listing.propertyDetails
          ? `Property Specs: ${listing.propertyDetails.bedrooms} Bed, ${listing.propertyDetails.bathrooms} Bath, ${listing.propertyDetails.sizeSqm} SQM | Total Initial Package: ${formatNaira(propertyPkg?.totalPackage || listing.price)}`
          : '',
        `Generated on: ${new Date().toISOString()}`,
      ]
        .filter(Boolean)
        .join('\n');

      const file = await saveDossierToGoogleDrive(
        token,
        `SMART_ASSETZ_${listing.id}_Dossier.txt`,
        content
      );
      showToast(`Saved "${file.name}" to your Google Drive.`);
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Could not save to Google Drive.', 'error');
    } finally {
      setIsWorkspaceBusy(false);
    }
  };

  const handleOfferSubmit = async (e: React.FormEvent, exportToDocs = false) => {
    e.preventDefault();
    const numericOffer = Number(offerAmount);
    if (!Number.isFinite(numericOffer) || numericOffer <= 0) return;

    let docUrl: string | undefined;
    if (exportToDocs) {
      setIsWorkspaceBusy(true);
      try {
        const token = await ensureWorkspaceToken();
        if (token) {
          const doc = await createWorkspaceDocument(
            token,
            `Offer Letter — ${listing.title}`,
            `FORMAL ACQUISITION OFFER LETTER\nSMART ASSETZ by AYSMART INVESTMENT LIMITED\n\nDate: ${new Date().toLocaleDateString('en-NG')}\nProperty: ${listing.title}\nLocation: ${listing.location.address}, ${listing.location.city}\nAsking Price: ${formatNaira(listing.price)}\nOffered Amount: ${formatNaira(numericOffer)}\nProposed Payment Terms: ${offerTerms}\n\nSubmitted By: ${offerName} (${offerPhone})\nPartner / Seller: ${listing.partner.company}\n\nSubject to physical survey & title verification by AYSMART Legal.`
          );
          docUrl = doc.url;
        }
      } catch (err) {
        showToast(err instanceof Error ? err.message : 'Google Docs export failed.', 'error');
      } finally {
        setIsWorkspaceBusy(false);
      }
    }

    addOffer({
      id: `off-${Date.now()}`,
      listingId: listing.id,
      listingTitle: listing.title,
      offeredAmount: numericOffer,
      askingAmount: listing.price,
      paymentTerms: offerTerms,
      buyerName: offerName || user.name,
      buyerPhone: offerPhone || user.phone,
      status: 'Submitted',
      docUrl,
      createdAt: new Date().toISOString().slice(0, 10),
    });

    setOfferModalOpen(false);
    showToast(
      docUrl
        ? 'Formal Offer submitted & Offer Letter created in Google Docs!'
        : 'Offer submitted to seller and logged in your Account Hub.'
    );
  };

  const handleReportSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!reportReason.trim()) return;
    addReport({
      id: `rep-${Date.now()}`,
      listingId: listing.id,
      listingTitle: listing.title,
      reason: reportReason.trim(),
      reporterEmail: user.email,
      createdAt: new Date().toISOString().slice(0, 10),
      status: 'Open',
    });
    setReportReason('');
    setReportModalOpen(false);
  };

  const isUserEmailVerified = user.emailVerified || user.emailOtpVerified;

  const handleConfirmBookingCheckout = async () => {
    setCheckoutError('');
    if (!user.isAuthenticated) {
      setCheckoutError('Sign in first to complete your reservation.');
      openAuthModal();
      return;
    }
    if (!isUserEmailVerified) {
      setCheckoutError('Verify your email / 6-digit OTP before confirming a reservation.');
      openAuthModal();
      return;
    }

    let ref = generateBookingReference(listing.sector);
    let totalAmount = listing.price;
    let cautionDeposit = 0;
    let roomSummary = listing.title;

    if (listing.sector === 'shortlets' && stayCalc) {
      totalAmount = stayCalc.grandTotal;
      cautionDeposit = stayCalc.cautionDeposit;
      roomSummary = `${formatStayDurationLabel(shortletUnit, shortletCount)} · ${stayCalc.nights} night(s)`;
    } else if (listing.sector === 'hotels' && hotelSummary && listing.hotelDetails) {
      totalAmount = hotelSummary.grandTotal;
      const chosen = listing.hotelDetails.roomCategories
        .filter((c) => (roomQuantities[c.id] || 0) > 0)
        .map((c) => `${roomQuantities[c.id]}× ${c.name}`)
        .join(', ');
      roomSummary = `${chosen} (${formatStayDurationLabel(hotelUnit, hotelCount)} · ${hotelNights} night${hotelNights > 1 ? 's' : ''})`;
    } else if (listing.sector === 'hostels' && listing.hostelDetails) {
      roomSummary = `${listing.hostelDetails.roomCategory} · ${listing.hostelDetails.academicSessionNote}`;
    }

    const whatsappFallback =
      buildWhatsAppUrl(
        listing.partner.whatsapp || listing.partner.phone || '2348063844056',
        `Hello ${listing.partner.name}, I reserved "${listing.title}" (${listing.location.city}) on SMART ASSETZ. Ref: ${ref}.`
      ) || 'https://wa.me/2348063844056';

    if (paymentProvider === 'Paystack') {
      setIsCheckoutBusy(true);
      try {
        const init = await initializeBookingPaystack({
          listing,
          checkIn:
            listing.sector === 'shortlets' || listing.sector === 'hotels' ? checkIn : undefined,
          checkOut:
            listing.sector === 'shortlets' || listing.sector === 'hotels' ? checkOut : undefined,
          durationUnit:
            listing.sector === 'hotels'
              ? hotelUnit
              : listing.sector === 'shortlets'
                ? shortletUnit
                : undefined,
          durationCount:
            listing.sector === 'hotels'
              ? hotelCount
              : listing.sector === 'shortlets'
                ? shortletCount
                : undefined,
          guests:
            listing.sector === 'shortlets' || listing.sector === 'hotels'
              ? hotelGuests
              : undefined,
          roomSummary,
          amountNaira: totalAmount,
          cautionDeposit,
          callbackUrl: `${window.location.origin}/listing/${listing.id}`,
        });

        ref = init.reference;
        if (init.checkoutRequired && init.authorizationUrl) {
          try {
            window.sessionStorage.setItem(
              'sa_pending_booking_checkout',
              JSON.stringify({ reference: init.reference, listingId: listing.id })
            );
          } catch {
            // ignore storage errors
          }
          window.location.assign(init.authorizationUrl);
          return;
        }
      } catch (err) {
        const msg =
          err instanceof Error ? err.message : 'Unable to initialize Paystack checkout.';
        setCheckoutError(msg);
        showToast(msg, 'error');
        setIsCheckoutBusy(false);
        return;
      }
    }

    if (listing.sector === 'shortlets' && stayCalc) {
      setIsCheckoutBusy(true);
      try {
        const created = await createShortletBooking(listing, {
          checkIn,
          checkOut,
          durationUnit: shortletUnit,
          durationCount: shortletCount,
          guests: hotelGuests,
          totalAmount: stayCalc.grandTotal,
          cautionDeposit: stayCalc.cautionDeposit,
          paymentProvider,
          reference: ref,
        });
        setConfirmedRef(created.reference);
        setConfirmedBookingMeta({
          emailSent: liveEmailConfigured,
          whatsappBackupUrl: whatsappFallback,
          mode: 'escrow_reserve',
        });
        showToast(`Shortlet reservation confirmed & dates locked! Ref: ${created.reference}`);
      } catch (err) {
        const msg =
          err instanceof Error ? err.message : 'Unable to lock selected dates. Try another range.';
        setCheckoutError(msg);
        showToast(msg, 'error');
      } finally {
        setIsCheckoutBusy(false);
      }
      return;
    }

    addBooking({
      id: `bk-${Date.now()}`,
      reference: ref,
      listingId: listing.id,
      listingTitle: listing.title,
      sector: listing.sector,
      category: listing.category,
      city: listing.location.city,
      guestUid: user.id,
      guestName: user.fullName,
      guestEmail: user.email,
      hostId: listing.ownerId || listing.partner.id,
      checkIn: listing.sector === 'hotels' ? checkIn : undefined,
      checkOut: listing.sector === 'hotels' ? checkOut : undefined,
      durationUnit: listing.sector === 'hotels' ? hotelUnit : undefined,
      durationCount: listing.sector === 'hotels' ? hotelCount : undefined,
      guests: listing.sector === 'hotels' ? hotelGuests : undefined,
      roomSummary,
      totalAmount,
      cautionDeposit: cautionDeposit || undefined,
      paymentProvider,
      status: 'Confirmed',
      stayStatus: 'Upcoming',
      keyHandedOver: false,
      payoutStatus: 'ESCROW_HELD',
      createdAt: new Date().toISOString().slice(0, 10),
    });

    setConfirmedRef(ref);
    setConfirmedBookingMeta({
      emailSent: liveEmailConfigured,
      whatsappBackupUrl: whatsappFallback,
      mode: 'escrow_reserve',
    });
    setIsCheckoutBusy(false);
    showToast(`Reservation confirmed via ${paymentProvider}! Ref: ${ref}`);
  };

  const handleSaveReceiptToDocs = async () => {
    if (!confirmedRef) return;
    setIsWorkspaceBusy(true);
    try {
      const token = await ensureWorkspaceToken();
      if (!token) return;
      await createWorkspaceDocument(
        token,
        `SMART ASSETZ Receipt — ${confirmedRef}`,
        `OFFICIAL BOOKING RECEIPT\nReference: ${confirmedRef}\nListing: ${listing.title}\nCity: ${listing.location.city}\nPayment Gateway: ${paymentProvider}\nCheck-in / Check-out: ${checkIn} to ${checkOut}\nStatus: CONFIRMED\n\nIssued by SMART ASSETZ (AYSMART INVESTMENT LIMITED)`
      );
      showToast(`Booking receipt ${confirmedRef} saved to Google Docs!`);
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Failed to save Google Doc.', 'error');
    } finally {
      setIsWorkspaceBusy(false);
    }
  };

  const allLandDocs: ('C of O' | 'Survey Plan' | 'Deed of Assignment' | 'Gazette' | 'Governor Consent')[] = [
    'C of O',
    'Survey Plan',
    'Deed of Assignment',
    'Gazette',
    'Governor Consent',
  ];

  return (
    <div className="mx-auto max-w-7xl px-3.5 py-5 pb-24 sm:px-6 sm:py-8 md:pb-10">
      <div className="mb-5 flex flex-wrap items-center justify-between gap-2.5 sm:mb-6">
        <button
          type="button"
          onClick={() => navigate(`/${listing.sector}`)}
          className="inline-flex items-center gap-2 rounded-xl border border-slate-200 px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 dark:border-slate-800 dark:text-slate-200 dark:hover:bg-slate-800"
        >
          <ArrowLeft className="h-4 w-4" />
          Back to {listing.sector}
        </button>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => toggleSave(listing.id)}
            className={`inline-flex items-center gap-1.5 rounded-xl border px-3.5 py-2 text-xs font-semibold transition-colors ${
              isSaved
                ? 'border-violet-700 bg-violet-50 text-violet-800 dark:border-violet-500 dark:bg-violet-950/50 dark:text-violet-200'
                : 'border-slate-200 text-slate-700 hover:bg-slate-50 dark:border-slate-800 dark:text-slate-300 dark:hover:bg-slate-800'
            }`}
          >
            <Heart className={`h-4 w-4 ${isSaved ? 'fill-current' : ''}`} />
            {isSaved ? 'Saved' : 'Save'}
          </button>

          <button
            type="button"
            onClick={handleSaveDossierToDrive}
            disabled={isWorkspaceBusy}
            className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 px-3.5 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 dark:border-slate-800 dark:text-slate-300 dark:hover:bg-slate-800"
          >
            <FolderUp className="h-4 w-4 text-violet-700 dark:text-violet-400" />
            Save to Drive
          </button>
        </div>
      </div>

      {/* SMART ASSETZ Verification Banner */}
      {isListingApprovedPublic(listing) ? (
        <div className="mb-6 flex flex-col justify-between gap-3 rounded-2xl border border-emerald-200 bg-emerald-50/80 p-4 sm:flex-row sm:items-center dark:border-emerald-900/60 dark:bg-emerald-950/30">
          <div className="flex items-start gap-3">
            <ShieldCheck className="mt-0.5 h-5 w-5 shrink-0 text-[#059669]" />
            <div>
              <h2 className="text-sm font-bold text-emerald-950 dark:text-emerald-200">
                Verified by SMART ASSETZ
              </h2>
              <p className="text-xs text-emerald-800 dark:text-emerald-300">
                {listing.verificationNote || 'Physical site coordinates, partner mandate, and title documentation passed audit.'}
              </p>
            </div>
          </div>
          <span className="font-mono text-xs font-semibold text-[#059669] whitespace-nowrap">
            ID: {listing.id.toUpperCase()}
          </span>
        </div>
      ) : (
        <div className="mb-6 flex flex-col justify-between gap-3 rounded-2xl border border-amber-200 bg-amber-50 p-4 sm:flex-row sm:items-center dark:border-amber-900/60 dark:bg-amber-950/30">
          <div className="flex items-start gap-3">
            <ShieldAlert className="mt-0.5 h-5 w-5 shrink-0 text-amber-600 dark:text-amber-400" />
            <div>
              <h2 className="text-sm font-bold text-amber-950 dark:text-amber-200">
                {listing.verificationStatus === 'pending'
                  ? 'SMART ASSETZ Verification Audit In Progress'
                  : 'Unverified Listing — Due Diligence Recommended'}
              </h2>
              <p className="text-xs text-amber-800 dark:text-amber-300">
                {listing.verificationNote || 'This listing has not yet completed physical site & registry verification.'}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => void requestListingVerification(listing)}
            className="rounded-xl bg-amber-600 px-3.5 py-2 text-xs font-semibold text-white hover:bg-amber-700 whitespace-nowrap shrink-0"
          >
            Request Verification
          </button>
        </div>
      )}

      <div className="grid gap-6 lg:grid-cols-12 lg:gap-8">
        {/* Left Content Column */}
        <div className="min-w-0 space-y-6 sm:space-y-8 lg:col-span-7">
          {/* Media Gallery */}
          <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900">
            <div className="relative aspect-[16/10] bg-slate-100 dark:bg-slate-800">
              {showVideoMode && listing.videoTourTitle ? (
                <div className="flex h-full flex-col items-center justify-center bg-slate-900 p-6 text-center text-white">
                  <PlayCircle className="h-14 w-14 text-violet-400" />
                  <p className="mt-3 font-display text-lg font-bold">{listing.videoTourTitle}</p>
                  <p className="mt-1 text-xs text-slate-300">
                    High-definition walkthrough recorded by SMART ASSETZ Verification Team
                  </p>
                  <button
                    type="button"
                    onClick={() => setShowVideoMode(false)}
                    className="mt-4 rounded-xl bg-white px-4 py-2 text-xs font-semibold text-slate-900"
                  >
                    Return to Photos
                  </button>
                </div>
              ) : (
                <img
                  src={listing.images[activeImageIdx] || listing.images[0]}
                  alt={listing.title}
                  referrerPolicy="no-referrer"
                  className="h-full w-full object-cover"
                />
              )}

              {has360Tour && !showVideoMode && (
                <button
                  type="button"
                  onClick={() => setVirtualTourOpen(true)}
                  className="absolute right-3 bottom-3 inline-flex items-center gap-2 rounded-xl border border-[#F5A800]/65 bg-[#3E0A6E]/92 px-3.5 py-2 text-xs font-extrabold text-white shadow-xl backdrop-blur-md transition hover:scale-[1.02] hover:bg-[#4A0D7A]"
                >
                  <Compass className="h-4 w-4 text-[#F5A800]" />
                  <span>Explore 360° Tour</span>
                </button>
              )}
            </div>

            {(listing.images.length > 1 || listing.videoTourTitle || has360Tour) && (
              <div className="flex items-center gap-2 overflow-x-auto border-t border-slate-100 p-3 dark:border-slate-800">
                {listing.images.map((img, idx) => (
                  <button
                    key={`${img}-${idx}`}
                    type="button"
                    onClick={() => {
                      setShowVideoMode(false);
                      setActiveImageIdx(idx);
                    }}
                    className={`h-14 w-20 overflow-hidden rounded-lg border-2 transition-all shrink-0 ${
                      !showVideoMode && activeImageIdx === idx
                        ? 'border-violet-700'
                        : 'border-transparent opacity-70 hover:opacity-100'
                    }`}
                  >
                    <img src={img} alt="" className="h-full w-full object-cover" />
                  </button>
                ))}
                {has360Tour && (
                  <button
                    type="button"
                    onClick={() => setVirtualTourOpen(true)}
                    className="inline-flex h-14 items-center gap-2 rounded-lg border border-[#3E0A6E]/35 bg-[#3E0A6E]/8 px-3 text-xs font-bold text-[#3E0A6E] transition hover:bg-[#3E0A6E] hover:text-white dark:border-[#F5A800]/40 dark:bg-[#3E0A6E]/35 dark:text-[#F5A800] dark:hover:bg-[#3E0A6E] shrink-0"
                  >
                    <Compass className="h-4 w-4 text-[#F5A800]" />
                    360° Virtual Tour
                  </button>
                )}
                {listing.videoTourTitle && (
                  <button
                    type="button"
                    onClick={() => setShowVideoMode(true)}
                    className={`inline-flex h-14 items-center gap-2 rounded-lg border px-3 text-xs font-semibold shrink-0 ${
                      showVideoMode
                        ? 'border-violet-700 bg-violet-50 text-violet-800 dark:bg-violet-950/50 dark:text-violet-200'
                        : 'border-slate-200 text-slate-700 dark:border-slate-700 dark:text-slate-300'
                    }`}
                  >
                    <PlayCircle className="h-4 w-4 text-violet-700 dark:text-violet-400" />
                    Video Tour
                  </button>
                )}
              </div>
            )}
          </div>

          {/* Core Header & Description */}
          <div>
            <div className="flex flex-wrap items-center gap-2 text-xs font-medium text-slate-500 dark:text-slate-400">
              <span className="capitalize">{listing.sector}</span>
              <span aria-hidden="true">·</span>
              <span>
                {listing.location.neighbourhood}, {listing.location.city}
                {listing.location.state !== listing.location.city ? `, ${listing.location.state}` : ''}
              </span>
              <span aria-hidden="true">·</span>
              <span>Listed {listing.createdAt}</span>
            </div>

            <h1 className="mt-2 font-display text-2xl font-extrabold text-slate-900 sm:text-3xl dark:text-white">
              {listing.title}
            </h1>

            <button
              type="button"
              onClick={() =>
                navigate(
                  `/search?view=map&focus=${encodeURIComponent(listing.id)}&lat=${listing.location.coordinates.lat}&lng=${listing.location.coordinates.lng}`
                )
              }
              title="Verify exact property location on live Google Maps"
              className="mt-2 inline-flex items-center gap-1.5 text-left text-sm font-medium text-slate-700 transition-colors hover:text-[#5B21B6] dark:text-slate-300 dark:hover:text-violet-400"
            >
              <MapPin className="h-4 w-4 shrink-0 text-[#5B21B6] dark:text-violet-400" />
              <span className="underline decoration-slate-300 underline-offset-4 hover:decoration-[#5B21B6]">
                {listing.location.address}
                {listing.location.landmark ? ` (${listing.location.landmark})` : ''}
              </span>
            </button>

            <p className="mt-4 text-sm leading-relaxed text-slate-700 dark:text-slate-300">
              {listing.description}
            </p>
          </div>

          {/* SECTOR 1: LAND SPECIFIC DETAILS */}
          {listing.landDetails && (
            <div className="space-y-6 rounded-2xl border border-slate-200 bg-white p-6 dark:border-slate-800 dark:bg-slate-900">
              <h2 className="font-display text-lg font-bold text-slate-900 dark:text-white">
                Land Specifications & Title Checklist
              </h2>

              <div className="grid grid-cols-2 gap-4 sm:grid-cols-4 tabular-nums">
                <div>
                  <div className="text-xs text-slate-500">Total Size</div>
                  <div className="mt-0.5 font-bold text-slate-900 dark:text-white">
                    {listing.landDetails.sizeSqm.toLocaleString()} SQM
                  </div>
                </div>
                <div>
                  <div className="text-xs text-slate-500">Plot Count</div>
                  <div className="mt-0.5 font-bold text-slate-900 dark:text-white">
                    {listing.landDetails.plotsCount} Plot(s)
                  </div>
                </div>
                <div>
                  <div className="text-xs text-slate-500">Price Per Plot</div>
                  <div className="mt-0.5 font-bold text-violet-700 dark:text-violet-400">
                    {formatPrice(listing.landDetails.pricePerPlot)}
                  </div>
                </div>
                <div>
                  <div className="text-xs text-slate-500">Topography</div>
                  <div className="mt-0.5 font-bold text-slate-900 dark:text-white">
                    {listing.landDetails.topography}
                  </div>
                </div>
              </div>

              <div className="border-t border-slate-100 pt-4 dark:border-slate-800">
                <h3 className="text-xs font-bold text-slate-700 dark:text-slate-300 mb-3">
                  Title Document Verification Checklist
                </h3>
                <div className="grid gap-2 sm:grid-cols-2">
                  {allLandDocs.map((doc) => {
                    const present = listing.landDetails!.titleDocuments.includes(doc);
                    return (
                      <div
                        key={doc}
                        className={`flex items-center justify-between rounded-xl border px-3 py-2 text-xs font-semibold ${
                          present
                            ? 'border-emerald-200 bg-emerald-50/60 text-emerald-900 dark:border-emerald-900/50 dark:bg-emerald-950/30 dark:text-emerald-200'
                            : 'border-slate-200 bg-slate-50 text-slate-400 dark:border-slate-800 dark:bg-slate-950 dark:text-slate-500'
                        }`}
                      >
                        <span>{doc}</span>
                        <span>{present ? 'Available' : 'Not Listed'}</span>
                      </div>
                    );
                  })}
                </div>
              </div>

              <div className="border-t border-slate-100 pt-4 dark:border-slate-800">
                <h3 className="text-xs font-bold text-slate-700 dark:text-slate-300 mb-2">
                  Road Access & Infrastructure
                </h3>
                <p className="text-xs text-slate-600 dark:text-slate-400 mb-2">
                  Access: <span className="font-semibold text-slate-900 dark:text-white">{listing.landDetails.roadAccess}</span>
                </p>
                <div className="flex flex-wrap gap-x-3 gap-y-1 text-xs font-medium text-slate-700 dark:text-slate-300">
                  {listing.landDetails.infrastructure.map((inf) => (
                    <span key={inf} className="inline-flex items-center gap-1">
                      <CheckCircle2 className="h-3.5 w-3.5 text-[#059669]" />
                      {inf}
                    </span>
                  ))}
                </div>
              </div>
            </div>
          )}

          {/* SECTOR 2: PROPERTY DETAILS & FEE BREAKDOWN */}
          {listing.propertyDetails && propertyPkg && (
            <div className="space-y-6 rounded-2xl border border-slate-200 bg-white p-6 dark:border-slate-800 dark:bg-slate-900">
              <div className="flex items-center justify-between">
                <h2 className="font-display text-lg font-bold text-slate-900 dark:text-white">
                  Property Specifications
                </h2>
                <button
                  type="button"
                  onClick={() => {
                    toggleCompare(listing.id);
                    if (!isCompared) setCompareOpen(true);
                  }}
                  className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 px-3 py-1.5 text-xs font-semibold text-slate-700 hover:border-violet-600 hover:text-violet-700 dark:border-slate-700 dark:text-slate-300"
                >
                  <Scale className="h-3.5 w-3.5" />
                  {isCompared ? 'In Comparison' : 'Compare Property'}
                </button>
              </div>

              {/* Specs Bar */}
              <div className="grid grid-cols-3 gap-3 sm:grid-cols-6 tabular-nums">
                <div className="rounded-xl bg-slate-50 p-3 dark:bg-slate-950">
                  <BedDouble className="h-4 w-4 text-violet-700 dark:text-violet-400" />
                  <div className="mt-1 text-sm font-bold">{listing.propertyDetails.bedrooms}</div>
                  <div className="text-[11px] text-slate-500">Bedrooms</div>
                </div>
                <div className="rounded-xl bg-slate-50 p-3 dark:bg-slate-950">
                  <Bath className="h-4 w-4 text-violet-700 dark:text-violet-400" />
                  <div className="mt-1 text-sm font-bold">{listing.propertyDetails.bathrooms}</div>
                  <div className="text-[11px] text-slate-500">Bathrooms</div>
                </div>
                <div className="rounded-xl bg-slate-50 p-3 dark:bg-slate-950">
                  <Building2 className="h-4 w-4 text-violet-700 dark:text-violet-400" />
                  <div className="mt-1 text-sm font-bold">{listing.propertyDetails.toilets}</div>
                  <div className="text-[11px] text-slate-500">Toilets</div>
                </div>
                <div className="rounded-xl bg-slate-50 p-3 dark:bg-slate-950">
                  <ChefHat className="h-4 w-4 text-violet-700 dark:text-violet-400" />
                  <div className="mt-1 text-sm font-bold">{listing.propertyDetails.kitchens}</div>
                  <div className="text-[11px] text-slate-500">Kitchens</div>
                </div>
                <div className="rounded-xl bg-slate-50 p-3 dark:bg-slate-950">
                  <Car className="h-4 w-4 text-violet-700 dark:text-violet-400" />
                  <div className="mt-1 text-sm font-bold">{listing.propertyDetails.parkingSpaces}</div>
                  <div className="text-[11px] text-slate-500">Parking</div>
                </div>
                <div className="rounded-xl bg-slate-50 p-3 dark:bg-slate-950">
                  <MapPin className="h-4 w-4 text-violet-700 dark:text-violet-400" />
                  <div className="mt-1 text-sm font-bold">{listing.propertyDetails.sizeSqm}</div>
                  <div className="text-[11px] text-slate-500">SQM</div>
                </div>
              </div>

              <div className="text-xs text-slate-600 dark:text-slate-300">
                Furnishing Status:{' '}
                <span className="font-bold text-slate-900 dark:text-white">
                  {listing.propertyDetails.furnishing}
                </span>{' '}
                · Amenities: {listing.propertyDetails.amenities.join(', ')}
              </div>

              {/* Transparent Fee Breakdown Table */}
              <div className="border-t border-slate-100 pt-4 dark:border-slate-800">
                <h3 className="text-sm font-bold text-slate-900 dark:text-white mb-3">
                  Transparent Fee Breakdown ({currency})
                </h3>
                <table className="w-full text-sm tabular-nums">
                  <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                    <tr>
                      <td className="py-2 text-slate-600 dark:text-slate-400">
                        Base {listing.propertyDetails.transactionMode === 'buy' ? 'Purchase Price' : 'Rent'}
                      </td>
                      <td className="py-2 text-right font-semibold">{formatPrice(propertyPkg.baseAmount)}</td>
                    </tr>
                    <tr>
                      <td className="py-2 text-slate-600 dark:text-slate-400">
                        Refundable Caution Fee ({listing.propertyDetails.transactionMode === 'buy' ? 0 : listing.propertyDetails.cautionFeePct}%)
                      </td>
                      <td className="py-2 text-right font-semibold">{formatPrice(propertyPkg.cautionFee)}</td>
                    </tr>
                    <tr>
                      <td className="py-2 text-slate-600 dark:text-slate-400">
                        Agency Fee ({listing.propertyDetails.agencyFeePct}%)
                      </td>
                      <td className="py-2 text-right font-semibold">{formatPrice(propertyPkg.agencyFee)}</td>
                    </tr>
                    <tr>
                      <td className="py-2 text-slate-600 dark:text-slate-400">
                        Legal / Documentation Fee ({listing.propertyDetails.legalFeePct}%)
                      </td>
                      <td className="py-2 text-right font-semibold">{formatPrice(propertyPkg.legalFee)}</td>
                    </tr>
                    <tr className="bg-violet-50/60 dark:bg-violet-950/30">
                      <td className="py-2.5 pl-2 font-bold text-slate-900 dark:text-white">
                        Total Initial Package
                      </td>
                      <td className="py-2.5 pr-2 text-right font-extrabold text-violet-700 dark:text-violet-400">
                        {formatPrice(propertyPkg.totalPackage)}
                      </td>
                    </tr>
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {/* SECTOR 3: HOSTEL DETAILS */}
          {listing.hostelDetails && (
            <div className="space-y-4 rounded-2xl border border-slate-200 bg-white p-6 dark:border-slate-800 dark:bg-slate-900">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h2 className="font-display text-lg font-bold text-slate-900 dark:text-white">
                  Campus Hostel Information
                </h2>
                <span className="rounded-lg bg-violet-50 px-3 py-1 text-xs font-bold text-violet-800 tabular-nums dark:bg-violet-950/60 dark:text-violet-300">
                  {listing.hostelDetails.availableRooms} Rooms Left (of {listing.hostelDetails.totalRooms})
                </span>
              </div>

              <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 text-xs">
                <div>
                  <span className="text-slate-500">Target Institution</span>
                  <div className="mt-0.5 font-bold text-slate-900 dark:text-white flex items-center gap-1">
                    <GraduationCap className="h-3.5 w-3.5 text-violet-700" />
                    {listing.hostelDetails.institution}
                  </div>
                </div>
                <div>
                  <span className="text-slate-500">Gate Distance</span>
                  <div className="mt-0.5 font-bold text-slate-900 dark:text-white tabular-nums">
                    {listing.hostelDetails.distanceKm} km from gate
                  </div>
                </div>
                <div>
                  <span className="text-slate-500">Gender & Room Type</span>
                  <div className="mt-0.5 font-bold text-slate-900 dark:text-white">
                    {listing.hostelDetails.genderPolicy} · {listing.hostelDetails.roomCategory}
                  </div>
                </div>
              </div>

              <div className="border-t border-slate-100 pt-4 dark:border-slate-800">
                <h3 className="text-xs font-bold text-slate-700 dark:text-slate-300 mb-2">
                  Verified Utilities & Security
                </h3>
                <div className="flex flex-wrap gap-3 text-xs font-medium text-slate-700 dark:text-slate-300">
                  {listing.hostelDetails.utilities.map((u) => (
                    <span key={u} className="inline-flex items-center gap-1">
                      <CheckCircle2 className="h-3.5 w-3.5 text-[#059669]" />
                      {u}
                    </span>
                  ))}
                </div>
                <p className="mt-3 text-xs text-slate-500 dark:text-slate-400">
                  Session Note: {listing.hostelDetails.academicSessionNote}
                </p>
              </div>
            </div>
          )}

          {/* SECTOR 4: SHORTLET RULES & AMENITIES */}
          {listing.shortletDetails && (
            <div className="space-y-4 rounded-2xl border border-slate-200 bg-white p-6 dark:border-slate-800 dark:bg-slate-900">
              <h2 className="font-display text-lg font-bold text-slate-900 dark:text-white">
                Apartment Amenities, House Rules & Cancellation
              </h2>
              <div className="flex flex-wrap gap-3 text-xs font-medium text-slate-700 dark:text-slate-300">
                {listing.shortletDetails.amenities.map((a) => (
                  <span key={a} className="inline-flex items-center gap-1">
                    <CheckCircle2 className="h-3.5 w-3.5 text-[#059669]" />
                    {a}
                  </span>
                ))}
              </div>
              <div className="border-t border-slate-100 pt-4 dark:border-slate-800">
                <h3 className="text-xs font-bold text-slate-700 dark:text-slate-300 mb-2">House Rules</h3>
                <ul className="space-y-1.5 text-xs text-slate-600 dark:text-slate-400 list-disc pl-4">
                  {listing.shortletDetails.houseRules.map((rule) => (
                    <li key={rule}>{rule}</li>
                  ))}
                </ul>
                <p className="mt-3 text-xs font-medium text-slate-700 dark:text-slate-300">
                  Cancellation Policy: {listing.shortletDetails.cancellationPolicy}
                </p>
              </div>
            </div>
          )}

          {/* SECTOR 5: HOTEL ROOM CATEGORIES TABLE */}
          {listing.hotelDetails && (
            <div className="space-y-4 rounded-2xl border border-slate-200 bg-white p-6 dark:border-slate-800 dark:bg-slate-900">
              <div className="flex items-center justify-between">
                <div>
                  <h2 className="font-display text-lg font-bold text-slate-900 dark:text-white">
                    Room Categories & Live Availability
                  </h2>
                  <p className="text-xs text-slate-500 dark:text-slate-400">
                    Check-in: {listing.hotelDetails.checkInTime} · Check-out: {listing.hotelDetails.checkOutTime}
                  </p>
                </div>
                <div className="flex items-center gap-1 text-sm font-bold text-amber-500">
                  <Star className="h-4 w-4 fill-current" />
                  {listing.hotelDetails.starRating}-Star
                </div>
              </div>

              <div className="flex flex-wrap gap-3 text-xs font-medium text-slate-700 dark:text-slate-300">
                {listing.hotelDetails.facilities.map((fac) => (
                  <span key={fac} className="inline-flex items-center gap-1">
                    <Utensils className="h-3.5 w-3.5 text-violet-700 dark:text-violet-400" />
                    {fac}
                  </span>
                ))}
              </div>

              <div className="overflow-x-auto border-t border-slate-100 pt-4 dark:border-slate-800">
                <table className="w-full min-w-[520px] text-left text-sm tabular-nums">
                  <thead>
                    <tr className="border-b border-slate-200 text-xs text-slate-500 dark:border-slate-800">
                      <th className="py-2">Room Tier</th>
                      <th className="py-2">Remaining</th>
                      <th className="py-2">Nightly Rate</th>
                      <th className="py-2 text-right">Select Rooms</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                    {listing.hotelDetails.roomCategories.map((cat) => {
                      const qty = roomQuantities[cat.id] || 0;
                      return (
                        <tr key={cat.id}>
                          <td className="py-3 pr-3">
                            <div className="font-bold text-slate-900 dark:text-white">{cat.name}</div>
                            <div className="text-xs text-slate-500">
                              {cat.bedType} · Max {cat.maxGuests} guests ·{' '}
                              {cat.breakfastIncluded ? 'Breakfast Included' : 'Room Only'}
                            </div>
                          </td>
                          <td className="py-3 text-xs font-semibold text-[#059669]">
                            {cat.roomsRemaining} left
                          </td>
                          <td className="py-3 font-bold text-slate-900 dark:text-white">
                            {formatPrice(cat.nightlyRate)}
                          </td>
                          <td className="py-3 text-right">
                            <div className="inline-flex items-center gap-2 rounded-xl border border-slate-200 px-2 py-1 dark:border-slate-700">
                              <button
                                type="button"
                                aria-label={`Decrease ${cat.name} quantity`}
                                onClick={() =>
                                  setRoomQuantities((prev) => ({
                                    ...prev,
                                    [cat.id]: Math.max(0, (prev[cat.id] || 0) - 1),
                                  }))
                                }
                                className="h-6 w-6 rounded-md text-sm font-bold hover:bg-slate-100 dark:hover:bg-slate-800"
                              >
                                -
                              </button>
                              <span className="w-5 text-center text-xs font-bold">{qty}</span>
                              <button
                                type="button"
                                aria-label={`Increase ${cat.name} quantity`}
                                onClick={() =>
                                  setRoomQuantities((prev) => ({
                                    ...prev,
                                    [cat.id]: Math.min(cat.roomsRemaining, (prev[cat.id] || 0) + 1),
                                  }))
                                }
                                className="h-6 w-6 rounded-md text-sm font-bold hover:bg-slate-100 dark:hover:bg-slate-800"
                              >
                                +
                              </button>
                            </div>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {/* Anti-Scam Verification Scorecard */}
          <VerificationScorecard
            listing={listing}
            onInspectMap={() =>
              navigate(
                `/search?view=map&focus=${encodeURIComponent(listing.id)}&lat=${listing.location.coordinates.lat}&lng=${listing.location.coordinates.lng}`
              )
            }
            onReportClick={() => setReportModalOpen(true)}
          />

          {/* Embedded Real-World Location Verification Map */}
          <div className="rounded-2xl border border-slate-200 bg-white p-4 sm:p-6 dark:border-slate-800 dark:bg-slate-900">
            <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
              <div>
                <h2 className="font-display text-base font-bold text-slate-900 dark:text-white">
                  Live Property Pin &amp; Physical Location Audit
                </h2>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  Switch to Satellite view or inspect the full interactive map with 360° Street View to confirm existence.
                </p>
              </div>
            </div>
            <LocationMapPreview
              lat={listing.location.coordinates.lat}
              lng={listing.location.coordinates.lng}
              label={listing.title}
              sublabel={`${listing.location.neighbourhood}, ${listing.location.city}`}
              heightClassName="h-56 sm:h-64"
              onInspectFullMap={() =>
                navigate(
                  `/search?view=map&focus=${encodeURIComponent(listing.id)}&lat=${listing.location.coordinates.lat}&lng=${listing.location.coordinates.lng}`
                )
              }
            />
          </div>
        </div>

        {/* Right Sticky Action / Booking Module */}
        <aside className="min-w-0 lg:col-span-5">
          <div className="sticky top-24 space-y-5 rounded-2xl border border-slate-200 bg-white p-4 sm:p-6 shadow-sm dark:border-slate-800 dark:bg-slate-900">
            <div className="border-b border-slate-100 pb-4 dark:border-slate-800">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="text-xs font-semibold text-slate-500 dark:text-slate-400">
                  Listed Price ({currency})
                </span>
                <div className="flex items-center gap-1.5">
                  <CurrencySwitcher compact />
                  <button
                    type="button"
                    onClick={() => openCalculator(listing.price)}
                    className="inline-flex items-center gap-1 rounded-xl border border-slate-200 bg-slate-50 px-2.5 py-1.5 text-[11px] font-bold text-[#5B21B6] transition hover:border-[#5B21B6] dark:border-slate-700 dark:bg-slate-800 dark:text-violet-300"
                  >
                    <Calculator className="h-3.5 w-3.5" />
                    Calculator
                  </button>
                </div>
              </div>
              <div className="mt-1.5 flex items-baseline gap-2 tabular-nums">
                <span className="font-display text-3xl font-extrabold text-slate-900 dark:text-white">
                  {formatPrice(listing.price)}
                </span>
                <span className="text-xs font-medium text-slate-500">{listing.priceUnit}</span>
              </div>
              {currency !== 'NGN' && (
                <div className="mt-1 text-[11px] font-medium text-slate-500 tabular-nums dark:text-slate-400">
                  Base NGN price: {formatNaira(listing.price)}
                </div>
              )}
            </div>

            {/* SHORTLET CHECKOUT CALCULATOR */}
            {listing.sector === 'shortlets' && listing.shortletDetails && stayCalc && (
              <div className="space-y-4">
                <div>
                  <span className="block text-[11px] font-semibold text-slate-500 mb-1.5">
                    Stay Plan & Duration ({formatStayDurationLabel(shortletUnit, shortletCount)})
                  </span>
                  <div className="grid grid-cols-4 gap-1.5">
                    {(
                      [
                        { unit: 'night', label: 'Per Night' },
                        { unit: 'week', label: 'Weeks' },
                        { unit: 'month', label: 'Months' },
                        { unit: 'year', label: 'Year' },
                      ] as const
                    ).map((opt) => (
                      <button
                        key={opt.unit}
                        type="button"
                        onClick={() => updateStayDuration(checkIn, opt.unit, shortletCount, 'shortlets')}
                        className={`rounded-xl border py-2 text-[11px] font-bold transition-colors ${
                          shortletUnit === opt.unit
                            ? 'border-[#5B21B6] bg-[#5B21B6] text-white'
                            : 'border-slate-200 text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-300'
                        }`}
                      >
                        {opt.label}
                      </button>
                    ))}
                  </div>
                </div>

                <div className="grid grid-cols-3 gap-2">
                  <div>
                    <label htmlFor="sl-checkin" className="block text-[11px] font-semibold text-slate-500 mb-1">
                      Check-In
                    </label>
                    <input
                      id="sl-checkin"
                      type="date"
                      value={checkIn}
                      onChange={(e) => {
                        setCheckIn(e.target.value);
                        setCheckOut(
                          computeCheckOutFromDuration(e.target.value, shortletUnit, shortletCount).checkOutIso
                        );
                      }}
                      className="h-10 w-full rounded-xl border border-slate-200 bg-white px-2 text-xs font-semibold dark:border-slate-700 dark:bg-slate-950 dark:text-white"
                    />
                  </div>
                  <div>
                    <label htmlFor="sl-count" className="block text-[11px] font-semibold text-slate-500 mb-1">
                      How Many {shortletUnit}(s)
                    </label>
                    <input
                      id="sl-count"
                      type="number"
                      min={1}
                      max={shortletUnit === 'night' ? 90 : shortletUnit === 'week' ? 24 : 12}
                      value={shortletCount}
                      onChange={(e) =>
                        updateStayDuration(checkIn, shortletUnit, Number(e.target.value), 'shortlets')
                      }
                      className="h-10 w-full rounded-xl border border-slate-200 bg-white px-2.5 font-mono text-xs font-bold tabular-nums dark:border-slate-700 dark:bg-slate-950 dark:text-white"
                    />
                  </div>
                  <div>
                    <label htmlFor="sl-checkout" className="block text-[11px] font-semibold text-slate-500 mb-1">
                      Check-Out
                    </label>
                    <input
                      id="sl-checkout"
                      type="date"
                      value={checkOut}
                      onChange={(e) => setCheckOut(e.target.value)}
                      className="h-10 w-full rounded-xl border border-slate-200 bg-white px-2 text-xs font-semibold dark:border-slate-700 dark:bg-slate-950 dark:text-white"
                    />
                  </div>
                </div>

                <div className="text-[11px] text-slate-500 dark:text-slate-400">
                  Unavailable / Booked Dates:{' '}
                  <span className="font-mono">
                    {combinedUnavailableDates.length > 0
                      ? combinedUnavailableDates.join(', ')
                      : 'All upcoming dates open'}
                  </span>
                </div>

                {!stayCalc.isValid ? (
                  <div className="rounded-xl border border-red-200 bg-red-50 p-3 text-xs font-semibold text-red-700 dark:border-red-900/50 dark:bg-red-950/30 dark:text-red-300">
                    {stayCalc.errorMessage}
                  </div>
                ) : (
                  <div className="space-y-2 rounded-xl bg-slate-50 p-4 text-xs tabular-nums dark:bg-slate-950">
                    <div className="flex justify-between font-semibold text-violet-700 dark:text-violet-300">
                      <span>Selected Stay Plan</span>
                      <span>
                        {formatStayDurationLabel(shortletUnit, shortletCount)} ({stayCalc.nights} nights)
                      </span>
                    </div>
                    <div className="flex justify-between">
                      <span>
                        {stayCalc.weekdayNights} weekday night(s) × {formatPrice(listing.shortletDetails.dailyRate)}
                      </span>
                      <span className="font-semibold">
                        {formatPrice(stayCalc.weekdayNights * listing.shortletDetails.dailyRate)}
                      </span>
                    </div>
                    {stayCalc.weekendNights > 0 && (
                      <div className="flex justify-between">
                        <span>
                          {stayCalc.weekendNights} weekend night(s) × {formatPrice(listing.shortletDetails.weekendRate)}
                        </span>
                        <span className="font-semibold">
                          {formatPrice(stayCalc.weekendNights * listing.shortletDetails.weekendRate)}
                        </span>
                      </div>
                    )}
                    <div className="flex justify-between">
                      <span>Refundable Caution Deposit</span>
                      <span className="font-semibold">{formatPrice(stayCalc.cautionDeposit)}</span>
                    </div>
                    <div className="flex justify-between">
                      <span>Platform & Protection Fee (4%)</span>
                      <span className="font-semibold">{formatPrice(stayCalc.serviceFee)}</span>
                    </div>
                    <div className="flex justify-between border-t border-slate-200 pt-2 text-sm font-extrabold text-violet-700 dark:border-slate-800 dark:text-violet-400">
                      <span>Total Checkout</span>
                      <span>{formatPrice(stayCalc.grandTotal)}</span>
                    </div>
                  </div>
                )}

                <button
                  type="button"
                  disabled={!stayCalc.isValid}
                  onClick={() => {
                    if (!user.isAuthenticated || !isUserEmailVerified) {
                      showToast(
                        !user.isAuthenticated
                          ? 'Sign in or create an account before placing an order.'
                          : 'Complete email verification before booking.',
                        'info'
                      );
                      openAuthModal();
                      return;
                    }
                    setCheckoutError('');
                    setConfirmedRef(null);
                    setConfirmedBookingMeta(null);
                    setCheckoutModalOpen(true);
                  }}
                  className="w-full rounded-xl bg-[#5B21B6] py-3 text-sm font-semibold text-white transition-colors hover:bg-[#7C3AED] disabled:opacity-50"
                >
                  {!user.isAuthenticated
                    ? 'Sign In to Book Shortlet'
                    : !isUserEmailVerified
                      ? 'Verify Email to Book'
                      : 'Proceed to Paystack / Flutterwave Checkout'}
                </button>
              </div>
            )}

            {/* HOTEL UNIFIED SUMMARY */}
            {listing.sector === 'hotels' && hotelSummary && (
              <div className="space-y-4">
                <div>
                  <span className="block text-[11px] font-semibold text-slate-500 mb-1.5">
                    Hotel Stay Mode ({formatStayDurationLabel(hotelUnit, hotelCount)})
                  </span>
                  <div className="grid grid-cols-2 gap-2">
                    {(
                      [
                        { unit: 'night', label: 'Per Night' },
                        { unit: 'month', label: 'Months' },
                      ] as const
                    ).map((opt) => (
                      <button
                        key={opt.unit}
                        type="button"
                        onClick={() => updateStayDuration(checkIn, opt.unit, hotelCount, 'hotels')}
                        className={`rounded-xl border py-2 text-xs font-bold transition-colors ${
                          hotelUnit === opt.unit
                            ? 'border-[#5B21B6] bg-[#5B21B6] text-white'
                            : 'border-slate-200 text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-300'
                        }`}
                      >
                        {opt.label}
                      </button>
                    ))}
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
                  <div>
                    <label htmlFor="ht-in" className="block text-[11px] font-semibold text-slate-500 mb-1">
                      Check-In
                    </label>
                    <input
                      id="ht-in"
                      type="date"
                      value={checkIn}
                      onChange={(e) => {
                        setCheckIn(e.target.value);
                        setCheckOut(
                          computeCheckOutFromDuration(e.target.value, hotelUnit, hotelCount).checkOutIso
                        );
                      }}
                      className="h-10 w-full rounded-xl border border-slate-200 bg-white px-2 text-xs font-semibold dark:border-slate-700 dark:bg-slate-950 dark:text-white"
                    />
                  </div>
                  <div>
                    <label htmlFor="ht-count" className="block text-[11px] font-semibold text-slate-500 mb-1">
                      {hotelUnit === 'month' ? 'Months' : 'Nights'}
                    </label>
                    <input
                      id="ht-count"
                      type="number"
                      min={1}
                      max={hotelUnit === 'month' ? 12 : 90}
                      value={hotelCount}
                      onChange={(e) =>
                        updateStayDuration(checkIn, hotelUnit, Number(e.target.value), 'hotels')
                      }
                      className="h-10 w-full rounded-xl border border-slate-200 bg-white px-2.5 font-mono text-xs font-bold tabular-nums dark:border-slate-700 dark:bg-slate-950 dark:text-white"
                    />
                  </div>
                  <div>
                    <label htmlFor="ht-out" className="block text-[11px] font-semibold text-slate-500 mb-1">
                      Check-Out
                    </label>
                    <input
                      id="ht-out"
                      type="date"
                      value={checkOut}
                      onChange={(e) => setCheckOut(e.target.value)}
                      className="h-10 w-full rounded-xl border border-slate-200 bg-white px-2 text-xs font-semibold dark:border-slate-700 dark:bg-slate-950 dark:text-white"
                    />
                  </div>
                  <div>
                    <label htmlFor="ht-gst" className="block text-[11px] font-semibold text-slate-500 mb-1">
                      Guests
                    </label>
                    <input
                      id="ht-gst"
                      type="number"
                      min={1}
                      max={12}
                      value={hotelGuests}
                      onChange={(e) => setHotelGuests(Number(e.target.value))}
                      className="h-10 w-full rounded-xl border border-slate-200 bg-white px-2.5 text-xs font-semibold dark:border-slate-700 dark:bg-slate-950 dark:text-white"
                    />
                  </div>
                </div>

                <div className="space-y-2 rounded-xl bg-slate-50 p-4 text-xs tabular-nums dark:bg-slate-950">
                  <div className="flex justify-between">
                    <span>Selected Rooms ({hotelSummary.totalRooms}) × {hotelSummary.nights} night(s)</span>
                    <span className="font-semibold">{formatPrice(hotelSummary.accommodationSubtotal)}</span>
                  </div>
                  <div className="flex justify-between">
                    <span>VAT & Tourism Levy (7.5%)</span>
                    <span className="font-semibold">{formatPrice(hotelSummary.vatAndTourismLevy)}</span>
                  </div>
                  <div className="flex justify-between border-t border-slate-200 pt-2 text-sm font-extrabold text-violet-700 dark:border-slate-800 dark:text-violet-400">
                    <span>Unified Hotel Total</span>
                    <span>{formatPrice(hotelSummary.grandTotal)}</span>
                  </div>
                </div>

                <button
                  type="button"
                  disabled={hotelSummary.totalRooms === 0}
                  onClick={() => {
                    if (!user.isAuthenticated || !isUserEmailVerified) {
                      showToast(
                        !user.isAuthenticated
                          ? 'Sign in or create an account before placing an order.'
                          : 'Complete email verification before booking.',
                        'info'
                      );
                      openAuthModal();
                      return;
                    }
                    setCheckoutError('');
                    setConfirmedRef(null);
                    setConfirmedBookingMeta(null);
                    setCheckoutModalOpen(true);
                  }}
                  className="w-full rounded-xl bg-[#5B21B6] py-3 text-sm font-semibold text-white transition-colors hover:bg-[#7C3AED] disabled:opacity-50"
                >
                  {hotelSummary.totalRooms === 0
                    ? 'Select at least 1 room category'
                    : !user.isAuthenticated
                      ? 'Sign In to Reserve Rooms'
                      : `Reserve ${hotelSummary.totalRooms} Room(s) Now`}
                </button>

                <button
                  type="button"
                  onClick={() => {
                    setInspectionDefaultMode('physical');
                    setInspectionModalOpen(true);
                  }}
                  className="flex w-full items-center justify-center gap-2 rounded-xl border border-slate-200 py-2.5 text-xs font-semibold text-slate-800 transition-colors hover:border-[#5B21B6] hover:bg-slate-50 dark:border-slate-700 dark:text-white dark:hover:bg-slate-800"
                >
                  <Calendar className="h-4 w-4 text-[#5B21B6] dark:text-violet-400" />
                  Book Physical / Virtual Inspection
                </button>
              </div>
            )}

            {/* LAND / PROPERTY / HOSTEL PRIMARY ACTIONS */}
            {(listing.sector === 'land' ||
              listing.sector === 'properties' ||
              listing.sector === 'hostels') && (
              <div className="space-y-2.5">
                {listing.sector === 'hostels' && (
                  <button
                    type="button"
                    onClick={() => {
                      if (!user.isAuthenticated || !isUserEmailVerified) {
                        showToast(
                          !user.isAuthenticated
                            ? 'Sign in or create an account before placing a hostel reservation.'
                            : 'Complete email verification before booking.',
                          'info'
                        );
                        openAuthModal();
                        return;
                      }
                      setCheckoutError('');
                      setConfirmedRef(null);
                      setConfirmedBookingMeta(null);
                      setCheckoutModalOpen(true);
                    }}
                    className="w-full rounded-xl bg-[#5B21B6] py-3 text-sm font-semibold text-white transition-colors hover:bg-[#7C3AED]"
                  >
                    {!user.isAuthenticated
                      ? 'Sign In to Reserve Hostel'
                      : `Reserve Hostel Room (${formatPrice(listing.price)})`}
                  </button>
                )}

                <button
                  type="button"
                  onClick={() => {
                    setInspectionDefaultMode('physical');
                    setInspectionModalOpen(true);
                  }}
                  className={`flex w-full items-center justify-center gap-2 rounded-xl py-3 text-sm font-semibold transition-colors ${
                    listing.sector === 'hostels'
                      ? 'border border-slate-200 text-slate-800 hover:bg-slate-50 dark:border-slate-700 dark:text-white dark:hover:bg-slate-800'
                      : 'bg-[#5B21B6] text-white hover:bg-[#7C3AED]'
                  }`}
                >
                  <Calendar className="h-4 w-4" />
                  {listing.sector === 'properties'
                    ? 'Book Physical / Virtual Inspection'
                    : 'Book Inspection'}
                </button>

                {listing.sector === 'land' && (
                  <button
                    type="button"
                    onClick={() => {
                      if (!user.isAuthenticated) {
                        showToast('Sign in or create an account before making an offer.', 'info');
                        openAuthModal();
                        return;
                      }
                      setOfferModalOpen(true);
                    }}
                    className="flex w-full items-center justify-center gap-2 rounded-xl border border-slate-200 py-3 text-sm font-semibold text-slate-800 transition-colors hover:bg-slate-50 dark:border-slate-700 dark:text-white dark:hover:bg-slate-800"
                  >
                    <FileText className="h-4 w-4 text-violet-700 dark:text-violet-400" />
                    Make an Offer
                  </button>
                )}
              </div>
            )}

            {/* Partner Contact & Compliance Actions */}
            <div className="space-y-3 border-t border-slate-100 pt-4 dark:border-slate-800">
              <div className="flex flex-col gap-3 text-xs">
                <div>
                  <div className="font-bold text-slate-900 dark:text-white">
                    {listing.partner.company}
                  </div>
                  <div className="text-slate-500 dark:text-slate-400">
                    Rep: {listing.partner.name} · Response {listing.partner.responseRate}
                  </div>
                </div>
                <div className="grid grid-cols-1 gap-2 sm:grid-cols-3">
                  <button
                    type="button"
                    onClick={() => void openChatForListing(listing)}
                    className="inline-flex items-center justify-center gap-1.5 rounded-xl bg-[#5B21B6] px-3 py-2.5 text-xs font-bold text-white transition-colors hover:bg-[#7C3AED]"
                  >
                    <MessageSquare className="h-3.5 w-3.5" />
                    Live Chat
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      if (!user.isAuthenticated) {
                        showToast('Sign in first to send a formal enquiry.', 'info');
                        openAuthModal();
                        return;
                      }
                      setEnquiryModalOpen(true);
                    }}
                    className="inline-flex items-center justify-center gap-1.5 rounded-xl border border-slate-200 px-3 py-2.5 text-xs font-bold text-slate-800 transition-colors hover:bg-slate-50 dark:border-slate-700 dark:text-slate-100 dark:hover:bg-slate-800"
                  >
                    <Send className="h-3.5 w-3.5 text-violet-700 dark:text-violet-400" />
                    Enquiry
                  </button>
                  {buildWhatsAppUrl(
                    listing.partner.whatsapp || listing.partner.phone,
                    `Hello ${listing.partner.name}, I saw "${listing.title}" (${listing.location.city}) on SMART ASSETZ and would like more details.`
                  ) ? (
                    <a
                      href={buildWhatsAppUrl(
                        listing.partner.whatsapp || listing.partner.phone,
                        `Hello ${listing.partner.name}, I saw "${listing.title}" (${listing.location.city}) on SMART ASSETZ and would like more details.`
                      )}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center justify-center gap-1.5 rounded-xl bg-[#059669] px-3 py-2.5 text-xs font-bold text-white transition-colors hover:bg-emerald-700"
                    >
                      <MessageCircle className="h-3.5 w-3.5" />
                      WhatsApp
                    </a>
                  ) : (
                    <button
                      type="button"
                      onClick={() => void openChatForListing(listing)}
                      className="inline-flex items-center justify-center gap-1.5 rounded-xl bg-[#059669] px-3 py-2.5 text-xs font-bold text-white transition-colors hover:bg-emerald-700"
                    >
                      <MessageCircle className="h-3.5 w-3.5" />
                      Message Host
                    </button>
                  )}
                </div>
              </div>

              <button
                type="button"
                onClick={() => setReportModalOpen(true)}
                className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-500 hover:text-red-600 dark:text-slate-400"
              >
                <Flag className="h-3.5 w-3.5" />
                Report Suspicious Listing
              </button>
            </div>
          </div>
        </aside>
      </div>

      {/* PHYSICAL & VIRTUAL INSPECTION BOOKING CALENDAR MODAL */}
      <InspectionBookingModal
        listing={listing}
        isOpen={inspectionModalOpen}
        defaultMode={inspectionDefaultMode}
        onClose={() => setInspectionModalOpen(false)}
      />

      {/* MAKE AN OFFER MODAL (with Google Docs Export) */}
      {offerModalOpen && (
        <div role="dialog" aria-modal="true" className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4 backdrop-blur-xs">
          <div className="w-full max-w-md rounded-2xl border border-slate-200 bg-white p-6 shadow-xl dark:border-slate-800 dark:bg-slate-900">
            <div className="flex items-center justify-between mb-4">
              <h3 className="font-display text-lg font-bold text-slate-900 dark:text-white">
                Submit Acquisition Offer
              </h3>
              <button type="button" onClick={() => setOfferModalOpen(false)} aria-label="Close">
                <X className="h-5 w-5 text-slate-400" />
              </button>
            </div>
            <form onSubmit={(e) => handleOfferSubmit(e, false)} className="space-y-3">
              <div>
                <label className="block text-xs font-semibold mb-1">Offered Amount (₦)</label>
                <input type="number" value={offerAmount} onChange={(e) => setOfferAmount(e.target.value)} required className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm tabular-nums dark:border-slate-700 dark:bg-slate-950" />
              </div>
              <div>
                <label className="block text-xs font-semibold mb-1">Payment Terms</label>
                <select value={offerTerms} onChange={(e) => setOfferTerms(e.target.value as typeof offerTerms)} className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-950">
                  <option value="Outright Payment">Outright Payment</option>
                  <option value="3-Month Installment">3-Month Installment</option>
                  <option value="6-Month Milestone">6-Month Milestone</option>
                </select>
              </div>
              <div>
                <label className="block text-xs font-semibold mb-1">Buyer Name</label>
                <input type="text" value={offerName} onChange={(e) => setOfferName(e.target.value)} required className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-950" />
              </div>
              <div>
                <label className="block text-xs font-semibold mb-1">Phone Number</label>
                <input type="text" value={offerPhone} onChange={(e) => setOfferPhone(e.target.value)} required className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-950" />
              </div>
              <div className="flex flex-col gap-2 pt-2">
                <button type="submit" className="w-full rounded-xl bg-[#5B21B6] py-2.5 text-sm font-semibold text-white hover:bg-[#7C3AED]">
                  Submit Offer
                </button>
                <button
                  type="button"
                  disabled={isWorkspaceBusy}
                  onClick={(e) => handleOfferSubmit(e as unknown as React.FormEvent, true)}
                  className="w-full rounded-xl border border-slate-200 py-2.5 text-xs font-semibold text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-200 dark:hover:bg-slate-800"
                >
                  {isWorkspaceBusy ? 'Creating Google Doc...' : 'Submit & Generate Google Docs Offer Letter'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* REPORT SUSPICIOUS LISTING MODAL */}
      {reportModalOpen && (
        <div role="dialog" aria-modal="true" className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4 backdrop-blur-xs">
          <div className="w-full max-w-md rounded-2xl border border-slate-200 bg-white p-6 shadow-xl dark:border-slate-800 dark:bg-slate-900">
            <div className="flex items-center justify-between mb-3">
              <h3 className="font-display text-lg font-bold text-slate-900 dark:text-white">
                Report Suspicious Listing
              </h3>
              <button type="button" onClick={() => setReportModalOpen(false)} aria-label="Close">
                <X className="h-5 w-5 text-slate-400" />
              </button>
            </div>
            <form onSubmit={handleReportSubmit} className="space-y-3">
              <textarea
                rows={3}
                required
                value={reportReason}
                onChange={(e) => setReportReason(e.target.value)}
                placeholder="Describe duplicate title, wrong location, or mismatched fee claims..."
                className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-950"
              />
              <button type="submit" className="w-full rounded-xl bg-red-600 py-2.5 text-sm font-semibold text-white hover:bg-red-700">
                Submit to SMART ASSETZ Audit Desk
              </button>
            </form>
          </div>
        </div>
      )}

      {/* PAYSTACK / FLUTTERWAVE CHECKOUT MODAL */}
      {checkoutModalOpen && (
        <div role="dialog" aria-modal="true" className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/65 p-4 backdrop-blur-xs">
          <div className="w-full max-w-md rounded-2xl border border-slate-200 bg-white p-6 shadow-2xl dark:border-slate-800 dark:bg-slate-900">
            <div className="flex items-center justify-between mb-4">
              <h3 className="font-display text-lg font-bold text-slate-900 dark:text-white">
                {confirmedRef ? 'Reservation Confirmed' : 'SMART ASSETZ Checkout'}
              </h3>
              <button type="button" onClick={() => setCheckoutModalOpen(false)} aria-label="Close">
                <X className="h-5 w-5 text-slate-400" />
              </button>
            </div>

            {!confirmedRef ? (
              <div className="space-y-4">
                <div className="rounded-xl bg-slate-50 p-4 text-xs dark:bg-slate-950">
                  <div className="font-bold text-slate-900 dark:text-white">{listing.title}</div>
                  <div className="mt-1 text-slate-500">
                    Total Payable:{' '}
                    <span className="font-bold text-violet-700 tabular-nums dark:text-violet-400">
                      {formatPrice(
                        listing.sector === 'shortlets' && stayCalc
                          ? stayCalc.grandTotal
                          : listing.sector === 'hotels' && hotelSummary
                          ? hotelSummary.grandTotal
                          : listing.price
                      )}
                    </span>
                    {currency !== 'NGN' && (
                      <div className="mt-1 text-[11px] text-slate-500 tabular-nums">
                        Paystack / Flutterwave settles in NGN:{' '}
                        {formatNaira(
                          listing.sector === 'shortlets' && stayCalc
                            ? stayCalc.grandTotal
                            : listing.sector === 'hotels' && hotelSummary
                            ? hotelSummary.grandTotal
                            : listing.price
                        )}
                      </div>
                    )}
                  </div>
                </div>

                <div>
                  <span className="block text-xs font-semibold mb-2">Select Nigerian Payment Gateway</span>
                  <div className="grid grid-cols-2 gap-2">
                    {(['Paystack', 'Flutterwave'] as const).map((gw) => (
                      <button
                        key={gw}
                        type="button"
                        onClick={() => setPaymentProvider(gw)}
                        className={`rounded-xl border py-2.5 text-xs font-bold ${
                          paymentProvider === gw
                            ? 'border-violet-700 bg-violet-50 text-violet-900 dark:bg-violet-950/50 dark:text-violet-200'
                            : 'border-slate-200 text-slate-700 dark:border-slate-700 dark:text-slate-300'
                        }`}
                      >
                        {gw}
                      </button>
                    ))}
                  </div>
                </div>

                {checkoutError && (
                  <p className="text-xs font-semibold text-red-600">{checkoutError}</p>
                )}

                <button
                  type="button"
                  disabled={isCheckoutBusy}
                  onClick={handleConfirmBookingCheckout}
                  className="w-full rounded-xl bg-[#059669] py-3 text-sm font-bold text-white hover:bg-emerald-700 disabled:opacity-60"
                >
                  {isCheckoutBusy ? 'Verifying & Confirming...' : `Pay Now with ${paymentProvider}`}
                </button>
              </div>
            ) : (
              <div className="space-y-4 text-center">
                <CheckCircle2 className="mx-auto h-12 w-12 text-[#059669]" />
                <div>
                  <div className="inline-flex items-center gap-1.5 rounded-full bg-emerald-50 px-3 py-1 text-[11px] font-bold text-[#059669] dark:bg-emerald-500/15 dark:text-emerald-300">
                    <ShieldCheck className="h-3.5 w-3.5" />
                    {confirmedBookingMeta?.mode === 'paystack_verified'
                      ? 'Verified via Paystack'
                      : 'Escrow Reservation Confirmed'}
                  </div>
                  <div className="mt-2 text-xs text-slate-500">Booking Reference</div>
                  <div className="mt-1 font-mono text-xl font-extrabold text-slate-900 dark:text-white">
                    {confirmedRef}
                  </div>
                </div>
                <div className="inline-flex items-center justify-center gap-1.5 rounded-xl bg-slate-50 px-3 py-2 text-[11px] font-semibold text-slate-700 dark:bg-slate-950 dark:text-slate-300">
                  <MailCheck className="h-3.5 w-3.5 text-[#5B21B6] dark:text-violet-400" />
                  {confirmedBookingMeta?.emailSent
                    ? 'Receipt emailed to your inbox'
                    : 'In-app receipt saved & WhatsApp concierge backup ready'}
                </div>
                <p className="text-xs text-slate-600 dark:text-slate-400">
                  Saved to your Account Hub under Active Bookings & Payment History.
                </p>
                <div className="flex flex-col gap-2">
                  <a
                    href={confirmedBookingMeta?.whatsappBackupUrl || 'https://wa.me/2348063844056'}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex w-full items-center justify-center gap-1.5 rounded-xl bg-[#059669] py-2.5 text-xs font-bold text-white hover:bg-emerald-700"
                  >
                    <MessageCircle className="h-3.5 w-3.5" />
                    Confirm on WhatsApp
                    <ExternalLink className="h-3 w-3" />
                  </a>
                  <button
                    type="button"
                    disabled={isWorkspaceBusy}
                    onClick={handleSaveReceiptToDocs}
                    className="w-full rounded-xl border border-slate-200 py-2.5 text-xs font-semibold text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-200"
                  >
                    {isWorkspaceBusy ? 'Saving to Google Docs...' : 'Save Receipt to Google Docs'}
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setCheckoutModalOpen(false);
                      navigate('/account?tab=bookings');
                    }}
                    className="w-full rounded-xl bg-[#5B21B6] py-2.5 text-xs font-semibold text-white"
                  >
                    View Booking in Account Hub
                  </button>
                </div>
              </div>
            )}
          </div>
        </div>
      )}
      {/* PARTNER ENQUIRY MODAL */}
      {enquiryModalOpen && (
        <div role="dialog" aria-modal="true" className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4 backdrop-blur-xs">
          <div className="w-full max-w-md rounded-2xl border border-slate-200 bg-white p-6 shadow-xl dark:border-slate-800 dark:bg-slate-900">
            <div className="flex items-center justify-between mb-3">
              <div>
                <h3 className="font-display text-lg font-bold text-slate-900 dark:text-white">
                  Send Partner Enquiry
                </h3>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  Direct alert to {listing.partner.company}
                </p>
              </div>
              <button type="button" onClick={() => setEnquiryModalOpen(false)} aria-label="Close">
                <X className="h-5 w-5 text-slate-400" />
              </button>
            </div>
            <form
              onSubmit={async (e) => {
                e.preventDefault();
                if (!enquiryMessage.trim()) return;
                setEnquiryBusy(true);
                try {
                  await sendPartnerEnquiry({
                    listing,
                    senderName: user.fullName || user.name || 'Guest Buyer',
                    senderPhone: user.phone || 'Not provided',
                    message: enquiryMessage.trim(),
                  });
                  setEnquiryMessage('');
                  setEnquiryModalOpen(false);
                } catch (err) {
                  showToast(
                    err instanceof Error ? err.message : 'Unable to deliver enquiry right now.',
                    'error'
                  );
                } finally {
                  setEnquiryBusy(false);
                }
              }}
              className="space-y-3"
            >
              <textarea
                rows={4}
                required
                value={enquiryMessage}
                onChange={(e) => setEnquiryMessage(e.target.value)}
                placeholder="Ask about availability, title documents, payment plans, or move-in readiness..."
                className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-950 dark:text-white"
              />
              <button
                type="submit"
                disabled={enquiryBusy}
                className="w-full rounded-xl bg-[#5B21B6] py-2.5 text-sm font-semibold text-white hover:bg-[#7C3AED] disabled:opacity-60"
              >
                {enquiryBusy ? 'Sending Push Alert...' : 'Send Enquiry to Partner'}
              </button>
            </form>
          </div>
        </div>
      )}
      {/* 360-DEGREE VIRTUAL TOUR MODAL VIEWER */}
      {has360Tour && (
        <VirtualTour360Modal
          listing={listing}
          isOpen={virtualTourOpen}
          onClose={() => setVirtualTourOpen(false)}
          onBookInspection={() => {
            setVirtualTourOpen(false);
            setInspectionDefaultMode('virtual');
            setInspectionModalOpen(true);
          }}
          onChatPartner={() => {
            setVirtualTourOpen(false);
            void openChatForListing(listing);
          }}
        />
      )}
    </div>
  );
};
