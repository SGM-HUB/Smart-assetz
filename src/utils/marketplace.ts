import {
  HotelRoomCategory,
  InspectionMode,
  InspectionRequest,
  Listing,
  MarketplaceFilters,
  PropertyTransactionMode,
  SectorType,
  StayDurationUnit,
  SupportedCurrency,
  VirtualInspectionPlatform,
  VirtualTourScene,
} from '../types/marketplace';

export const CURRENCY_META: Record<
  SupportedCurrency,
  { code: SupportedCurrency; symbol: string; name: string; locale: string }
> = {
  NGN: { code: 'NGN', symbol: '₦', name: 'Nigerian Naira', locale: 'en-NG' },
  USD: { code: 'USD', symbol: '$', name: 'US Dollar', locale: 'en-US' },
  GBP: { code: 'GBP', symbol: '£', name: 'British Pound', locale: 'en-GB' },
  EUR: { code: 'EUR', symbol: '€', name: 'Euro', locale: 'en-IE' },
};

export const DEFAULT_NGN_FX_RATES: Record<SupportedCurrency, number> = {
  NGN: 1,
  USD: 1 / 1600,
  GBP: 1 / 2030,
  EUR: 1 / 1720,
};

export function formatNaira(amount: number, compact = false): string {
  if (!Number.isFinite(amount)) return '₦0';
  if (compact) {
    if (amount >= 1_000_000_000) {
      return `₦${parseFloat((amount / 1_000_000_000).toFixed(2))}B`;
    }
    if (amount >= 1_000_000) {
      return `₦${parseFloat((amount / 1_000_000).toFixed(1))}M`;
    }
    if (amount >= 1_000) {
      return `₦${Math.round(amount / 1_000)}K`;
    }
  }
  return `₦${Math.round(amount).toLocaleString('en-NG')}`;
}

export function convertFromNaira(
  amountNaira: number,
  currency: SupportedCurrency,
  rates: Record<SupportedCurrency, number> = DEFAULT_NGN_FX_RATES
): number {
  if (!Number.isFinite(amountNaira)) return 0;
  if (currency === 'NGN') return amountNaira;
  const rate = rates[currency];
  const safeRate = Number.isFinite(rate) && rate > 0 ? rate : DEFAULT_NGN_FX_RATES[currency];
  return amountNaira * safeRate;
}

export function convertToNaira(
  amountInCurrency: number,
  currency: SupportedCurrency,
  rates: Record<SupportedCurrency, number> = DEFAULT_NGN_FX_RATES
): number {
  if (!Number.isFinite(amountInCurrency)) return 0;
  if (currency === 'NGN') return amountInCurrency;
  const rate = rates[currency];
  const safeRate = Number.isFinite(rate) && rate > 0 ? rate : DEFAULT_NGN_FX_RATES[currency];
  return amountInCurrency / safeRate;
}

export function formatCurrencyAmount(
  amount: number,
  currency: SupportedCurrency,
  compact = false
): string {
  if (currency === 'NGN') {
    return formatNaira(amount, compact);
  }
  const meta = CURRENCY_META[currency];
  if (!Number.isFinite(amount)) return `${meta.symbol}0`;
  const abs = Math.abs(amount);
  const sign = amount < 0 ? '-' : '';
  if (compact) {
    if (abs >= 1_000_000_000) {
      return `${sign}${meta.symbol}${parseFloat((abs / 1_000_000_000).toFixed(2))}B`;
    }
    if (abs >= 1_000_000) {
      return `${sign}${meta.symbol}${parseFloat((abs / 1_000_000).toFixed(1))}M`;
    }
    if (abs >= 10_000) {
      return `${sign}${meta.symbol}${parseFloat((abs / 1_000).toFixed(1))}K`;
    }
  }
  const maxFrac = abs > 0 && abs < 100 ? 2 : 0;
  return `${sign}${meta.symbol}${abs.toLocaleString(meta.locale, {
    minimumFractionDigits: 0,
    maximumFractionDigits: maxFrac,
  })}`;
}

export function formatConvertedFromNaira(
  amountNaira: number,
  currency: SupportedCurrency,
  rates: Record<SupportedCurrency, number> = DEFAULT_NGN_FX_RATES,
  compact = false
): string {
  if (currency === 'NGN') {
    return formatNaira(amountNaira, compact);
  }
  const converted = convertFromNaira(amountNaira, currency, rates);
  return formatCurrencyAmount(converted, currency, compact);
}

export interface MortgagePlanBreakdown {
  propertyPriceNaira: number;
  downPaymentPct: number;
  downPaymentNaira: number;
  financedPrincipalNaira: number;
  months: number;
  annualInterestPct: number;
  monthlyInstallmentNaira: number;
  totalInterestNaira: number;
  totalRepaymentNaira: number;
}

export function calculateMortgagePlan(
  propertyPriceNaira: number,
  downPaymentPct = 20,
  months = 60,
  annualInterestPct = 14
): MortgagePlanBreakdown {
  const safePrice = Math.max(0, Number.isFinite(propertyPriceNaira) ? propertyPriceNaira : 0);
  const clampedDownPct = Math.min(90, Math.max(0, Number.isFinite(downPaymentPct) ? downPaymentPct : 0));
  const safeMonths = Math.max(1, Math.min(360, Math.round(Number.isFinite(months) ? months : 12)));
  const safeApr = Math.max(0, Math.min(60, Number.isFinite(annualInterestPct) ? annualInterestPct : 0));

  const downPaymentNaira = Math.round((safePrice * clampedDownPct) / 100);
  const financedPrincipalNaira = Math.max(0, safePrice - downPaymentNaira);

  let monthlyInstallmentNaira = 0;
  if (financedPrincipalNaira > 0) {
    if (safeApr === 0) {
      monthlyInstallmentNaira = Math.round(financedPrincipalNaira / safeMonths);
    } else {
      const monthlyRate = safeApr / 100 / 12;
      const factor = Math.pow(1 + monthlyRate, safeMonths);
      monthlyInstallmentNaira = Math.round(
        (financedPrincipalNaira * monthlyRate * factor) / (factor - 1)
      );
    }
  }

  const totalFinancedPayback = monthlyInstallmentNaira * safeMonths;
  const totalInterestNaira = Math.max(0, totalFinancedPayback - financedPrincipalNaira);
  const totalRepaymentNaira = downPaymentNaira + totalFinancedPayback;

  return {
    propertyPriceNaira: Math.round(safePrice),
    downPaymentPct: clampedDownPct,
    downPaymentNaira,
    financedPrincipalNaira,
    months: safeMonths,
    annualInterestPct: safeApr,
    monthlyInstallmentNaira,
    totalInterestNaira,
    totalRepaymentNaira,
  };
}

export interface PropertyPackageBreakdown {
  baseAmount: number;
  cautionFee: number;
  agencyFee: number;
  legalFee: number;
  totalPackage: number;
}

export function calculatePropertyPackage(
  baseAmount: number,
  mode: PropertyTransactionMode,
  cautionFeePct = 10,
  agencyFeePct = 10,
  legalFeePct = 5
): PropertyPackageBreakdown {
  const safeBase = Math.max(0, Math.round(baseAmount));
  // For outright property purchases, caution deposit is typically 0; agency & legal still apply.
  const effectiveCautionPct = mode === 'buy' ? 0 : cautionFeePct;
  const cautionFee = Math.round((safeBase * effectiveCautionPct) / 100);
  const agencyFee = Math.round((safeBase * agencyFeePct) / 100);
  const legalFee = Math.round((safeBase * legalFeePct) / 100);

  return {
    baseAmount: safeBase,
    cautionFee,
    agencyFee,
    legalFee,
    totalPackage: safeBase + cautionFee + agencyFee + legalFee,
  };
}

export interface StayCheckoutBreakdown {
  nights: number;
  weekdayNights: number;
  weekendNights: number;
  accommodationTotal: number;
  cautionDeposit: number;
  serviceFee: number;
  grandTotal: number;
  hasBlockedOverlap: boolean;
  overlappingDates: string[];
  isValid: boolean;
  errorMessage?: string;
}

function parseIsoDateUtc(dateStr: string): Date | null {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(dateStr)) return null;
  const [y, m, d] = dateStr.split('-').map(Number);
  const date = new Date(Date.UTC(y, m - 1, d));
  if (
    date.getUTCFullYear() !== y ||
    date.getUTCMonth() !== m - 1 ||
    date.getUTCDate() !== d
  ) {
    return null;
  }
  return date;
}

function toIsoDateUtc(date: Date): string {
  return date.toISOString().slice(0, 10);
}

export function getMergedBlockedDates(listing: Listing): string[] {
  const manualBlocked = listing.shortletDetails?.blockedDates || [];
  const booked = (listing.bookedDateRanges || []).flatMap((r) => {
    const start = parseIsoDateUtc(r.checkIn);
    const end = parseIsoDateUtc(r.checkOut);
    if (!start || !end) return [];
    const days = Math.round((end.getTime() - start.getTime()) / (1000 * 60 * 60 * 24));
    const list: string[] = [];
    for (let i = 0; i < days; i++) {
      list.push(toIsoDateUtc(new Date(start.getTime() + i * 24 * 60 * 60 * 1000)));
    }
    return list;
  });
  return Array.from(new Set([...manualBlocked, ...booked]));
}

export function calculateStayCheckout(
  checkIn: string,
  checkOut: string,
  dailyRate: number,
  weekendRate: number,
  cautionDeposit: number,
  blockedDates: string[] = []
): StayCheckoutBreakdown {
  const start = parseIsoDateUtc(checkIn);
  const end = parseIsoDateUtc(checkOut);

  if (!start || !end) {
    return {
      nights: 0,
      weekdayNights: 0,
      weekendNights: 0,
      accommodationTotal: 0,
      cautionDeposit,
      serviceFee: 0,
      grandTotal: 0,
      hasBlockedOverlap: false,
      overlappingDates: [],
      isValid: false,
      errorMessage: 'Select valid check-in and check-out dates.',
    };
  }

  const diffDays = Math.round((end.getTime() - start.getTime()) / (1000 * 60 * 60 * 24));
  if (diffDays <= 0) {
    return {
      nights: 0,
      weekdayNights: 0,
      weekendNights: 0,
      accommodationTotal: 0,
      cautionDeposit,
      serviceFee: 0,
      grandTotal: 0,
      hasBlockedOverlap: false,
      overlappingDates: [],
      isValid: false,
      errorMessage: 'Check-out date must be at least 1 night after check-in.',
    };
  }

  const blockedSet = new Set(blockedDates);
  const overlappingDates: string[] = [];
  let weekdayNights = 0;
  let weekendNights = 0;

  for (let i = 0; i < diffDays; i++) {
    const cur = new Date(start.getTime() + i * 24 * 60 * 60 * 1000);
    const iso = toIsoDateUtc(cur);
    if (blockedSet.has(iso)) {
      overlappingDates.push(iso);
    }
    const dayOfWeek = cur.getUTCDay(); // 5 = Fri, 6 = Sat
    if (dayOfWeek === 5 || dayOfWeek === 6) {
      weekendNights += 1;
    } else {
      weekdayNights += 1;
    }
  }

  const accommodationTotal = weekdayNights * dailyRate + weekendNights * weekendRate;
  const serviceFee = Math.round(accommodationTotal * 0.04);
  const grandTotal = accommodationTotal + cautionDeposit + serviceFee;
  const hasBlockedOverlap = overlappingDates.length > 0;

  return {
    nights: diffDays,
    weekdayNights,
    weekendNights,
    accommodationTotal,
    cautionDeposit,
    serviceFee,
    grandTotal,
    hasBlockedOverlap,
    overlappingDates,
    isValid: !hasBlockedOverlap,
    errorMessage: hasBlockedOverlap
      ? `Selected range includes unavailable date(s): ${overlappingDates.join(', ')}`
      : undefined,
  };
}

export interface HotelSummaryBreakdown {
  totalRooms: number;
  nights: number;
  accommodationSubtotal: number;
  vatAndTourismLevy: number;
  grandTotal: number;
}

export function calculateHotelSummary(
  selections: { category: HotelRoomCategory; quantity: number }[],
  nights: number
): HotelSummaryBreakdown {
  const safeNights = Math.max(1, nights);
  let totalRooms = 0;
  let accommodationSubtotal = 0;

  for (const item of selections) {
    const qty = Math.max(0, Math.min(item.quantity, item.category.roomsRemaining));
    totalRooms += qty;
    accommodationSubtotal += qty * item.category.nightlyRate * safeNights;
  }

  const vatAndTourismLevy = Math.round(accommodationSubtotal * 0.075);
  return {
    totalRooms,
    nights: safeNights,
    accommodationSubtotal,
    vatAndTourismLevy,
    grandTotal: accommodationSubtotal + vatAndTourismLevy,
  };
}

export function getDaysPerDurationUnit(unit: StayDurationUnit): number {
  switch (unit) {
    case 'week':
      return 7;
    case 'month':
      return 30;
    case 'year':
      return 365;
    case 'night':
    default:
      return 1;
  }
}

export function computeCheckOutFromDuration(
  checkInIso: string,
  unit: StayDurationUnit,
  count: number
): { checkOutIso: string; totalNights: number } {
  const start = parseIsoDateUtc(checkInIso) || new Date();
  const safeCount = Math.max(1, Math.round(count || 1));
  const totalNights = safeCount * getDaysPerDurationUnit(unit);
  const end = new Date(start.getTime() + totalNights * 24 * 60 * 60 * 1000);
  return {
    checkOutIso: toIsoDateUtc(end),
    totalNights,
  };
}

export function formatStayDurationLabel(unit: StayDurationUnit, count: number): string {
  const safeCount = Math.max(1, Math.round(count || 1));
  const labels: Record<StayDurationUnit, [string, string]> = {
    night: ['Night', 'Nights'],
    week: ['Week', 'Weeks'],
    month: ['Month', 'Months'],
    year: ['Year', 'Years'],
  };
  const [singular, plural] = labels[unit] || labels.night;
  return `${safeCount} ${safeCount === 1 ? singular : plural}`;
}

export function generateBookingReference(sector: SectorType, seedNum?: number): string {
  const prefixMap: Record<SectorType, string> = {
    land: 'SA-LN',
    properties: 'SA-PR',
    hostels: 'SA-HS',
    shortlets: 'SA-SH',
    hotels: 'SA-HT',
  };
  const code =
    seedNum !== undefined
      ? String(seedNum).padStart(6, '0')
      : String(Math.floor(100000 + Math.random() * 900000));
  return `${prefixMap[sector]}-${code}`;
}

export function filterListings(listings: Listing[], filters: MarketplaceFilters): Listing[] {
  return listings.filter((item) => {
    if (filters.sector && item.sector !== filters.sector) return false;

    if (filters.city && filters.city !== 'All' && item.location.city !== filters.city) {
      return false;
    }

    if (filters.neighbourhood && filters.neighbourhood.trim()) {
      const q = filters.neighbourhood.trim().toLowerCase();
      const hay = `${item.location.neighbourhood} ${item.location.address} ${item.location.landmark || ''} ${item.title} ${item.hostelDetails?.institution || ''}`.toLowerCase();
      if (!hay.includes(q)) return false;
    }

    if (filters.minPrice !== undefined && filters.minPrice > 0 && item.price < filters.minPrice) {
      return false;
    }

    if (filters.maxPrice !== undefined && filters.maxPrice > 0 && item.price > filters.maxPrice) {
      return false;
    }

    if (filters.verifiedOnly && item.verificationStatus !== 'verified') {
      return false;
    }

    // Land filters
    if (item.sector === 'land' && item.landDetails) {
      if (
        filters.landCategory &&
        filters.landCategory !== 'All' &&
        item.landDetails.category !== filters.landCategory
      ) {
        return false;
      }
      if (
        filters.minSqm !== undefined &&
        filters.minSqm > 0 &&
        item.landDetails.sizeSqm < filters.minSqm
      ) {
        return false;
      }
      if (filters.negotiableOnly && !item.landDetails.negotiable) {
        return false;
      }
      if (filters.titleDocuments && filters.titleDocuments.length > 0) {
        const hasAllDocs = filters.titleDocuments.every((doc) =>
          item.landDetails!.titleDocuments.includes(doc)
        );
        if (!hasAllDocs) return false;
      }
    }

    // Property filters
    if (item.sector === 'properties' && item.propertyDetails) {
      if (
        filters.transactionMode &&
        filters.transactionMode !== 'All' &&
        item.propertyDetails.transactionMode !== filters.transactionMode
      ) {
        return false;
      }
      if (
        filters.minBedrooms !== undefined &&
        filters.minBedrooms > 0 &&
        item.propertyDetails.bedrooms < filters.minBedrooms
      ) {
        return false;
      }
      if (
        filters.furnishing &&
        filters.furnishing !== 'All' &&
        item.propertyDetails.furnishing !== filters.furnishing
      ) {
        return false;
      }
    }

    // Hostel filters
    if (item.sector === 'hostels' && item.hostelDetails) {
      if (
        filters.institution &&
        filters.institution !== 'All' &&
        item.hostelDetails.institution !== filters.institution
      ) {
        return false;
      }
      if (
        filters.maxDistanceKm !== undefined &&
        filters.maxDistanceKm > 0 &&
        item.hostelDetails.distanceKm > filters.maxDistanceKm
      ) {
        return false;
      }
      if (
        filters.roomCategory &&
        filters.roomCategory !== 'All' &&
        item.hostelDetails.roomCategory !== filters.roomCategory
      ) {
        return false;
      }
      if (
        filters.genderPolicy &&
        filters.genderPolicy !== 'All' &&
        item.hostelDetails.genderPolicy !== filters.genderPolicy
      ) {
        return false;
      }
    }

    // Shortlet filters
    if (item.sector === 'shortlets' && item.shortletDetails) {
      if (
        filters.apartmentType &&
        filters.apartmentType !== 'All' &&
        item.shortletDetails.apartmentType !== filters.apartmentType
      ) {
        return false;
      }
      if (
        filters.guests !== undefined &&
        filters.guests > 0 &&
        item.shortletDetails.maxGuests < filters.guests
      ) {
        return false;
      }
      if (filters.checkIn && filters.checkOut) {
        const check = calculateStayCheckout(
          filters.checkIn,
          filters.checkOut,
          item.shortletDetails.dailyRate,
          item.shortletDetails.weekendRate,
          item.shortletDetails.cautionDeposit,
          getMergedBlockedDates(item)
        );
        if (!check.isValid) return false;
      }
    }

    // Hotel filters
    if (item.sector === 'hotels' && item.hotelDetails) {
      if (
        filters.minStarRating !== undefined &&
        filters.minStarRating > 0 &&
        item.hotelDetails.starRating < filters.minStarRating
      ) {
        return false;
      }
      if (
        filters.requiredFacility &&
        filters.requiredFacility !== 'All' &&
        !item.hotelDetails.facilities.includes(filters.requiredFacility)
      ) {
        return false;
      }
    }

    return true;
  });
}

export interface GlobalSearchParams {
  query?: string;
  sector?: SectorType | 'All';
  city?: string;
  verifiedOnly?: boolean;
}

export function searchGlobalListings(
  listings: Listing[],
  params: GlobalSearchParams
): Listing[] {
  const { query = '', sector = 'All', city = 'All', verifiedOnly = false } = params;
  const tokens = query
    .trim()
    .toLowerCase()
    .split(/\s+/)
    .filter(Boolean);

  return listings.filter((item) => {
    if (sector !== 'All' && item.sector !== sector) {
      return false;
    }

    if (city !== 'All' && item.location.city.toLowerCase() !== city.toLowerCase()) {
      return false;
    }

    if (verifiedOnly && item.verificationStatus !== 'verified') {
      return false;
    }

    if (tokens.length === 0) {
      return true;
    }

    const sectorLabels: Record<SectorType, string> = {
      land: 'land plot acreage estate',
      properties: 'property properties home house flat duplex commercial rental sale',
      hostels: 'hostel hostels student lodge campus',
      shortlets: 'shortlet shortlets airbnb serviced apartment stay',
      hotels: 'hotel hotels suite resort room',
    };

    const searchableParts: string[] = [
      item.title,
      item.description,
      item.sector,
      sectorLabels[item.sector],
      item.location.state,
      item.location.city,
      item.location.neighbourhood,
      item.location.address,
      item.location.landmark || '',
      item.partner.company,
      item.landDetails?.category || '',
      item.landDetails?.topography || '',
      ...(item.landDetails?.titleDocuments || []),
      item.propertyDetails?.propertyType || '',
      item.propertyDetails?.transactionMode?.replace('_', ' ') || '',
      item.propertyDetails?.furnishing || '',
      item.hostelDetails?.institution || '',
      item.hostelDetails?.roomCategory || '',
      item.hostelDetails?.genderPolicy || '',
      ...(item.hostelDetails?.utilities || []),
      item.shortletDetails?.apartmentType || '',
      ...(item.shortletDetails?.amenities || []),
      item.hotelDetails ? `${item.hotelDetails.starRating}-star` : '',
      ...(item.hotelDetails?.facilities || []),
      ...(item.hotelDetails?.roomCategories.map((r) => r.name) || []),
    ];

    const haystack = searchableParts.join(' ').toLowerCase();
    return tokens.every((token) => haystack.includes(token));
  });
}

export const INSPECTION_TIME_SLOTS: { time: string; label: string }[] = [
  { time: '09:00', label: '09:00 AM' },
  { time: '10:30', label: '10:30 AM' },
  { time: '12:00', label: '12:00 PM' },
  { time: '13:30', label: '01:30 PM' },
  { time: '15:00', label: '03:00 PM' },
  { time: '16:30', label: '04:30 PM' },
];

export function isVerifiedPropertyOrHotelListing(listing: Pick<Listing, 'sector' | 'verificationStatus' | 'status'>): boolean {
  const isApproved = listing.verificationStatus === 'verified' && (!listing.status || listing.status === 'APPROVED');
  return isApproved && (listing.sector === 'properties' || listing.sector === 'hotels');
}

export function toLocalIsoDate(date: Date = new Date()): string {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

export function getDefaultNextInspectionDate(now: Date = new Date()): string {
  const next = new Date(now.getFullYear(), now.getMonth(), now.getDate() + 1);
  return toLocalIsoDate(next);
}

export function generateInspectionReference(sector: SectorType, seedNum?: number): string {
  const prefixMap: Record<SectorType, string> = {
    land: 'INSP-LN',
    properties: 'INSP-PR',
    hostels: 'INSP-HS',
    shortlets: 'INSP-SH',
    hotels: 'INSP-HT',
  };
  const code =
    seedNum !== undefined
      ? String(seedNum).padStart(6, '0')
      : String(Math.floor(100000 + Math.random() * 900000));
  return `${prefixMap[sector]}-${code}`;
}

export function buildVirtualMeetingChannel(
  platform: VirtualInspectionPlatform,
  reference: string,
  partnerWhatsapp?: string
): { label: string; link: string } {
  const cleanCode = reference.replace(/[^a-zA-Z0-9]/g, '').toLowerCase().slice(-8) || 'smartasset';
  if (platform === 'Google Meet') {
    return {
      label: 'Google Meet Live Room',
      link: `https://meet.google.com/sa-${cleanCode.slice(0, 3)}-${cleanCode.slice(3, 7)}`,
    };
  }
  if (platform === 'Zoom') {
    return {
      label: 'Zoom HD Walkthrough',
      link: `https://zoom.us/j/${cleanCode.replace(/\D/g, '').padEnd(9, '4').slice(0, 9)}`,
    };
  }
  const digits = (partnerWhatsapp || '2348000000000').replace(/\D/g, '');
  return {
    label: 'WhatsApp Live Video Call',
    link: `https://wa.me/${digits}?text=${encodeURIComponent(`SMART ASSETZ Virtual Inspection (${reference})`)}`,
  };
}

export interface InspectionCalendarDay {
  isoDate: string;
  dayNumber: number;
  isCurrentMonth: boolean;
  isPast: boolean;
  isToday: boolean;
  isSunday: boolean;
  bookedCount: number;
}

export function getInspectionCalendarMonth(
  year: number,
  monthIndex: number,
  todayIso: string,
  bookedCountsByDate: Record<string, number> = {}
): InspectionCalendarDay[] {
  const firstDay = new Date(Date.UTC(year, monthIndex, 1));
  const startOffset = firstDay.getUTCDay(); // 0 (Sun) - 6 (Sat)
  const daysInMonth = new Date(Date.UTC(year, monthIndex + 1, 0)).getUTCDate();
  const totalCells = Math.ceil((startOffset + daysInMonth) / 7) * 7;

  const gridStart = new Date(Date.UTC(year, monthIndex, 1 - startOffset));
  const cells: InspectionCalendarDay[] = [];

  for (let i = 0; i < totalCells; i++) {
    const cellDate = new Date(gridStart.getTime() + i * 86400000);
    const isoDate = cellDate.toISOString().slice(0, 10);
    const isCurrentMonth =
      cellDate.getUTCFullYear() === year && cellDate.getUTCMonth() === monthIndex;
    cells.push({
      isoDate,
      dayNumber: cellDate.getUTCDate(),
      isCurrentMonth,
      isPast: isoDate < todayIso,
      isToday: isoDate === todayIso,
      isSunday: cellDate.getUTCDay() === 0,
      bookedCount: bookedCountsByDate[isoDate] || 0,
    });
  }
  return cells;
}

export interface InspectionSlotAvailability {
  time: string;
  label: string;
  available: boolean;
  reason?: 'Booked' | 'Passed';
  bookedMode?: InspectionMode;
}

export function getAvailableInspectionSlots(
  listingId: string,
  dateIso: string,
  existingInspections: InspectionRequest[],
  now: Date = new Date()
): InspectionSlotAvailability[] {
  const todayIso = toLocalIsoDate(now);
  const currentMinutes = now.getHours() * 60 + now.getMinutes();

  const matchingActive = existingInspections.filter(
    (insp) =>
      insp.listingId === listingId &&
      insp.preferredDate === dateIso &&
      insp.status !== 'Cancelled'
  );

  const bookedByTime = new Map<string, InspectionRequest>();
  for (const item of matchingActive) {
    bookedByTime.set(item.preferredTime, item);
  }

  return INSPECTION_TIME_SLOTS.map((slot) => {
    const booked = bookedByTime.get(slot.time);
    if (booked) {
      return {
        time: slot.time,
        label: slot.label,
        available: false,
        reason: 'Booked',
        bookedMode: booked.inspectionMode || 'physical',
      };
    }

    if (dateIso < todayIso) {
      return { time: slot.time, label: slot.label, available: false, reason: 'Passed' };
    }

    if (dateIso === todayIso) {
      const [hh, mm] = slot.time.split(':').map(Number);
      if (hh * 60 + mm <= currentMinutes + 30) {
        return { time: slot.time, label: slot.label, available: false, reason: 'Passed' };
      }
    }

    return {
      time: slot.time,
      label: slot.label,
      available: true,
    };
  });
}

export function getBookedSlotCountsByDate(
  listingId: string,
  existingInspections: InspectionRequest[]
): Record<string, number> {
  const counts: Record<string, number> = {};
  for (const insp of existingInspections) {
    if (insp.listingId !== listingId || insp.status === 'Cancelled') continue;
    counts[insp.preferredDate] = (counts[insp.preferredDate] || 0) + 1;
  }
  return counts;
}

const TOUR_FALLBACK_STILLS = {
  shortlet: '/src/assets/images/sector_shortlet_interior_1795215987390.jpg',
  hotel: '/src/assets/images/sector_hotel_suite_1795215988574.jpg',
  property: '/src/assets/images/sector_property_duplex_1795215988814.jpg',
  estate: '/src/assets/images/hero_nigerian_estate_1795215988462.jpg',
};

const LUXURY_KEYWORD_REGEX =
  /duplex|villa|penthouse|luxury|terrace|detached|mansion|smart|executive|waterfront|suite/i;

export function supportsVirtualTour360(
  listing: Pick<
    Listing,
    'sector' | 'price' | 'title' | 'featured' | 'videoTourTitle' | 'propertyDetails' | 'hotelDetails' | 'virtualTourScenes'
  >
): boolean {
  if (listing.virtualTourScenes && listing.virtualTourScenes.length > 0) {
    return true;
  }
  if (listing.sector === 'shortlets') {
    return true;
  }
  if (listing.sector === 'hotels') {
    return (listing.hotelDetails?.starRating ?? 4) >= 4;
  }
  if (listing.sector === 'properties') {
    const text = `${listing.title} ${listing.propertyDetails?.propertyType || ''}`;
    return (
      listing.price >= 25_000_000 ||
      Boolean(listing.featured) ||
      Boolean(listing.videoTourTitle) ||
      LUXURY_KEYWORD_REGEX.test(text)
    );
  }
  return false;
}

export function normalizeAngleDeg(deg: number): number {
  let a = ((deg + 180) % 360 + 360) % 360 - 180;
  if (Object.is(a, -0)) a = 0;
  return a;
}

export function getCompassDirection(yawDeg: number): { cardinal: string; degrees: number } {
  const degrees = Math.round(((yawDeg % 360) + 360) % 360) % 360;
  const directions = ['N', 'NE', 'E', 'SE', 'S', 'SW', 'W', 'NW'];
  const index = Math.round(degrees / 45) % 8;
  return { cardinal: directions[index], degrees };
}

export interface ProjectedHotspot {
  visible: boolean;
  xPct: number;
  yPct: number;
  edgeOpacity: number;
}

export function projectSphericalHotspot(
  hotspotYaw: number,
  hotspotPitch: number,
  camYaw: number,
  camPitch: number,
  fovDeg = 82
): ProjectedHotspot {
  const clampedFov = Math.max(45, Math.min(115, fovDeg));
  const halfH = clampedFov / 2;
  const halfV = (clampedFov * 0.58) / 2;

  const dYaw = normalizeAngleDeg(hotspotYaw - camYaw);
  const dPitch = hotspotPitch - camPitch;

  const visible = Math.abs(dYaw) <= halfH * 0.96 && Math.abs(dPitch) <= halfV * 0.94;
  const xPct = 50 + (dYaw / halfH) * 50;
  const yPct = 50 - (dPitch / halfV) * 50;

  const edgeFactor = Math.max(Math.abs(dYaw) / halfH, Math.abs(dPitch) / halfV);
  const edgeOpacity = visible ? Math.max(0.25, Math.min(1, 1.18 - edgeFactor * 0.6)) : 0;

  return { visible, xPct, yPct, edgeOpacity };
}

export function buildVirtualTourScenes(listing: Listing): VirtualTourScene[] {
  if (listing.virtualTourScenes && listing.virtualTourScenes.length > 0) {
    return listing.virtualTourScenes;
  }

  const primaryImages = (listing.images || []).filter(Boolean);
  const pickImage = (idx: number, fallback: string): string =>
    primaryImages[idx] || fallback;

  const gpsText = `${listing.location.coordinates.lat.toFixed(4)}°N, ${listing.location.coordinates.lng.toFixed(4)}°E`;
  const verificationDetail =
    listing.verificationNote ||
    `Physical coordinates (${gpsText}) and partner mandate audited by SMART ASSETZ.`;

  const amenitiesList =
    listing.shortletDetails?.amenities ||
    listing.propertyDetails?.amenities ||
    listing.hotelDetails?.facilities ||
    listing.amenities ||
    ['24/7 Power & Inverter', 'High-Speed Fibre Wi-Fi', '24/7 Estate Security'];

  if (listing.sector === 'shortlets') {
    const beds = listing.shortletDetails?.bedrooms ?? 2;
    const guests = listing.shortletDetails?.maxGuests ?? 4;
    const aptType = listing.shortletDetails?.apartmentType ?? 'Serviced Apartment';

    return [
      {
        id: 'living-lounge',
        title: 'Main Living Lounge',
        roomTag: 'Lounge · 360°',
        description: `Open-plan ${aptType} living room with ambient lighting, smart entertainment console, and balcony flow.`,
        imageUrl: pickImage(0, TOUR_FALLBACK_STILLS.shortlet),
        dimensionsLabel: `${beds} Bed · Up to ${guests} Guests`,
        defaultYaw: 0,
        defaultPitch: 0,
        hotspots: [
          {
            id: 'hs-to-suite',
            yaw: 34,
            pitch: -4,
            kind: 'navigation',
            label: 'Enter Master Suite',
            detail: 'Walk into the en-suite bedroom with hotel-grade linens.',
            targetSceneId: 'master-suite',
          },
          {
            id: 'hs-amenity-1',
            yaw: -36,
            pitch: 6,
            kind: 'feature',
            label: amenitiesList[0] || '24/7 Uninterrupted Power',
            detail: `Included throughout your stay at ${listing.location.neighbourhood}, ${listing.location.city}.`,
          },
          {
            id: 'hs-to-terrace',
            yaw: 138,
            pitch: -2,
            kind: 'navigation',
            label: 'View Exterior & Estate Access',
            detail: 'Inspect compound security, parking, and neighbourhood access.',
            targetSceneId: 'exterior-estate',
          },
        ],
      },
      {
        id: 'master-suite',
        title: 'Primary En-Suite Bedroom',
        roomTag: 'Bedroom · 360°',
        description: `Quiet air-conditioned sanctuary featuring orthopedic king bedding, blackout drapes, and dedicated workstation.`,
        imageUrl: pickImage(1, TOUR_FALLBACK_STILLS.hotel),
        dimensionsLabel: 'King Bed · En-Suite Bath',
        defaultYaw: 18,
        defaultPitch: -2,
        hotspots: [
          {
            id: 'hs-back-lounge',
            yaw: -42,
            pitch: -5,
            kind: 'navigation',
            label: 'Back to Living Lounge',
            targetSceneId: 'living-lounge',
          },
          {
            id: 'hs-suite-amenity',
            yaw: 24,
            pitch: 4,
            kind: 'feature',
            label: amenitiesList[1] || 'Fibre Wi-Fi & Smart TV',
            detail: `High-speed connectivity and climate control verified prior to check-in.`,
          },
          {
            id: 'hs-to-kitchen',
            yaw: 112,
            pitch: -3,
            kind: 'navigation',
            label: 'Kitchen & Dining Bar',
            targetSceneId: 'kitchen-dining',
          },
        ],
      },
      {
        id: 'kitchen-dining',
        title: 'Fitted Kitchen & Dining',
        roomTag: 'Kitchen · 360°',
        description: 'Contemporary culinary island equipped with heat extractor, microwave, refrigerator, and dining service.',
        imageUrl: pickImage(2, TOUR_FALLBACK_STILLS.shortlet),
        dimensionsLabel: 'Full Self-Catering',
        defaultYaw: -15,
        defaultPitch: 0,
        hotspots: [
          {
            id: 'hs-kit-lounge',
            yaw: -68,
            pitch: -4,
            kind: 'navigation',
            label: 'Return to Living Lounge',
            targetSceneId: 'living-lounge',
          },
          {
            id: 'hs-kit-feature',
            yaw: 14,
            pitch: 2,
            kind: 'feature',
            label: amenitiesList[2] || 'Fitted Chef Appliances',
            detail: 'Fully stocked cookware, water dispenser, and backup inverter outlets.',
          },
        ],
      },
      {
        id: 'exterior-estate',
        title: 'Compound & Neighbourhood View',
        roomTag: 'Exterior · 360°',
        description: `Gated residential environment along ${listing.location.address} with access-controlled security.`,
        imageUrl: pickImage(3, TOUR_FALLBACK_STILLS.estate),
        dimensionsLabel: `${listing.location.neighbourhood}, ${listing.location.city}`,
        defaultYaw: 8,
        defaultPitch: 2,
        hotspots: [
          {
            id: 'hs-ext-verify',
            yaw: -14,
            pitch: 5,
            kind: 'verification',
            label: 'GPS Verified Location',
            detail: verificationDetail,
          },
          {
            id: 'hs-ext-back',
            yaw: 52,
            pitch: -4,
            kind: 'navigation',
            label: 'Step Back Inside',
            targetSceneId: 'living-lounge',
          },
        ],
      },
    ];
  }

  if (listing.sector === 'hotels') {
    const stars = listing.hotelDetails?.starRating ?? 4;
    const topSuite = listing.hotelDetails?.roomCategories[listing.hotelDetails.roomCategories.length - 1];
    return [
      {
        id: 'executive-suite',
        title: topSuite ? `${topSuite.name} Panoramic View` : 'Executive Hospitality Suite',
        roomTag: `${stars}-Star Suite · 360°`,
        description: `Signature ${stars}-star suite at ${listing.title} with plush king bedding, skyline glazing, and executive workspace.`,
        imageUrl: pickImage(0, TOUR_FALLBACK_STILLS.hotel),
        dimensionsLabel: topSuite ? `${topSuite.bedType} · Max ${topSuite.maxGuests} Guests` : `${stars}-Star Luxury`,
        defaultYaw: 0,
        defaultPitch: 0,
        hotspots: [
          {
            id: 'hs-hotel-lounge',
            yaw: 44,
            pitch: -3,
            kind: 'navigation',
            label: 'Explore Lounge & Dining',
            targetSceneId: 'hotel-lounge',
          },
          {
            id: 'hs-hotel-fac',
            yaw: -28,
            pitch: 6,
            kind: 'feature',
            label: amenitiesList[0] || 'Complimentary Breakfast & Room Service',
            detail: `Check-in ${listing.hotelDetails?.checkInTime || '2:00 PM'} · Check-out ${listing.hotelDetails?.checkOutTime || '12:00 PM'}.`,
          },
          {
            id: 'hs-hotel-verify',
            yaw: 145,
            pitch: 4,
            kind: 'verification',
            label: 'Verified Hospitality Audit',
            detail: verificationDetail,
          },
        ],
      },
      {
        id: 'hotel-lounge',
        title: 'Guest Lounge & Concierge Deck',
        roomTag: 'Lounge · 360°',
        description: `Refined reception and relaxation lounge designed for business executives and leisure travellers in ${listing.location.city}.`,
        imageUrl: pickImage(1, TOUR_FALLBACK_STILLS.shortlet),
        dimensionsLabel: `${listing.hotelDetails?.facilities.length || 4} Core Facilities`,
        defaultYaw: -18,
        defaultPitch: 0,
        hotspots: [
          {
            id: 'hs-back-suite',
            yaw: -48,
            pitch: -4,
            kind: 'navigation',
            label: 'Return to Executive Suite',
            targetSceneId: 'executive-suite',
          },
          {
            id: 'hs-to-facade',
            yaw: 38,
            pitch: -2,
            kind: 'navigation',
            label: 'Hotel Exterior & Arrival Court',
            targetSceneId: 'hotel-facade',
          },
        ],
      },
      {
        id: 'hotel-facade',
        title: 'Arrival Court & Estate Facade',
        roomTag: 'Exterior · 360°',
        description: `Secure arrival driveway and valet parking located at ${listing.location.address}.`,
        imageUrl: pickImage(2, TOUR_FALLBACK_STILLS.estate),
        dimensionsLabel: `${listing.location.neighbourhood}, ${listing.location.city}`,
        defaultYaw: 12,
        defaultPitch: 2,
        hotspots: [
          {
            id: 'hs-facade-back',
            yaw: 32,
            pitch: -5,
            kind: 'navigation',
            label: 'Enter Executive Suite',
            targetSceneId: 'executive-suite',
          },
          {
            id: 'hs-facade-gps',
            yaw: -24,
            pitch: 6,
            kind: 'verification',
            label: `Verified Pin · ${gpsText}`,
            detail: verificationDetail,
          },
        ],
      },
    ];
  }

  // Default: Luxury Residential / Commercial Property
  const beds = listing.propertyDetails?.bedrooms ?? 4;
  const sqm = listing.propertyDetails?.sizeSqm ?? 420;
  const propType = listing.propertyDetails?.propertyType ?? 'Luxury Residence';

  return [
    {
      id: 'architectural-facade',
      title: 'Architectural Facade & Driveway',
      roomTag: 'Exterior · 360°',
      description: `${propType} set within ${listing.location.neighbourhood}, ${listing.location.city} featuring stamped concrete parking and security gatehouse.`,
      imageUrl: pickImage(0, TOUR_FALLBACK_STILLS.property),
      dimensionsLabel: `${beds} Bed · ${sqm.toLocaleString()} SQM`,
      defaultYaw: 0,
      defaultPitch: 2,
      hotspots: [
        {
          id: 'hs-prop-living',
          yaw: 32,
          pitch: -4,
          kind: 'navigation',
          label: 'Step Into Main Living Hall',
          detail: 'Tour the double-height living room and luxury interior finishes.',
          targetSceneId: 'grand-living',
        },
        {
          id: 'hs-prop-verify',
          yaw: -30,
          pitch: 6,
          kind: 'verification',
          label: 'Title & GPS Verified',
          detail: verificationDetail,
        },
        {
          id: 'hs-prop-parking',
          yaw: 132,
          pitch: -6,
          kind: 'feature',
          label: `${listing.propertyDetails?.parkingSpaces ?? 3}-Car Private Parking`,
          detail: `Interlocked compound with perimeter fence and 24/7 estate access control.`,
        },
      ],
    },
    {
      id: 'grand-living',
      title: 'Grand Living Hall & Dining',
      roomTag: 'Living Room · 360°',
      description: `Expansive living space with recessed POP LED lighting, porcelain flooring, and seamless flow into the family lounge.`,
      imageUrl: pickImage(1, TOUR_FALLBACK_STILLS.shortlet),
      dimensionsLabel: `${listing.propertyDetails?.furnishing || 'Luxury Finish'}`,
      defaultYaw: 14,
      defaultPitch: 0,
      hotspots: [
        {
          id: 'hs-living-suite',
          yaw: 46,
          pitch: -2,
          kind: 'navigation',
          label: 'Master Bedroom Wing',
          targetSceneId: 'primary-suite',
        },
        {
          id: 'hs-living-amenity',
          yaw: -26,
          pitch: 5,
          kind: 'feature',
          label: amenitiesList[0] || 'Smart Home & Backup Power',
          detail: `Key residence features: ${amenitiesList.slice(0, 3).join(' · ')}.`,
        },
        {
          id: 'hs-living-exterior',
          yaw: -135,
          pitch: -4,
          kind: 'navigation',
          label: 'Return to Exterior Facade',
          targetSceneId: 'architectural-facade',
        },
      ],
    },
    {
      id: 'primary-suite',
      title: 'Primary Master Suite & Balcony',
      roomTag: 'Master Suite · 360°',
      description: `Private upper-floor master bedroom with walk-in closet, spa-grade bathroom fittings, and panoramic terrace view.`,
      imageUrl: pickImage(2, TOUR_FALLBACK_STILLS.hotel),
      dimensionsLabel: `${listing.propertyDetails?.bathrooms ?? beds} En-Suite Baths`,
      defaultYaw: -12,
      defaultPitch: 0,
      hotspots: [
        {
          id: 'hs-suite-living',
          yaw: -44,
          pitch: -5,
          kind: 'navigation',
          label: 'Back to Main Living Hall',
          targetSceneId: 'grand-living',
        },
        {
          id: 'hs-suite-estate',
          yaw: 38,
          pitch: 2,
          kind: 'navigation',
          label: 'Estate Environment Overview',
          targetSceneId: 'estate-surroundings',
        },
      ],
    },
    {
      id: 'estate-surroundings',
      title: 'Estate Boulevard & Surroundings',
      roomTag: 'Neighbourhood · 360°',
      description: `Serene paved estate roads near ${listing.location.landmark || listing.location.neighbourhood}, ${listing.location.city}.`,
      imageUrl: pickImage(3, TOUR_FALLBACK_STILLS.estate),
      dimensionsLabel: `${listing.location.city}, ${listing.location.state}`,
      defaultYaw: 6,
      defaultPitch: 2,
      hotspots: [
        {
          id: 'hs-env-gps',
          yaw: -18,
          pitch: 6,
          kind: 'verification',
          label: `Live Pin · ${gpsText}`,
          detail: verificationDetail,
        },
        {
          id: 'hs-env-facade',
          yaw: 48,
          pitch: -4,
          kind: 'navigation',
          label: 'Back to Property Facade',
          targetSceneId: 'architectural-facade',
        },
      ],
    },
  ];
}

export function buildWhatsAppUrl(phoneOrWhatsapp: string | undefined, message?: string): string {
  const digits = String(phoneOrWhatsapp || '').replace(/\D/g, '');
  if (!digits) return '';
  let e164 = digits;
  if (digits.startsWith('0') && digits.length === 11) {
    e164 = `234${digits.slice(1)}`;
  } else if (digits.length === 10) {
    e164 = `234${digits}`;
  }
  const query = message ? `?text=${encodeURIComponent(message)}` : '';
  return `https://wa.me/${e164}${query}`;
}

export function isListingOwnedByUser(
  listing: Listing,
  userId?: string,
  partnerId?: string,
  isAdmin?: boolean
): boolean {
  if (isAdmin) return true;
  if (userId && userId !== 'guest' && listing.ownerId === userId) return true;
  if (partnerId && partnerId !== 'prt-guest' && listing.partner?.id === partnerId) return true;
  return false;
}



