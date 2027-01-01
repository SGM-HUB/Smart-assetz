import React, { useEffect, useState } from 'react';
import { ArrowRight, ShieldAlert, ShieldCheck, Trash2, UploadCloud, X } from 'lucide-react';
import { useMarketplace } from '../context/MarketplaceContext';
import { IMAGES } from '../data/listings';
import { sectorToCategory } from '../services/firestoreSync';
import { uploadListingImageToStorage } from '../services/storageService';
import { compressImageToSafeDataUrl } from '../utils/imageUploadFallback';
import {
  CityName,
  ImageCategoryTag,
  InstitutionName,
  Listing,
  PropertyTransactionMode,
  SectorType,
  ShortletType,
} from '../types/marketplace';
import { PlaceAutocompleteInput, SelectedPlaceResult } from './PlaceAutocompleteInput';
import { LocationMapPreview } from './LocationMapPreview';
import { latLngToApproximatePercent } from '../utils/mapsQuota';

const SECTOR_ROUTE_MAP: Record<SectorType, string> = {
  land: '/land-manager',
  properties: '/property-manager',
  hostels: '/hostel-manager',
  shortlets: '/shortlet-host',
  hotels: '/hotel-admin',
};

const CITY_STATE_MAP: Record<CityName, { state: string; lat: number; lng: number }> = {
  Ilorin: { state: 'Kwara', lat: 8.4966, lng: 4.5421 },
  Ibadan: { state: 'Oyo', lat: 7.3775, lng: 3.947 },
  Osogbo: { state: 'Osun', lat: 7.7827, lng: 4.5418 },
  Lagos: { state: 'Lagos', lat: 6.4541, lng: 3.3947 },
  Abuja: { state: 'FCT', lat: 9.0765, lng: 7.3986 },
};

const SHORTLET_AMENITY_OPTIONS = [
  '24/7 Power',
  'High-Speed Wi-Fi',
  'Smart TV',
  'Chef Kitchen',
  'Gated Security',
  'Swimming Pool',
  'Dedicated Parking',
  'Housekeeping',
];

export const CreateListingModal: React.FC = () => {
  const {
    isCreateListingOpen,
    closeCreateListingModal,
    createListingDefaultSector,
    createListing,
    activePartner,
    user,
    openAuthModal,
    showToast,
    navigate,
  } = useMarketplace();

  const [draftListingId] = useState(() => `lst-${Date.now().toString(36)}`);
  const [sector, setSector] = useState<SectorType>(createListingDefaultSector || 'shortlets');
  const [title, setTitle] = useState('');
  const [city, setCity] = useState<CityName>('Lagos');
  const [neighbourhood, setNeighbourhood] = useState('Lekki Phase 1');
  const [address, setAddress] = useState('');
  const [formattedAddress, setFormattedAddress] = useState('');
  const [placeId, setPlaceId] = useState('');
  const [coords, setCoords] = useState<{ lat: number; lng: number }>(CITY_STATE_MAP.Lagos);
  const [price, setPrice] = useState('85000');
  const [description, setDescription] = useState('');
  const [transactionMode, setTransactionMode] = useState<PropertyTransactionMode>('annual_rent');
  const [institution, setInstitution] = useState<InstitutionName>('KWASU Malete');
  const [totalRooms, setTotalRooms] = useState('24');

  // Shortlets-first specific fields
  const [apartmentType, setApartmentType] = useState<ShortletType>('2-Bed');
  const [weekendRate, setWeekendRate] = useState('100000');
  const [cautionDeposit, setCautionDeposit] = useState('50000');
  const [maxGuests, setMaxGuests] = useState('4');
  const [amenities, setAmenities] = useState<string[]>([
    '24/7 Power',
    'High-Speed Wi-Fi',
    'Smart TV',
    'Gated Security',
  ]);

  const [stagedPhotos, setStagedPhotos] = useState<
    { id: string; imageUrl: string; fileName: string; categoryTag: ImageCategoryTag; caption: string }[]
  >([]);
  const [uploadProgress, setUploadProgress] = useState<number | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [formError, setFormError] = useState('');

  useEffect(() => {
    setSector(createListingDefaultSector || 'shortlets');
    setFormError('');
  }, [createListingDefaultSector, isCreateListingOpen]);

  if (!isCreateListingOpen) return null;

  const isAdminUser = user.role === 'ADMIN';
  const isEmailVerified = isAdminUser || user.emailVerified || user.emailOtpVerified;
  const isKycVerified = isAdminUser || user.verificationStatus === 'VERIFIED';
  const isSubscriptionActive = isAdminUser || user.subscriptionStatus === 'ACTIVE';
  const canCreateOrUpload = user.isAuthenticated && isEmailVerified && isKycVerified && isSubscriptionActive;
  const minPhotosRequired = sector === 'shortlets' ? 5 : 1;

  const toggleAmenity = (item: string) => {
    setAmenities((prev) =>
      prev.includes(item) ? prev.filter((a) => a !== item) : [...prev, item]
    );
  };

  const handlePhotoFiles = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = e.target.files;
    if (!files || files.length === 0) return;

    if (!user.isAuthenticated) {
      setFormError('Sign in first to upload listing photos.');
      openAuthModal();
      e.target.value = '';
      return;
    }
    if (!isKycVerified) {
      setFormError('Super Admin KYC approval is required before uploading photos or listing assets.');
      e.target.value = '';
      return;
    }
    if (!isSubscriptionActive) {
      setFormError('Activate a monthly Paystack Partner plan before uploading photos or creating listings.');
      e.target.value = '';
      return;
    }

    const defaultTag: ImageCategoryTag =
      sector === 'land'
        ? 'Land Boundary & Survey'
        : sector === 'shortlets' || sector === 'hotels'
          ? 'Interior / Room'
          : 'Exterior / Facade';

    const validFiles = Array.from(files)
      .filter((f) => f.type.startsWith('image/'))
      .slice(0, 10);

    if (validFiles.length === 0) {
      showToast('Select valid image files (JPG, PNG, WebP).', 'error');
      e.target.value = '';
      return;
    }

    setFormError('');
    const uploadedItems: {
      id: string;
      imageUrl: string;
      fileName: string;
      categoryTag: ImageCategoryTag;
      caption: string;
    }[] = [];

    for (let i = 0; i < validFiles.length; i++) {
      const file = validFiles[i];
      try {
        setUploadProgress(Math.round((i / validFiles.length) * 100));
        let finalUrl = '';
        try {
          finalUrl = await uploadListingImageToStorage(
            file,
            sector,
            draftListingId,
            (pct) => {
              const overall = Math.round(((i + pct / 100) / validFiles.length) * 100);
              setUploadProgress(overall);
            }
          );
        } catch {
          finalUrl = await compressImageToSafeDataUrl(file);
        }
        uploadedItems.push({
          id: `mdl-img-${Date.now()}-${i}`,
          imageUrl: finalUrl,
          fileName: file.name,
          categoryTag: defaultTag,
          caption: `${defaultTag} — ${title.trim() || sector.toUpperCase()}`,
        });
      } catch (err) {
        setFormError(
          err instanceof Error
            ? err.message
            : 'Photo upload failed. Please choose a JPG, PNG, or WebP image and retry.'
        );
      }
    }

    setUploadProgress(null);
    e.target.value = '';

    if (uploadedItems.length > 0) {
      setStagedPhotos((prev) => [...prev, ...uploadedItems]);
      showToast(`Uploaded ${uploadedItems.length} photo(s) from your device.`);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError('');

    if (!user.isAuthenticated) {
      setFormError('Sign in before publishing a listing.');
      openAuthModal();
      return;
    }
    if (!isEmailVerified) {
      setFormError('Complete mandatory Email / OTP verification before creating a listing.');
      openAuthModal();
      return;
    }
    if (!isKycVerified) {
      setFormError('Complete Partner KYC Onboarding and wait for Super Admin approval first.');
      closeCreateListingModal();
      navigate('/onboarding');
      return;
    }
    if (!isSubscriptionActive) {
      setFormError('Activate a BASIC, STANDARD, or PREMIUM plan via Paystack before creating a listing.');
      closeCreateListingModal();
      navigate('/subscriptions');
      return;
    }
    if (sector === 'shortlets' && stagedPhotos.length < 5) {
      setFormError(
        `Shortlet apartments require at least 5 high-resolution uploaded photos (${stagedPhotos.length}/5 uploaded).`
      );
      return;
    }

    const numericPrice = Math.max(1000, Number(price) || 50_000);
    const cityGeo = CITY_STATE_MAP[city];
    const id = `${sector.slice(0, 2)}-${Date.now().toString().slice(-6)}`;

    const imageBySector: Record<SectorType, string> = {
      land: IMAGES.land,
      properties: IMAGES.property,
      hostels: IMAGES.hostel,
      shortlets: IMAGES.shortlet,
      hotels: IMAGES.hotel,
    };

    const priceUnitBySector: Record<SectorType, string> = {
      land: 'per plot (600 SQM)',
      properties:
        transactionMode === 'buy'
          ? 'outright sale'
          : transactionMode === 'monthly_rent'
            ? 'per month'
            : 'per annum',
      hostels: 'per session',
      shortlets: 'per night',
      hotels: 'starting per night',
    };

    const galleryImages =
      stagedPhotos.length > 0
        ? stagedPhotos.map((p) => p.imageUrl)
        : [imageBySector[sector]];

    const newListing: Listing = {
      id,
      ownerId: user.id,
      title: title.trim() || `New ${sector.toUpperCase()} Listing — ${neighbourhood}`,
      sector,
      category: sectorToCategory(sector),
      status: isAdminUser ? 'APPROVED' : 'PENDING_REVIEW',
      price: numericPrice,
      nightlyRate: sector === 'shortlets' ? numericPrice : undefined,
      cautionDeposit: sector === 'shortlets' ? Math.max(0, Number(cautionDeposit) || 0) : undefined,
      maxGuests: sector === 'shortlets' ? Math.max(1, Number(maxGuests) || 2) : undefined,
      amenities: sector === 'shortlets' ? amenities : undefined,
      bookedDateRanges: [],
      priceUnit: priceUnitBySector[sector],
      description:
        description.trim() ||
        `Verified ${sector} asset in ${neighbourhood}, ${city} listed on SMART ASSETZ.`,
      location: {
        state: cityGeo.state,
        city,
        neighbourhood: neighbourhood.trim() || city,
        address: address.trim() || `${neighbourhood.trim() || city}, ${city}`,
        formattedAddress: (formattedAddress || address).trim() || undefined,
        placeId: placeId || undefined,
        coordinates: {
          lat: coords.lat,
          lng: coords.lng,
          ...latLngToApproximatePercent(coords.lat, coords.lng),
        },
      },
      verificationStatus: isAdminUser ? 'verified' : 'pending',
      verificationNote: isAdminUser
        ? 'Verified & published directly by SMART ASSETZ Admin.'
        : 'Newly created by partner — awaiting AYSMART Admin approval.',
      images: galleryImages,
      createdAt: new Date().toISOString().slice(0, 10),
      partner: {
        id: activePartner.id,
        name: user.fullName || activePartner.contactName,
        company: activePartner.businessName,
        email: user.email || activePartner.email || undefined,
        phone: user.phone || activePartner.phone,
        whatsapp: (user.phone || activePartner.phone).replace(/\D/g, ''),
        verifiedPartner: user.verificationStatus === 'VERIFIED' || activePartner.kycStatus === 'Verified',
        responseRate: '99%',
      },
    };

    if (sector === 'land') {
      newListing.landDetails = {
        category: 'Residential',
        sizeSqm: 600,
        plotsCount: 2,
        pricePerPlot: numericPrice,
        titleDocuments: ['Survey Plan'],
        negotiable: true,
        topography: 'Dry Land',
        infrastructure: ['Graded Access Road', 'Perimeter Beacons'],
        roadAccess: 'Tarred Estate Access',
      };
    } else if (sector === 'properties') {
      newListing.propertyDetails = {
        transactionMode,
        availabilityStatus: 'Available',
        propertyType: 'Modern Residence',
        bedrooms: 3,
        bathrooms: 3,
        toilets: 4,
        kitchens: 1,
        parkingSpaces: 2,
        sizeSqm: 280,
        furnishing: 'Semi-Furnished',
        cautionFeePct: transactionMode === 'buy' ? 0 : 10,
        agencyFeePct: 10,
        legalFeePct: 5,
        amenities: ['Gated Security', 'Borehole Water', 'Prepaid Meter'],
      };
    } else if (sector === 'hostels') {
      const rooms = Math.max(1, Number(totalRooms) || 20);
      newListing.hostelDetails = {
        institution,
        distanceKm: 0.9,
        roomCategory: 'Single Self-Con',
        genderPolicy: 'Mixed',
        availableRooms: rooms,
        totalRooms: rooms,
        utilities: ['Solar Power', 'Borehole Water', '24/7 Security'],
        academicSessionNote: '2026/2027 academic session (12 months)',
        caretakerOnSite: true,
      };
    } else if (sector === 'shortlets') {
      const numericWeekend = Math.max(1000, Number(weekendRate) || Math.round(numericPrice * 1.15));
      const numericCaution = Math.max(0, Number(cautionDeposit) || 50_000);
      const numericGuests = Math.max(1, Number(maxGuests) || 4);
      const bedroomsCount =
        apartmentType === 'Studio'
          ? 1
          : apartmentType === '1-Bed'
            ? 1
            : apartmentType === '2-Bed'
              ? 2
              : 3;

      newListing.shortletDetails = {
        apartmentType,
        maxGuests: numericGuests,
        bedrooms: bedroomsCount,
        bathrooms: bedroomsCount,
        dailyRate: numericPrice,
        weekendRate: numericWeekend,
        seasonalMultiplierPct: 0,
        cautionDeposit: numericCaution,
        blockedDates: [],
        houseRules: ['Valid Government ID at check-in', 'Check-in 2:00 PM · Check-out 11:00 AM'],
        cancellationPolicy: 'Free cancellation up to 48 hours before arrival.',
        amenities: amenities.length > 0 ? amenities : ['24/7 Power', 'High-Speed Wi-Fi'],
      };
    } else if (sector === 'hotels') {
      newListing.hotelDetails = {
        starRating: 4,
        facilities: ['Pool', 'Restaurant', 'Conference Hall'],
        checkInTime: '2:00 PM',
        checkOutTime: '12:00 PM',
        roomCategories: [
          {
            id: `${id}-std`,
            name: 'Standard',
            nightlyRate: numericPrice,
            roomsRemaining: 8,
            maxGuests: 2,
            bedType: 'Queen Bed',
            breakfastIncluded: true,
          },
          {
            id: `${id}-dlx`,
            name: 'Deluxe',
            nightlyRate: Math.round(numericPrice * 1.4),
            roomsRemaining: 4,
            maxGuests: 2,
            bedType: 'King Bed',
            breakfastIncluded: true,
          },
          {
            id: `${id}-exec`,
            name: 'Executive Suite',
            nightlyRate: Math.round(numericPrice * 2.1),
            roomsRemaining: 2,
            maxGuests: 4,
            bedType: 'Ambassador Suite',
            breakfastIncluded: true,
          },
        ],
      };
    }

    setIsSubmitting(true);
    try {
      const ok = await createListing(newListing, stagedPhotos);
      if (ok) {
        setStagedPhotos([]);
        setTitle('');
        setAddress('');
        setDescription('');
        closeCreateListingModal();
        navigate(SECTOR_ROUTE_MAP[sector]);
      }
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="create-listing-heading"
      className="fixed inset-0 z-50 overflow-y-auto bg-slate-950/65 p-3 sm:p-4 backdrop-blur-xs"
    >
      <div className="flex min-h-full items-center justify-center py-2">
        <div className="relative max-h-[92dvh] w-full max-w-2xl overflow-y-auto rounded-2xl border border-slate-200 bg-white p-5 sm:p-6 shadow-2xl dark:border-slate-800 dark:bg-slate-900">
          <button
            type="button"
            onClick={closeCreateListingModal}
            aria-label="Close create listing modal"
            className="absolute top-4 right-4 rounded-xl p-2 text-slate-400 hover:bg-slate-100 hover:text-slate-700 dark:hover:bg-slate-800"
          >
            <X className="h-5 w-5" />
          </button>

          <h2
            id="create-listing-heading"
            className="font-display text-xl font-bold text-slate-900 dark:text-white"
          >
            {isAdminUser
              ? `Admin Upload & Publish Property (${sector.toUpperCase()})`
              : `Create Live Listing (${sector === 'shortlets' ? 'Shortlets-First Priority' : sector.toUpperCase()})`}
          </h2>
          <p className="mt-1 text-xs text-slate-600 dark:text-slate-400">
            {isAdminUser
              ? 'Properties uploaded from the Super Admin dashboard go live immediately on the Consumer Marketplace and Portal screens.'
              : 'Photos upload directly from your device; new listings stay under Admin review until approved to go live.'}
          </p>

          {!canCreateOrUpload && (
            <div className="mt-4 flex flex-wrap items-center justify-between gap-2 rounded-xl border border-amber-200 bg-amber-50 p-3 text-xs text-amber-900 dark:border-amber-900/60 dark:bg-amber-950/30 dark:text-amber-200">
              <div className="flex items-center gap-2">
                <ShieldAlert className="h-4 w-4 shrink-0 text-amber-600" />
                <span>
                  {!user.isAuthenticated
                    ? 'Sign in with Email/Password, Google, or Apple to upload photos and publish.'
                    : !isEmailVerified
                    ? 'Verify your Email / 6-digit OTP to unlock Partner onboarding.'
                    : !isKycVerified
                    ? 'Partner profile approval required: Complete KYC Onboarding & await Super Admin verification.'
                    : 'Your profile is approved! Activate a monthly Paystack plan (₦2k–₦5k/mo) to create listings & upload photos.'}
                </span>
              </div>
              <button
                type="button"
                onClick={() => {
                  if (!user.isAuthenticated || !isEmailVerified) {
                    openAuthModal();
                  } else if (!isKycVerified) {
                    closeCreateListingModal();
                    navigate('/onboarding');
                  } else {
                    closeCreateListingModal();
                    navigate('/subscriptions');
                  }
                }}
                className="rounded-lg bg-[#5B21B6] px-3 py-1.5 font-semibold text-white shrink-0"
              >
                {!user.isAuthenticated
                  ? 'Sign In'
                  : !isEmailVerified
                  ? 'Verify Email'
                  : !isKycVerified
                  ? 'Go to KYC'
                  : 'Subscribe via Paystack'}
              </button>
            </div>
          )}

          <form onSubmit={handleSubmit} className="mt-5 space-y-4">
            {/* Sector Picker */}
            <div>
              <label className="mb-1.5 block text-xs font-semibold text-slate-700 dark:text-slate-300">
                Select Target Portal
              </label>
              <div className="grid grid-cols-2 gap-2 sm:grid-cols-5">
                {(['shortlets', 'properties', 'land', 'hostels', 'hotels'] as SectorType[]).map(
                  (item) => (
                    <button
                      key={item}
                      type="button"
                      onClick={() => {
                        setSector(item);
                        setFormError('');
                      }}
                      className={`rounded-xl border px-3 py-2 text-xs font-semibold capitalize transition-colors whitespace-nowrap ${
                        sector === item
                          ? 'border-[#5B21B6] bg-[#5B21B6] text-white'
                          : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-300'
                      }`}
                    >
                      {item}
                    </button>
                  )
                )}
              </div>
            </div>

            <div className="grid gap-4 sm:grid-cols-2">
              <div className="sm:col-span-2">
                <label
                  htmlFor="new-listing-title"
                  className="mb-1 block text-xs font-semibold text-slate-700 dark:text-slate-300"
                >
                  Listing Title
                </label>
                <input
                  id="new-listing-title"
                  type="text"
                  required
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  placeholder={
                    sector === 'shortlets'
                      ? 'e.g., Admiralty Waterfront 2-Bed Luxury Shortlet'
                      : 'e.g., Tanke GRA Surveyed 600 SQM Plot'
                  }
                  className="h-10 w-full rounded-xl border border-slate-200 bg-white px-3 text-sm text-slate-900 focus:border-[#5B21B6] focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-white"
                />
              </div>

              <div>
                <label
                  htmlFor="new-listing-city"
                  className="mb-1 block text-xs font-semibold text-slate-700 dark:text-slate-300"
                >
                  City
                </label>
                <select
                  id="new-listing-city"
                  value={city}
                  onChange={(e) => {
                    const nextCity = e.target.value as CityName;
                    setCity(nextCity);
                    if (!placeId) setCoords(CITY_STATE_MAP[nextCity]);
                  }}
                  className="h-10 w-full rounded-xl border border-slate-200 bg-white px-3 text-sm text-slate-900 focus:border-[#5B21B6] focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-white"
                >
                  {(['Lagos', 'Abuja', 'Ilorin', 'Ibadan', 'Osogbo'] as CityName[]).map((c) => (
                    <option key={c} value={c}>
                      {c}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label
                  htmlFor="new-listing-neighbourhood"
                  className="mb-1 block text-xs font-semibold text-slate-700 dark:text-slate-300"
                >
                  Neighbourhood / Corridor
                </label>
                <input
                  id="new-listing-neighbourhood"
                  type="text"
                  required
                  value={neighbourhood}
                  onChange={(e) => setNeighbourhood(e.target.value)}
                  placeholder="e.g., Lekki Phase 1, Ikoyi, Tanke"
                  className="h-10 w-full rounded-xl border border-slate-200 bg-white px-3 text-sm text-slate-900 focus:border-[#5B21B6] focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-white"
                />
              </div>

              <div>
                <label
                  htmlFor="new-listing-price"
                  className="mb-1 block text-xs font-semibold text-slate-700 dark:text-slate-300"
                >
                  {sector === 'shortlets' ? 'Nightly Rate (₦)' : 'Price / Base Rate (₦)'}
                </label>
                <input
                  id="new-listing-price"
                  type="number"
                  min={1000}
                  required
                  value={price}
                  onChange={(e) => setPrice(e.target.value)}
                  className="h-10 w-full rounded-xl border border-slate-200 bg-white px-3 font-mono text-sm text-slate-900 tabular-nums focus:border-[#5B21B6] focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-white"
                />
              </div>

              {sector === 'shortlets' && (
                <>
                  <div>
                    <label
                      htmlFor="new-shortlet-weekend"
                      className="mb-1 block text-xs font-semibold text-slate-700 dark:text-slate-300"
                    >
                      Fri/Sat Weekend Rate (₦)
                    </label>
                    <input
                      id="new-shortlet-weekend"
                      type="number"
                      min={1000}
                      value={weekendRate}
                      onChange={(e) => setWeekendRate(e.target.value)}
                      className="h-10 w-full rounded-xl border border-slate-200 bg-white px-3 font-mono text-sm tabular-nums dark:border-slate-700 dark:bg-slate-950 dark:text-white"
                    />
                  </div>
                  <div>
                    <label
                      htmlFor="new-shortlet-caution"
                      className="mb-1 block text-xs font-semibold text-slate-700 dark:text-slate-300"
                    >
                      Caution Deposit (₦)
                    </label>
                    <input
                      id="new-shortlet-caution"
                      type="number"
                      min={0}
                      value={cautionDeposit}
                      onChange={(e) => setCautionDeposit(e.target.value)}
                      className="h-10 w-full rounded-xl border border-slate-200 bg-white px-3 font-mono text-sm tabular-nums dark:border-slate-700 dark:bg-slate-950 dark:text-white"
                    />
                  </div>
                  <div>
                    <label
                      htmlFor="new-shortlet-guests"
                      className="mb-1 block text-xs font-semibold text-slate-700 dark:text-slate-300"
                    >
                      Max Guests
                    </label>
                    <input
                      id="new-shortlet-guests"
                      type="number"
                      min={1}
                      max={16}
                      value={maxGuests}
                      onChange={(e) => setMaxGuests(e.target.value)}
                      className="h-10 w-full rounded-xl border border-slate-200 bg-white px-3 font-mono text-sm tabular-nums dark:border-slate-700 dark:bg-slate-950 dark:text-white"
                    />
                  </div>
                  <div className="sm:col-span-2">
                    <label
                      htmlFor="new-shortlet-type"
                      className="mb-1 block text-xs font-semibold text-slate-700 dark:text-slate-300"
                    >
                      Apartment Category
                    </label>
                    <select
                      id="new-shortlet-type"
                      value={apartmentType}
                      onChange={(e) =>
                        setApartmentType(e.target.value as typeof apartmentType)
                      }
                      className="h-10 w-full rounded-xl border border-slate-200 bg-white px-3 text-sm dark:border-slate-700 dark:bg-slate-950 dark:text-white"
                    >
                      <option value="Studio">Studio Apartment</option>
                      <option value="1-Bed">1-Bedroom Apartment</option>
                      <option value="2-Bed">2-Bedroom Apartment</option>
                      <option value="Penthouse">Luxury Penthouse</option>
                      <option value="Villa">Luxury Villa / 3+ Bed</option>
                    </select>
                  </div>
                  <div className="sm:col-span-2">
                    <span className="mb-1.5 block text-xs font-semibold text-slate-700 dark:text-slate-300">
                      Included Amenities
                    </span>
                    <div className="flex flex-wrap gap-1.5">
                      {SHORTLET_AMENITY_OPTIONS.map((am) => {
                        const active = amenities.includes(am);
                        return (
                          <button
                            key={am}
                            type="button"
                            onClick={() => toggleAmenity(am)}
                            className={`rounded-lg border px-2.5 py-1 text-[11px] font-semibold transition-colors ${
                              active
                                ? 'border-[#5B21B6] bg-violet-50 text-[#5B21B6] dark:bg-violet-950/60 dark:text-violet-300'
                                : 'border-slate-200 text-slate-600 dark:border-slate-700 dark:text-slate-400'
                            }`}
                          >
                            {am}
                          </button>
                        );
                      })}
                    </div>
                  </div>
                </>
              )}

              {sector === 'properties' && (
                <div>
                  <label
                    htmlFor="new-listing-txmode"
                    className="mb-1 block text-xs font-semibold text-slate-700 dark:text-slate-300"
                  >
                    Transaction Mode
                  </label>
                  <select
                    id="new-listing-txmode"
                    value={transactionMode}
                    onChange={(e) => setTransactionMode(e.target.value as PropertyTransactionMode)}
                    className="h-10 w-full rounded-xl border border-slate-200 bg-white px-3 text-sm text-slate-900 dark:border-slate-700 dark:bg-slate-950 dark:text-white"
                  >
                    <option value="buy">Outright Sale</option>
                    <option value="annual_rent">Annual Rent</option>
                    <option value="monthly_rent">Monthly Rent</option>
                    <option value="commercial">Commercial Lease</option>
                  </select>
                </div>
              )}

              {sector === 'hostels' && (
                <>
                  <div>
                    <label
                      htmlFor="new-listing-inst"
                      className="mb-1 block text-xs font-semibold text-slate-700 dark:text-slate-300"
                    >
                      Target Institution
                    </label>
                    <select
                      id="new-listing-inst"
                      value={institution}
                      onChange={(e) => setInstitution(e.target.value as InstitutionName)}
                      className="h-10 w-full rounded-xl border border-slate-200 bg-white px-3 text-sm text-slate-900 dark:border-slate-700 dark:bg-slate-950 dark:text-white"
                    >
                      {(
                        [
                          'KWASU Malete',
                          'University of Ilorin',
                          'University of Ibadan',
                          'Osun State University',
                          'UNILAG',
                          'University of Abuja',
                        ] as InstitutionName[]
                      ).map((inst) => (
                        <option key={inst} value={inst}>
                          {inst}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label
                      htmlFor="new-listing-rooms"
                      className="mb-1 block text-xs font-semibold text-slate-700 dark:text-slate-300"
                    >
                      Total Rooms
                    </label>
                    <input
                      id="new-listing-rooms"
                      type="number"
                      min={1}
                      value={totalRooms}
                      onChange={(e) => setTotalRooms(e.target.value)}
                      className="h-10 w-full rounded-xl border border-slate-200 bg-white px-3 font-mono text-sm tabular-nums dark:border-slate-700 dark:bg-slate-950 dark:text-white"
                    />
                  </div>
                </>
              )}

              <div className="sm:col-span-2 space-y-2.5">
                <label
                  htmlFor="new-listing-address"
                  className="block text-xs font-semibold text-slate-700 dark:text-slate-300"
                >
                  Exact Street Address &amp; Landmark (Google Maps Autocomplete)
                </label>
                <PlaceAutocompleteInput
                  id="new-listing-address"
                  value={address}
                  onChange={(val) => {
                    setAddress(val);
                    setPlaceId('');
                  }}
                  onPlaceSelected={(place: SelectedPlaceResult) => {
                    setAddress(place.formattedAddress);
                    setFormattedAddress(place.formattedAddress);
                    setPlaceId(place.placeId || '');
                    setCoords({ lat: place.lat, lng: place.lng });
                    if (place.city) setCity(place.city);
                    if (place.neighbourhood) setNeighbourhood(place.neighbourhood);
                  }}
                  placeholder="Start typing Plot, Street, or Estate (e.g. Admiralty Way, Lekki Phase 1)"
                  ariaLabel="Listing street address autocomplete"
                />
                <LocationMapPreview
                  lat={coords.lat}
                  lng={coords.lng}
                  label={title || `${sector.toUpperCase()} Pin`}
                  sublabel={address || `${neighbourhood}, ${city}`}
                  heightClassName="h-40"
                  interactivePin
                  onPinMove={(lat, lng) => setCoords({ lat, lng })}
                />
              </div>

              <div className="sm:col-span-2">
                <label
                  htmlFor="new-listing-desc"
                  className="mb-1 block text-xs font-semibold text-slate-700 dark:text-slate-300"
                >
                  Brief Description
                </label>
                <textarea
                  id="new-listing-desc"
                  rows={2}
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  placeholder="Highlight 24/7 power, internet speed, security, or title status..."
                  className="w-full rounded-xl border border-slate-200 bg-white p-3 text-sm text-slate-900 focus:border-[#5B21B6] focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-white"
                />
              </div>

              {/* Firebase Storage Photos Upload */}
              <div className="sm:col-span-2 space-y-2">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="text-xs font-semibold text-slate-700 dark:text-slate-300">
                    Listing Gallery Photos ({stagedPhotos.length} / {minPhotosRequired} minimum)
                  </span>
                  <span
                    className={`inline-flex items-center gap-1 text-[11px] font-semibold ${
                      stagedPhotos.length >= minPhotosRequired ? 'text-[#059669]' : 'text-amber-600'
                    }`}
                  >
                    <ShieldCheck className="h-3.5 w-3.5" />
                    {sector === 'shortlets'
                      ? 'Shortlets require >= 5 photos'
                      : 'Admin Pre-Live Gate'}
                  </span>
                </div>

                <label
                  className={`flex flex-col items-center justify-center rounded-xl border border-dashed px-3 py-4 text-center ${
                    canCreateOrUpload
                      ? 'cursor-pointer border-slate-300 bg-slate-50 hover:border-[#5B21B6] dark:border-slate-700 dark:bg-slate-950'
                      : 'cursor-not-allowed border-slate-200 bg-slate-100/70 opacity-60 dark:border-slate-800 dark:bg-slate-950/40'
                  }`}
                >
                  <UploadCloud className="h-5 w-5 text-[#5B21B6] dark:text-violet-400" />
                  <span className="mt-1 text-xs font-semibold text-slate-800 dark:text-slate-200">
                    {uploadProgress !== null
                      ? `Uploading Photos (${uploadProgress}%)...`
                      : `Select ${sector} images from your device (JPG, PNG, WebP)`}
                  </span>
                  <span className="text-[11px] text-slate-500 dark:text-slate-400">
                    Multi-select supported · Stays under review until Admin approves
                  </span>
                  <input
                    type="file"
                    accept="image/*"
                    multiple
                    disabled={!canCreateOrUpload || uploadProgress !== null}
                    onChange={handlePhotoFiles}
                    className="sr-only"
                  />
                </label>

                {stagedPhotos.length > 0 && (
                  <div className="grid grid-cols-3 gap-2 pt-1 sm:grid-cols-5">
                    {stagedPhotos.map((p) => (
                      <div
                        key={p.id}
                        className="relative overflow-hidden rounded-lg border border-slate-200 dark:border-slate-700"
                      >
                        <img src={p.imageUrl} alt={p.fileName} className="h-14 w-full object-cover" />
                        <button
                          type="button"
                          onClick={() =>
                            setStagedPhotos((prev) => prev.filter((item) => item.id !== p.id))
                          }
                          aria-label={`Remove ${p.fileName}`}
                          className="absolute top-1 right-1 rounded-full bg-slate-950/75 p-0.5 text-white hover:bg-red-600"
                        >
                          <Trash2 className="h-3 w-3" />
                        </button>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>

            {formError && <p className="text-xs font-semibold text-red-600">{formError}</p>}

            <div className="flex flex-col-reverse items-stretch justify-between gap-3 pt-2 sm:flex-row sm:items-center">
              <button
                type="button"
                onClick={() => {
                  closeCreateListingModal();
                  navigate(SECTOR_ROUTE_MAP[sector]);
                }}
                className="text-center sm:text-left text-xs font-semibold text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-white"
              >
                Open {sector} suite directly →
              </button>

              <button
                type="submit"
                disabled={!canCreateOrUpload || isSubmitting || uploadProgress !== null}
                className="inline-flex min-h-[44px] items-center justify-center gap-2 rounded-xl bg-[#5B21B6] px-5 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-[#7C3AED] disabled:cursor-not-allowed disabled:opacity-60"
              >
                <span>
                  {isSubmitting
                    ? 'Publishing...'
                    : isAdminUser
                      ? 'Upload & Publish Live Now'
                      : 'Submit Listing for Review'}
                </span>
                <ArrowRight className="h-4 w-4" />
              </button>
            </div>
          </form>
        </div>
      </div>
    </div>
  );
};
