import test from 'node:test';
import assert from 'node:assert/strict';
import {
  buildVirtualMeetingChannel,
  buildVirtualTourScenes,
  calculateHotelSummary,
  calculateMortgagePlan,
  calculatePropertyPackage,
  calculateStayCheckout,
  computeCheckOutFromDuration,
  convertFromNaira,
  convertToNaira,
  filterListings,
  formatConvertedFromNaira,
  formatNaira,
  formatStayDurationLabel,
  generateBookingReference,
  generateInspectionReference,
  getAvailableInspectionSlots,
  getBookedSlotCountsByDate,
  getCompassDirection,
  getInspectionCalendarMonth,
  getMergedBlockedDates,
  isVerifiedPropertyOrHotelListing,
  normalizeAngleDeg,
  projectSphericalHotspot,
  searchGlobalListings,
  supportsVirtualTour360,
} from './marketplace';
import { InspectionRequest, Listing } from '../types/marketplace';

test('formatNaira formats full and compact Nigerian Naira amounts', () => {
  assert.equal(formatNaira(4500000), '₦4,500,000');
  assert.equal(formatNaira(4500000, true), '₦4.5M');
  assert.equal(formatNaira(1200000000, true), '₦1.2B');
  assert.equal(formatNaira(85000, true), '₦85K');
});

test('calculatePropertyPackage applies caution fee for rentals and waives it for sales', () => {
  const rentalPkg = calculatePropertyPackage(2_000_000, 'annual_rent', 10, 10, 5);
  assert.equal(rentalPkg.baseAmount, 2_000_000);
  assert.equal(rentalPkg.cautionFee, 200_000);
  assert.equal(rentalPkg.agencyFee, 200_000);
  assert.equal(rentalPkg.legalFee, 100_000);
  assert.equal(rentalPkg.totalPackage, 2_500_000);

  const salePkg = calculatePropertyPackage(50_000_000, 'buy', 10, 5, 5);
  assert.equal(salePkg.cautionFee, 0);
  assert.equal(salePkg.agencyFee, 2_500_000);
  assert.equal(salePkg.legalFee, 2_500_000);
  assert.equal(salePkg.totalPackage, 55_000_000);
});

test('calculateStayCheckout splits weekday/weekend rates and rejects blocked date overlaps', () => {
  // 2026-11-26 (Thu) to 2026-11-29 (Sun) -> Thu (weekday), Fri (weekend), Sat (weekend) = 3 nights
  const validStay = calculateStayCheckout('2026-11-26', '2026-11-29', 80_000, 100_000, 50_000, [
    '2026-12-01',
  ]);
  assert.equal(validStay.isValid, true);
  assert.equal(validStay.nights, 3);
  assert.equal(validStay.weekdayNights, 1);
  assert.equal(validStay.weekendNights, 2);
  assert.equal(validStay.accommodationTotal, 280_000);
  assert.equal(validStay.serviceFee, 11_200);
  assert.equal(validStay.grandTotal, 341_200);

  const blockedStay = calculateStayCheckout('2026-11-26', '2026-11-29', 80_000, 100_000, 50_000, [
    '2026-11-27',
  ]);
  assert.equal(blockedStay.isValid, false);
  assert.equal(blockedStay.hasBlockedOverlap, true);
  assert.deepEqual(blockedStay.overlappingDates, ['2026-11-27']);
});

test('calculateHotelSummary caps room quantities and adds 7.5% VAT', () => {
  const summary = calculateHotelSummary(
    [
      {
        category: {
          id: 'std',
          name: 'Standard',
          nightlyRate: 60_000,
          roomsRemaining: 2,
          maxGuests: 2,
          bedType: 'Queen Bed',
          breakfastIncluded: true,
        },
        quantity: 3, // capped to roomsRemaining = 2
      },
      {
        category: {
          id: 'exec',
          name: 'Executive Suite',
          nightlyRate: 140_000,
          roomsRemaining: 1,
          maxGuests: 3,
          bedType: 'King Bed',
          breakfastIncluded: true,
        },
        quantity: 1,
      },
    ],
    2
  );
  assert.equal(summary.totalRooms, 3);
  assert.equal(summary.accommodationSubtotal, (2 * 60_000 + 140_000) * 2);
  assert.equal(summary.vatAndTourismLevy, Math.round(520_000 * 0.075));
  assert.equal(summary.grandTotal, 520_000 + Math.round(520_000 * 0.075));
});

test('generateBookingReference uses correct sector codes', () => {
  assert.equal(generateBookingReference('shortlets', 4821), 'SA-SH-004821');
  assert.equal(generateBookingReference('hotels', 912), 'SA-HT-000912');
});

test('computeCheckOutFromDuration handles nights, weeks, months, and years accurately', () => {
  const weekStay = computeCheckOutFromDuration('2026-12-01', 'week', 2);
  assert.equal(weekStay.totalNights, 14);
  assert.equal(weekStay.checkOutIso, '2026-12-15');
  assert.equal(formatStayDurationLabel('week', 2), '2 Weeks');

  const monthStay = computeCheckOutFromDuration('2026-12-01', 'month', 1);
  assert.equal(monthStay.totalNights, 30);
  assert.equal(monthStay.checkOutIso, '2026-12-31');

  const yearStay = computeCheckOutFromDuration('2026-01-01', 'year', 1);
  assert.equal(yearStay.totalNights, 365);
  assert.equal(yearStay.checkOutIso, '2027-01-01');
});

test('filterListings filters accurately across land and hostel attributes', () => {
  const sampleListings: Listing[] = [
    {
      id: 'ln-1',
      title: 'Tanke Residential Plot',
      sector: 'land',
      price: 8_500_000,
      priceUnit: 'per plot',
      description: 'Dry land',
      location: {
        state: 'Kwara',
        city: 'Ilorin',
        neighbourhood: 'Tanke',
        address: 'Tanke Oke-Odo',
        coordinates: { lat: 8.48, lng: 4.6, mapX: 40, mapY: 50 },
      },
      verificationStatus: 'verified',
      images: ['/a.jpg'],
      createdAt: '2026-11-01',
      partner: {
        id: 'p1',
        name: 'Adebayo',
        company: 'AYSMART',
        phone: '0800',
        whatsapp: '234800',
        verifiedPartner: true,
        responseRate: '98%',
      },
      landDetails: {
        category: 'Residential',
        sizeSqm: 600,
        plotsCount: 1,
        pricePerPlot: 8_500_000,
        titleDocuments: ['C of O', 'Survey Plan'],
        negotiable: true,
        topography: 'Dry Land',
        infrastructure: ['Tarred Road'],
        roadAccess: 'Paved',
      },
    },
    {
      id: 'hs-1',
      title: 'Royal Scholars Hostel',
      sector: 'hostels',
      price: 250_000,
      priceUnit: 'per year',
      description: 'Close to KWASU',
      location: {
        state: 'Kwara',
        city: 'Ilorin',
        neighbourhood: 'Malete',
        address: 'Malete Road',
        coordinates: { lat: 8.71, lng: 4.48, mapX: 25, mapY: 20 },
      },
      verificationStatus: 'verified',
      images: ['/b.jpg'],
      createdAt: '2026-11-02',
      partner: {
        id: 'p2',
        name: 'Tunde',
        company: 'Malete Homes',
        phone: '0801',
        whatsapp: '234801',
        verifiedPartner: true,
        responseRate: '95%',
      },
      hostelDetails: {
        institution: 'KWASU Malete',
        distanceKm: 0.8,
        roomCategory: 'Single Self-Con',
        genderPolicy: 'Female-Only',
        availableRooms: 4,
        totalRooms: 24,
        utilities: ['Solar Power', 'Borehole Water'],
        academicSessionNote: '2026/2027 session',
        caretakerOnSite: true,
      },
    },
  ];

  const landMatches = filterListings(sampleListings, {
    sector: 'land',
    city: 'Ilorin',
    titleDocuments: ['C of O'],
    verifiedOnly: true,
  });
  assert.equal(landMatches.length, 1);
  assert.equal(landMatches[0].id, 'ln-1');

  const hostelMatches = filterListings(sampleListings, {
    sector: 'hostels',
    institution: 'KWASU Malete',
    maxDistanceKm: 1,
    genderPolicy: 'Female-Only',
  });
  assert.equal(hostelMatches.length, 1);
  assert.equal(hostelMatches[0].id, 'hs-1');
});

test('searchGlobalListings filters across location tokens and property types', () => {
  const sampleListings: Listing[] = [
    {
      id: 'ln-ilorin',
      title: 'Tanke Residential C of O Plot',
      sector: 'land',
      price: 12_000_000,
      priceUnit: 'per plot',
      description: 'Surveyed land in Tanke',
      location: {
        state: 'Kwara',
        city: 'Ilorin',
        neighbourhood: 'Tanke',
        address: 'Tanke Junction',
        coordinates: { lat: 8.48, lng: 4.59, mapX: 40, mapY: 50 },
      },
      verificationStatus: 'verified',
      images: ['/a.jpg'],
      createdAt: '2026-11-01',
      partner: {
        id: 'p1',
        name: 'Ayo',
        company: 'AYSMART',
        phone: '0800',
        whatsapp: '234800',
        verifiedPartner: true,
        responseRate: '99%',
      },
      landDetails: {
        category: 'Residential',
        sizeSqm: 600,
        plotsCount: 1,
        pricePerPlot: 12_000_000,
        titleDocuments: ['C of O'],
        negotiable: true,
        topography: 'Dry Land',
        infrastructure: ['Paved Road'],
        roadAccess: 'Tarred',
      },
    },
    {
      id: 'pr-lagos',
      title: 'Lekki Phase 1 4-Bed Smart Duplex',
      sector: 'properties',
      price: 185_000_000,
      priceUnit: 'outright',
      description: 'Modern luxury duplex in Lagos',
      location: {
        state: 'Lagos',
        city: 'Lagos',
        neighbourhood: 'Lekki Phase 1',
        address: 'Admiralty Way, Lekki',
        coordinates: { lat: 6.44, lng: 3.47, mapX: 20, mapY: 80 },
      },
      verificationStatus: 'verified',
      images: ['/b.jpg'],
      createdAt: '2026-11-03',
      partner: {
        id: 'p2',
        name: 'Chidi',
        company: 'Island Homes',
        phone: '0801',
        whatsapp: '234801',
        verifiedPartner: true,
        responseRate: '97%',
      },
      propertyDetails: {
        transactionMode: 'buy',
        propertyType: 'Detached Duplex',
        bedrooms: 4,
        bathrooms: 4,
        toilets: 5,
        kitchens: 1,
        parkingSpaces: 3,
        sizeSqm: 450,
        furnishing: 'Semi-Furnished',
        cautionFeePct: 0,
        agencyFeePct: 5,
        legalFeePct: 5,
        amenities: ['24/7 Power', 'Smart Lock'],
      },
    },
  ];

  // Filter by location keyword across all sectors
  assert.equal(searchGlobalListings(sampleListings, { query: 'Lekki' }).length, 1);
  assert.equal(searchGlobalListings(sampleListings, { query: 'Ilorin C of O' }).length, 1);

  // Filter by property type / sector
  const duplexMatches = searchGlobalListings(sampleListings, {
    query: 'Duplex',
    sector: 'properties',
  });
  assert.equal(duplexMatches.length, 1);
  assert.equal(duplexMatches[0].id, 'pr-lagos');

  // Mismatched sector excludes result
  assert.equal(
    searchGlobalListings(sampleListings, { query: 'Lekki', sector: 'land' }).length,
    0
  );
});

test('getMergedBlockedDates and filterListings prevent overlapping Shortlet bookings', () => {
  const shortletListing: Listing = {
    id: 'sh-live-1',
    title: 'Ikoyi Waterfront 2-Bed Shortlet',
    sector: 'shortlets',
    category: 'SHORTLET',
    status: 'APPROVED',
    price: 120_000,
    priceUnit: 'per night',
    description: 'Serviced waterfront apartment',
    location: {
      state: 'Lagos',
      city: 'Lagos',
      neighbourhood: 'Ikoyi',
      address: 'Bourdillon Road, Ikoyi',
      coordinates: { lat: 6.45, lng: 3.43, mapX: 25, mapY: 82 },
    },
    verificationStatus: 'verified',
    images: ['/1.jpg', '/2.jpg', '/3.jpg', '/4.jpg', '/5.jpg'],
    createdAt: '2026-11-10',
    partner: {
      id: 'p-sh',
      name: 'Adaeze',
      company: 'Ikoyi Stays',
      phone: '0802',
      whatsapp: '234802',
      verifiedPartner: true,
      responseRate: '99%',
    },
    bookedDateRanges: [
      {
        bookingId: 'bk-101',
        checkIn: '2026-12-10',
        checkOut: '2026-12-13',
        guestUid: 'uid-guest-1',
      },
    ],
    shortletDetails: {
      apartmentType: '2-Bed',
      bedrooms: 2,
      bathrooms: 2,
      maxGuests: 4,
      dailyRate: 120_000,
      weekendRate: 150_000,
      cautionDeposit: 50_000,
      blockedDates: ['2026-12-20'],
      houseRules: ['No smoking'],
      cancellationPolicy: 'Flexible',
      amenities: ['24/7 Power', 'Wi-Fi'],
    },
  };

  const mergedBlocked = getMergedBlockedDates(shortletListing);
  assert.deepEqual(mergedBlocked.sort(), [
    '2026-12-10',
    '2026-12-11',
    '2026-12-12',
    '2026-12-20',
  ]);

  // Overlapping with existing booking (Dec 11 - Dec 14) should exclude the shortlet
  const overlappingMatches = filterListings([shortletListing], {
    sector: 'shortlets',
    checkIn: '2026-12-11',
    checkOut: '2026-12-14',
  });
  assert.equal(overlappingMatches.length, 0);

  // Adjacent check-in starting on prior checkout day (Dec 13 - Dec 15) should succeed
  const availableMatches = filterListings([shortletListing], {
    sector: 'shortlets',
    checkIn: '2026-12-13',
    checkOut: '2026-12-15',
  });
  assert.equal(availableMatches.length, 1);
});

test('multi-currency conversion and formatting support NGN, USD, GBP, and EUR', () => {
  const sampleRates = {
    NGN: 1,
    USD: 0.000625, // 1 USD = 1600 NGN
    GBP: 0.0005, // 1 GBP = 2000 NGN
    EUR: 0.00058, // ~1724 NGN
  };

  assert.equal(convertFromNaira(1_600_000, 'USD', sampleRates), 1000);
  assert.equal(convertToNaira(1000, 'USD', sampleRates), 1_600_000);
  assert.equal(convertFromNaira(2_000_000, 'GBP', sampleRates), 1000);

  assert.equal(formatConvertedFromNaira(1_600_000, 'NGN', sampleRates), '₦1,600,000');
  assert.equal(formatConvertedFromNaira(1_600_000, 'USD', sampleRates), '$1,000');
  assert.equal(formatConvertedFromNaira(2_000_000, 'GBP', sampleRates), '£1,000');
  assert.equal(formatConvertedFromNaira(3_200_000_000, 'USD', sampleRates, true), '$2M');
});

test('calculateMortgagePlan computes deposit, financed principal, and zero/interest installments', () => {
  const zeroInterest = calculateMortgagePlan(12_000_000, 25, 12, 0);
  assert.equal(zeroInterest.downPaymentNaira, 3_000_000);
  assert.equal(zeroInterest.financedPrincipalNaira, 9_000_000);
  assert.equal(zeroInterest.monthlyInstallmentNaira, 750_000);
  assert.equal(zeroInterest.totalInterestNaira, 0);
  assert.equal(zeroInterest.totalRepaymentNaira, 12_000_000);

  const amortizing = calculateMortgagePlan(50_000_000, 20, 60, 12);
  assert.equal(amortizing.downPaymentNaira, 10_000_000);
  assert.equal(amortizing.financedPrincipalNaira, 40_000_000);
  assert.ok(amortizing.monthlyInstallmentNaira > 880_000 && amortizing.monthlyInstallmentNaira < 900_000);
  assert.ok(amortizing.totalInterestNaira > 10_000_000);
});

test('isVerifiedPropertyOrHotelListing only accepts approved verified properties and hotels', () => {
  assert.equal(
    isVerifiedPropertyOrHotelListing({ sector: 'properties', verificationStatus: 'verified', status: 'APPROVED' }),
    true
  );
  assert.equal(
    isVerifiedPropertyOrHotelListing({ sector: 'hotels', verificationStatus: 'verified' }),
    true
  );
  assert.equal(
    isVerifiedPropertyOrHotelListing({ sector: 'properties', verificationStatus: 'pending', status: 'PENDING_REVIEW' }),
    false
  );
  assert.equal(
    isVerifiedPropertyOrHotelListing({ sector: 'shortlets', verificationStatus: 'verified', status: 'APPROVED' }),
    false
  );
});

test('inspection calendar grid, slot conflict locking, and virtual channels work reliably', () => {
  const existing: InspectionRequest[] = [
    {
      id: 'insp-10',
      reference: 'INSP-PR-102030',
      listingId: 'pr-ikoyi-1',
      listingTitle: 'Ikoyi 4-Bed Penthouse',
      sector: 'properties',
      city: 'Lagos',
      inspectionMode: 'physical',
      preferredDate: '2026-12-22',
      preferredTime: '10:30',
      visitorName: 'Amina Bello',
      visitorPhone: '+2348011112222',
      notes: 'Physical visit',
      status: 'Scheduled',
      createdAt: '2026-12-19',
    },
    {
      id: 'insp-11',
      listingId: 'pr-ikoyi-1',
      listingTitle: 'Ikoyi 4-Bed Penthouse',
      sector: 'properties',
      city: 'Lagos',
      inspectionMode: 'virtual',
      virtualPlatform: 'Google Meet',
      preferredDate: '2026-12-22',
      preferredTime: '12:00',
      visitorName: 'Chidi Obi',
      visitorPhone: '+2348033334444',
      notes: 'Cancelled tour',
      status: 'Cancelled',
      createdAt: '2026-12-19',
    },
  ];

  const counts = getBookedSlotCountsByDate('pr-ikoyi-1', existing);
  assert.equal(counts['2026-12-22'], 1);

  const monthCells = getInspectionCalendarMonth(2026, 11, '2026-12-19', counts);
  const dec18 = monthCells.find((d) => d.isoDate === '2026-12-18');
  const dec22 = monthCells.find((d) => d.isoDate === '2026-12-22');
  assert.equal(dec18?.isPast, true);
  assert.equal(dec22?.isPast, false);
  assert.equal(dec22?.bookedCount, 1);

  const slots = getAvailableInspectionSlots(
    'pr-ikoyi-1',
    '2026-12-22',
    existing,
    new Date(2026, 11, 19, 10, 0)
  );
  const slot1030 = slots.find((s) => s.time === '10:30');
  const slot1200 = slots.find((s) => s.time === '12:00');
  assert.equal(slot1030?.available, false);
  assert.equal(slot1030?.reason, 'Booked');
  assert.equal(slot1200?.available, true); // cancelled slot re-opens!

  const todaySlots = getAvailableInspectionSlots(
    'pr-ikoyi-1',
    '2026-12-19',
    existing,
    new Date(2026, 11, 19, 11, 45)
  );
  assert.equal(todaySlots.find((s) => s.time === '09:00')?.available, false);
  assert.equal(todaySlots.find((s) => s.time === '15:00')?.available, true);

  const ref = generateInspectionReference('hotels', 1234);
  assert.equal(ref, 'INSP-HT-001234');
  const meet = buildVirtualMeetingChannel('Google Meet', ref);
  assert.ok(meet.link.startsWith('https://meet.google.com/sa-'));
  const wa = buildVirtualMeetingChannel('WhatsApp Video', ref, '+234 803 123 4567');
  assert.ok(wa.link.startsWith('https://wa.me/2348031234567'));
});

test('360-degree virtual tour eligibility, multi-room scene builder, and spherical projection work reliably', () => {
  assert.equal(
    supportsVirtualTour360({ sector: 'shortlets', price: 85_000, title: 'Lekki Studio Shortlet' }),
    true
  );
  assert.equal(
    supportsVirtualTour360({ sector: 'properties', price: 145_000_000, title: '4-Bed Smart Duplex' }),
    true
  );
  assert.equal(
    supportsVirtualTour360({
      sector: 'hotels',
      price: 95_000,
      title: 'Grand Royal Hotel',
      hotelDetails: {
        starRating: 5,
        facilities: [],
        checkInTime: '2 PM',
        checkOutTime: '12 PM',
        roomCategories: [],
      },
    }),
    true
  );
  assert.equal(
    supportsVirtualTour360({ sector: 'land', price: 8_500_000, title: 'Tanke Residential Plot' }),
    false
  );

  const sampleShortlet: Listing = {
    id: 'sh-tour-1',
    title: 'Victoria Island Waterfront Penthouse Shortlet',
    sector: 'shortlets',
    price: 180_000,
    priceUnit: 'per night',
    description: 'Luxury penthouse with lagoon view',
    location: {
      state: 'Lagos',
      city: 'Lagos',
      neighbourhood: 'Victoria Island',
      address: 'Ahmadu Bello Way, VI',
      coordinates: { lat: 6.4281, lng: 3.4219, mapX: 22, mapY: 84 },
    },
    verificationStatus: 'verified',
    images: ['/img-1.jpg', '/img-2.jpg'],
    createdAt: '2026-12-10',
    partner: {
      id: 'p-1',
      name: 'Bola',
      company: 'AYSMART Stays',
      phone: '0800',
      whatsapp: '234800',
      verifiedPartner: true,
      responseRate: '99%',
    },
    shortletDetails: {
      apartmentType: 'Penthouse',
      maxGuests: 6,
      bedrooms: 3,
      bathrooms: 3,
      dailyRate: 180_000,
      weekendRate: 210_000,
      cautionDeposit: 75_000,
      blockedDates: [],
      houseRules: ['No smoking'],
      cancellationPolicy: 'Flexible',
      amenities: ['24/7 Power', 'Fibre Wi-Fi', 'Rooftop Pool'],
    },
  };

  const scenes = buildVirtualTourScenes(sampleShortlet);
  assert.ok(scenes.length >= 3);
  assert.ok(scenes[0].hotspots.some((h) => h.kind === 'navigation' && Boolean(h.targetSceneId)));

  assert.equal(normalizeAngleDeg(190), -170);
  assert.equal(normalizeAngleDeg(-190), 170);
  assert.deepEqual(getCompassDirection(0), { cardinal: 'N', degrees: 0 });
  assert.deepEqual(getCompassDirection(90), { cardinal: 'E', degrees: 90 });

  const centered = projectSphericalHotspot(15, 0, 15, 0, 80);
  assert.equal(centered.visible, true);
  assert.equal(Math.round(centered.xPct), 50);
  assert.equal(Math.round(centered.yPct), 50);

  const behind = projectSphericalHotspot(180, 0, 0, 0, 80);
  assert.equal(behind.visible, false);
});


