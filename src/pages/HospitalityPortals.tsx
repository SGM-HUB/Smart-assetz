import React, { useEffect, useMemo, useState } from 'react';
import { MapPin } from 'lucide-react';
import { isListingApprovedPublic, useMarketplace } from '../context/MarketplaceContext';
import {
  CityName,
  GenderPolicy,
  HostelRoomCategory,
  InstitutionName,
  Listing,
  ShortletType,
} from '../types/marketplace';
import { filterListings } from '../utils/marketplace';
import { ListingCard } from '../components/ListingCard';
import { InspectionBookingModal } from '../components/InspectionBookingModal';

const INSTITUTIONS: (InstitutionName | 'All')[] = [
  'All',
  'KWASU Malete',
  'University of Ilorin',
  'University of Ibadan',
  'Osun State University',
  'UNILAG',
  'University of Abuja',
];

const ROOM_CATEGORIES: (HostelRoomCategory | 'All')[] = [
  'All',
  'Single Self-Con',
  'Room & Parlour',
  'Shared',
  'Hostel Building',
];

const GENDER_POLICIES: (GenderPolicy | 'All')[] = [
  'All',
  'Female-Only',
  'Male-Only',
  'Mixed',
];

export const HostelsPortal: React.FC = () => {
  const { listings, heroSearchPreset, setHeroSearchPreset, navigate, currency, formatPrice } =
    useMarketplace();

  const [institution, setInstitution] = useState<InstitutionName | 'All'>('All');
  const [maxDistanceKm, setMaxDistanceKm] = useState<number>(0);
  const [roomCategory, setRoomCategory] = useState<HostelRoomCategory | 'All'>('All');
  const [genderPolicy, setGenderPolicy] = useState<GenderPolicy | 'All'>('All');
  const [maxBudget, setMaxBudget] = useState<number>(0);

  useEffect(() => {
    if (heroSearchPreset && heroSearchPreset.sector === 'hostels') {
      if (heroSearchPreset.neighbourhood.toLowerCase().includes('kwasu')) {
        setInstitution('KWASU Malete');
      } else if (heroSearchPreset.neighbourhood.toLowerCase().includes('unilorin')) {
        setInstitution('University of Ilorin');
      }
      if (heroSearchPreset.budget) setMaxBudget(Number(heroSearchPreset.budget));
      setHeroSearchPreset(null);
    }
  }, [heroSearchPreset, setHeroSearchPreset]);

  const filtered = useMemo(
    () =>
      filterListings(
        listings.filter((l) => isListingApprovedPublic(l)),
        {
          sector: 'hostels',
          institution,
          maxDistanceKm: maxDistanceKm || undefined,
          roomCategory,
          genderPolicy,
          maxPrice: maxBudget || undefined,
        }
      ),
    [listings, institution, maxDistanceKm, roomCategory, genderPolicy, maxBudget]
  );

  return (
    <div className="mx-auto max-w-7xl px-3.5 py-6 pb-20 sm:px-6 sm:py-8 md:pb-8">
      <div className="flex flex-col justify-between gap-4 border-b border-slate-200 pb-6 sm:flex-row sm:items-end dark:border-slate-800">
        <div>
          <p className="text-xs font-bold tracking-wider text-violet-700 dark:text-violet-400">
            PORTAL 03 · CAMPUS-FIRST STUDENT HOUSING
          </p>
          <h1 className="mt-1 font-display text-2xl sm:text-3xl font-extrabold text-slate-900 dark:text-white">
            Verified Student Hostels & Campus Lodges
          </h1>
          <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">
            Filter by university gate distance, solar power, borehole water, gender policy, and live rooms remaining.
          </p>
        </div>
        <button
          type="button"
          onClick={() => navigate('/search?view=map&type=hostels')}
          className="inline-flex w-fit items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-xs font-semibold text-slate-800 hover:border-[#5B21B6] hover:text-[#5B21B6] dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200 whitespace-nowrap shrink-0"
        >
          <MapPin className="h-4 w-4 text-[#5B21B6] dark:text-violet-400" />
          Track on Live Map
        </button>
      </div>

      <div className="mt-6 grid gap-3 rounded-2xl border border-slate-200 bg-white p-4 sm:grid-cols-2 lg:grid-cols-5 dark:border-slate-800 dark:bg-slate-900">
        <div>
          <label htmlFor="hostel-inst" className="block text-[11px] font-semibold text-slate-500 mb-1">
            Institution
          </label>
          <select
            id="hostel-inst"
            value={institution}
            onChange={(e) => setInstitution(e.target.value as InstitutionName | 'All')}
            className="h-10 w-full rounded-xl border border-slate-200 bg-white px-3 text-sm text-slate-900 dark:border-slate-700 dark:bg-slate-950 dark:text-white"
          >
            {INSTITUTIONS.map((inst) => (
              <option key={inst} value={inst}>
                {inst === 'All' ? 'All Campuses' : inst}
              </option>
            ))}
          </select>
        </div>

        <div>
          <label htmlFor="hostel-dist" className="block text-[11px] font-semibold text-slate-500 mb-1">
            Distance from Gate
          </label>
          <select
            id="hostel-dist"
            value={maxDistanceKm}
            onChange={(e) => setMaxDistanceKm(Number(e.target.value))}
            className="h-10 w-full rounded-xl border border-slate-200 bg-white px-3 text-sm text-slate-900 dark:border-slate-700 dark:bg-slate-950 dark:text-white"
          >
            <option value={0}>Any Distance</option>
            <option value={1}>&lt; 1 km (Walkable)</option>
            <option value={3}>&lt; 3 km</option>
            <option value={5}>&lt; 5 km</option>
          </select>
        </div>

        <div>
          <label htmlFor="hostel-cat" className="block text-[11px] font-semibold text-slate-500 mb-1">
            Room Category
          </label>
          <select
            id="hostel-cat"
            value={roomCategory}
            onChange={(e) => setRoomCategory(e.target.value as HostelRoomCategory | 'All')}
            className="h-10 w-full rounded-xl border border-slate-200 bg-white px-3 text-sm text-slate-900 dark:border-slate-700 dark:bg-slate-950 dark:text-white"
          >
            {ROOM_CATEGORIES.map((c) => (
              <option key={c} value={c}>
                {c === 'All' ? 'All Categories' : c}
              </option>
            ))}
          </select>
        </div>

        <div>
          <label htmlFor="hostel-gender" className="block text-[11px] font-semibold text-slate-500 mb-1">
            Gender Policy
          </label>
          <select
            id="hostel-gender"
            value={genderPolicy}
            onChange={(e) => setGenderPolicy(e.target.value as GenderPolicy | 'All')}
            className="h-10 w-full rounded-xl border border-slate-200 bg-white px-3 text-sm text-slate-900 dark:border-slate-700 dark:bg-slate-950 dark:text-white"
          >
            {GENDER_POLICIES.map((g) => (
              <option key={g} value={g}>
                {g === 'All' ? 'Any Policy' : g}
              </option>
            ))}
          </select>
        </div>

        <div>
          <label htmlFor="hostel-budget" className="block text-[11px] font-semibold text-slate-500 mb-1">
            Annual Budget ({currency})
          </label>
          <select
            id="hostel-budget"
            value={maxBudget}
            onChange={(e) => setMaxBudget(Number(e.target.value))}
            className="h-10 w-full rounded-xl border border-slate-200 bg-white px-3 text-sm text-slate-900 tabular-nums dark:border-slate-700 dark:bg-slate-950 dark:text-white"
          >
            <option value={0}>Any Budget</option>
            <option value={200000}>Up to {formatPrice(200000, true)}</option>
            <option value={300000}>Up to {formatPrice(300000, true)}</option>
            <option value={450000}>Up to {formatPrice(450000, true)}</option>
          </select>
        </div>
      </div>

      <div className="mt-6 grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
        {filtered.length === 0 ? (
          <div className="col-span-full rounded-2xl border border-slate-200 bg-white p-10 text-center dark:border-slate-800 dark:bg-slate-900">
            <p className="font-display text-lg font-bold text-slate-900 dark:text-white">
              No hostels found for these criteria
            </p>
            <button
              type="button"
              onClick={() => {
                setInstitution('All');
                setMaxDistanceKm(0);
                setRoomCategory('All');
                setGenderPolicy('All');
                setMaxBudget(0);
              }}
              className="mt-4 rounded-xl bg-[#5B21B6] px-4 py-2 text-xs font-semibold text-white"
            >
              Reset Hostel Filters
            </button>
          </div>
        ) : (
          filtered.map((item) => <ListingCard key={item.id} listing={item} />)
        )}
      </div>
    </div>
  );
};

export const ShortletsPortal: React.FC = () => {
  const { listings, heroSearchPreset, setHeroSearchPreset, navigate } = useMarketplace();

  const [city, setCity] = useState<CityName | 'All'>('All');
  const [checkIn, setCheckIn] = useState('');
  const [checkOut, setCheckOut] = useState('');
  const [guests, setGuests] = useState<number>(1);
  const [apartmentType, setApartmentType] = useState<ShortletType | 'All'>('All');

  useEffect(() => {
    if (heroSearchPreset && heroSearchPreset.sector === 'shortlets') {
      if (heroSearchPreset.city && heroSearchPreset.city !== 'All') {
        setCity(heroSearchPreset.city as CityName);
      }
      if (heroSearchPreset.checkIn) setCheckIn(heroSearchPreset.checkIn);
      if (heroSearchPreset.checkOut) setCheckOut(heroSearchPreset.checkOut);
      if (heroSearchPreset.guests) setGuests(heroSearchPreset.guests);
      setHeroSearchPreset(null);
    }
  }, [heroSearchPreset, setHeroSearchPreset]);

  const filtered = useMemo(
    () =>
      filterListings(
        listings.filter((l) => isListingApprovedPublic(l)),
        {
          sector: 'shortlets',
          city,
          apartmentType,
          guests,
          checkIn: checkIn && checkOut ? checkIn : undefined,
          checkOut: checkIn && checkOut ? checkOut : undefined,
        }
      ),
    [listings, city, apartmentType, guests, checkIn, checkOut]
  );

  return (
    <div className="mx-auto max-w-7xl px-3.5 py-6 pb-20 sm:px-6 sm:py-8 md:pb-8">
      <div className="flex flex-col justify-between gap-4 border-b border-slate-200 pb-6 sm:flex-row sm:items-end dark:border-slate-800">
        <div>
          <p className="text-xs font-bold tracking-wider text-violet-700 dark:text-violet-400">
            PORTAL 04 · SHORTLETS & AIRBNB STAYS
          </p>
          <h1 className="mt-1 font-display text-2xl sm:text-3xl font-extrabold text-slate-900 dark:text-white">
            Serviced Shortlets & Luxury Apartments
          </h1>
          <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">
            Real-time calendar blocking, transparent caution deposits, and Paystack/Flutterwave checkout.
          </p>
        </div>
        <button
          type="button"
          onClick={() => navigate('/search?view=map&type=shortlets')}
          className="inline-flex w-fit items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-xs font-semibold text-slate-800 hover:border-[#5B21B6] hover:text-[#5B21B6] dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200 whitespace-nowrap shrink-0"
        >
          <MapPin className="h-4 w-4 text-[#5B21B6] dark:text-violet-400" />
          Track on Live Map
        </button>
      </div>

      <div className="mt-6 grid gap-3 rounded-2xl border border-slate-200 bg-white p-4 sm:grid-cols-2 lg:grid-cols-5 dark:border-slate-800 dark:bg-slate-900">
        <div>
          <label htmlFor="sh-city" className="block text-[11px] font-semibold text-slate-500 mb-1">
            City
          </label>
          <select
            id="sh-city"
            value={city}
            onChange={(e) => setCity(e.target.value as CityName | 'All')}
            className="h-10 w-full rounded-xl border border-slate-200 bg-white px-3 text-sm text-slate-900 dark:border-slate-700 dark:bg-slate-950 dark:text-white"
          >
            <option value="All">All Cities</option>
            <option value="Lagos">Lagos</option>
            <option value="Abuja">Abuja</option>
            <option value="Ibadan">Ibadan</option>
            <option value="Ilorin">Ilorin</option>
            <option value="Osogbo">Osogbo</option>
          </select>
        </div>

        <div>
          <label htmlFor="sh-in" className="block text-[11px] font-semibold text-slate-500 mb-1">
            Check-In Date
          </label>
          <input
            id="sh-in"
            type="date"
            value={checkIn}
            onChange={(e) => setCheckIn(e.target.value)}
            className="h-10 w-full rounded-xl border border-slate-200 bg-white px-3 text-sm text-slate-900 dark:border-slate-700 dark:bg-slate-950 dark:text-white"
          />
        </div>

        <div>
          <label htmlFor="sh-out" className="block text-[11px] font-semibold text-slate-500 mb-1">
            Check-Out Date
          </label>
          <input
            id="sh-out"
            type="date"
            value={checkOut}
            onChange={(e) => setCheckOut(e.target.value)}
            className="h-10 w-full rounded-xl border border-slate-200 bg-white px-3 text-sm text-slate-900 dark:border-slate-700 dark:bg-slate-950 dark:text-white"
          />
        </div>

        <div>
          <label htmlFor="sh-guests" className="block text-[11px] font-semibold text-slate-500 mb-1">
            Guests
          </label>
          <select
            id="sh-guests"
            value={guests}
            onChange={(e) => setGuests(Number(e.target.value))}
            className="h-10 w-full rounded-xl border border-slate-200 bg-white px-3 text-sm text-slate-900 dark:border-slate-700 dark:bg-slate-950 dark:text-white"
          >
            <option value={1}>1+ Guest</option>
            <option value={2}>2+ Guests</option>
            <option value={4}>4+ Guests</option>
            <option value={6}>6+ Guests</option>
          </select>
        </div>

        <div>
          <label htmlFor="sh-type" className="block text-[11px] font-semibold text-slate-500 mb-1">
            Apartment Type
          </label>
          <select
            id="sh-type"
            value={apartmentType}
            onChange={(e) => setApartmentType(e.target.value as ShortletType | 'All')}
            className="h-10 w-full rounded-xl border border-slate-200 bg-white px-3 text-sm text-slate-900 dark:border-slate-700 dark:bg-slate-950 dark:text-white"
          >
            <option value="All">All Types</option>
            <option value="Studio">Studio</option>
            <option value="1-Bed">1-Bed</option>
            <option value="2-Bed">2-Bed</option>
            <option value="Penthouse">Penthouse</option>
            <option value="Villa">Villa</option>
          </select>
        </div>
      </div>

      <div className="mt-6 grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
        {filtered.map((item) => (
          <ListingCard key={item.id} listing={item} />
        ))}
      </div>
    </div>
  );
};

export const HotelsPortal: React.FC = () => {
  const { listings, heroSearchPreset, setHeroSearchPreset, navigate } = useMarketplace();

  const [city, setCity] = useState<CityName | 'All'>('All');
  const [minStarRating, setMinStarRating] = useState<number>(0);
  const [requiredFacility, setRequiredFacility] = useState<string>('All');
  const [inspectionListing, setInspectionListing] = useState<Listing | null>(null);

  useEffect(() => {
    if (heroSearchPreset && heroSearchPreset.sector === 'hotels') {
      if (heroSearchPreset.city && heroSearchPreset.city !== 'All') {
        setCity(heroSearchPreset.city as CityName);
      }
      setHeroSearchPreset(null);
    }
  }, [heroSearchPreset, setHeroSearchPreset]);

  const filtered = useMemo(
    () =>
      filterListings(
        listings.filter((l) => isListingApprovedPublic(l)),
        {
          sector: 'hotels',
          city,
          minStarRating: minStarRating || undefined,
          requiredFacility,
        }
      ),
    [listings, city, minStarRating, requiredFacility]
  );

  return (
    <div className="mx-auto max-w-7xl px-3.5 py-6 pb-20 sm:px-6 sm:py-8 md:pb-8">
      <div className="flex flex-col justify-between gap-4 border-b border-slate-200 pb-6 sm:flex-row sm:items-end dark:border-slate-800">
        <div>
          <p className="text-xs font-bold tracking-wider text-violet-700 dark:text-violet-400">
            PORTAL 05 · HOTELS & RESERVATIONS
          </p>
          <h1 className="mt-1 font-display text-2xl sm:text-3xl font-extrabold text-slate-900 dark:text-white">
            Verified Hotels & Multi-Room Bookings
          </h1>
          <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">
            Select Standard, Deluxe, or Executive Suites with live room counts and unified checkout.
          </p>
        </div>
        <button
          type="button"
          onClick={() => navigate('/search?view=map&type=hotels')}
          className="inline-flex w-fit items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-xs font-semibold text-slate-800 hover:border-[#5B21B6] hover:text-[#5B21B6] dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200 whitespace-nowrap shrink-0"
        >
          <MapPin className="h-4 w-4 text-[#5B21B6] dark:text-violet-400" />
          Track on Live Map
        </button>
      </div>

      <div className="mt-6 grid gap-3 rounded-2xl border border-slate-200 bg-white p-4 sm:grid-cols-3 dark:border-slate-800 dark:bg-slate-900">
        <div>
          <label htmlFor="ht-city" className="block text-[11px] font-semibold text-slate-500 mb-1">
            City
          </label>
          <select
            id="ht-city"
            value={city}
            onChange={(e) => setCity(e.target.value as CityName | 'All')}
            className="h-10 w-full rounded-xl border border-slate-200 bg-white px-3 text-sm text-slate-900 dark:border-slate-700 dark:bg-slate-950 dark:text-white"
          >
            <option value="All">All Cities</option>
            <option value="Abuja">Abuja</option>
            <option value="Lagos">Lagos</option>
            <option value="Ilorin">Ilorin</option>
            <option value="Ibadan">Ibadan</option>
            <option value="Osogbo">Osogbo</option>
          </select>
        </div>

        <div>
          <label htmlFor="ht-star" className="block text-[11px] font-semibold text-slate-500 mb-1">
            Minimum Star Rating
          </label>
          <select
            id="ht-star"
            value={minStarRating}
            onChange={(e) => setMinStarRating(Number(e.target.value))}
            className="h-10 w-full rounded-xl border border-slate-200 bg-white px-3 text-sm text-slate-900 dark:border-slate-700 dark:bg-slate-950 dark:text-white"
          >
            <option value={0}>Any Rating</option>
            <option value={4}>4-Star & Above</option>
            <option value={5}>5-Star Luxury</option>
          </select>
        </div>

        <div>
          <label htmlFor="ht-fac" className="block text-[11px] font-semibold text-slate-500 mb-1">
            Required Facility
          </label>
          <select
            id="ht-fac"
            value={requiredFacility}
            onChange={(e) => setRequiredFacility(e.target.value)}
            className="h-10 w-full rounded-xl border border-slate-200 bg-white px-3 text-sm text-slate-900 dark:border-slate-700 dark:bg-slate-950 dark:text-white"
          >
            <option value="All">Any Facility</option>
            <option value="Pool">Pool</option>
            <option value="Gym">Gym</option>
            <option value="Restaurant">Restaurant</option>
            <option value="Conference Hall">Conference Hall</option>
          </select>
        </div>
      </div>

      <div className="mt-6 grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
        {filtered.map((item) => (
          <ListingCard
            key={item.id}
            listing={item}
            onBookInspection={(target) => setInspectionListing(target)}
          />
        ))}
      </div>

      <InspectionBookingModal
        listing={inspectionListing}
        isOpen={Boolean(inspectionListing)}
        onClose={() => setInspectionListing(null)}
      />
    </div>
  );
};
