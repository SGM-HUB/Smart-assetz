import React, { useState } from 'react';
import {
  Building2,
  Calendar,
  Compass,
  Heart,
  MapPin,
  Scale,
  ShieldAlert,
  ShieldCheck,
  Star,
} from 'lucide-react';
import { Listing } from '../types/marketplace';
import { isListingApprovedPublic, useMarketplace } from '../context/MarketplaceContext';
import { isVerifiedPropertyOrHotelListing, supportsVirtualTour360 } from '../utils/marketplace';
import { VirtualTour360Modal } from './VirtualTour360Modal';

interface ListingCardProps {
  listing: Listing;
  showCompareToggle?: boolean;
  onBookInspection?: (listing: Listing) => void;
}

export const ListingCard: React.FC<ListingCardProps> = ({
  listing,
  showCompareToggle = false,
  onBookInspection,
}) => {
  const { navigate, savedIds, toggleSave, compareIds, toggleCompare, formatPrice, openChatForListing } =
    useMarketplace();
  const [imgFailed, setImgFailed] = useState(false);
  const [tourOpen, setTourOpen] = useState(false);

  const isSaved = savedIds.includes(listing.id);
  const isCompared = compareIds.includes(listing.id);
  const has360Tour = supportsVirtualTour360(listing);

  const sectorLabelMap: Record<Listing['sector'], string> = {
    land: listing.landDetails?.category || 'Land Parcel',
    properties: listing.propertyDetails?.propertyType || 'Property',
    hostels: listing.hostelDetails?.institution || 'Student Hostel',
    shortlets: listing.shortletDetails?.apartmentType || 'Shortlet',
    hotels: `${listing.hotelDetails?.starRating || 4}-Star Hotel`,
  };

  const specSummary = (() => {
    if (listing.landDetails) {
      return `${listing.landDetails.sizeSqm.toLocaleString()} SQM · ${listing.landDetails.titleDocuments[0] || 'Survey'}`;
    }
    if (listing.propertyDetails) {
      return `${listing.propertyDetails.bedrooms} Bed · ${listing.propertyDetails.bathrooms} Bath · ${listing.propertyDetails.sizeSqm} SQM`;
    }
    if (listing.hostelDetails) {
      return `${listing.hostelDetails.distanceKm} km from gate · ${listing.hostelDetails.availableRooms} Rooms Left`;
    }
    if (listing.shortletDetails) {
      return `${listing.shortletDetails.bedrooms} Bed · Max ${listing.shortletDetails.maxGuests} Guests`;
    }
    if (listing.hotelDetails) {
      return `${listing.hotelDetails.roomCategories.length} Room Tiers · Breakfast Included`;
    }
    return '';
  })();

  return (
    <article className="sa-glass-panel group flex flex-col overflow-hidden rounded-2xl transition-all duration-200 hover:-translate-y-1 hover:shadow-xl">
      <div className="relative aspect-[4/3] w-full overflow-hidden bg-slate-100 dark:bg-slate-800">
        {!imgFailed && listing.images[0] ? (
          <img
            src={listing.images[0]}
            alt={listing.title}
            referrerPolicy="no-referrer"
            onError={() => setImgFailed(true)}
            className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-[1.03]"
          />
        ) : (
          <div className="flex h-full w-full flex-col items-center justify-center gap-2 bg-gradient-to-br from-slate-100 to-violet-50 p-4 text-center dark:from-slate-800 dark:to-slate-900">
            <Building2 className="h-8 w-8 text-violet-700 dark:text-violet-400" />
            <span className="text-xs font-medium text-slate-600 dark:text-slate-300">
              {listing.title}
            </span>
          </div>
        )}

        <div className="pointer-events-none absolute inset-x-0 bottom-0 h-20 bg-gradient-to-t from-black/75 via-black/30 to-transparent" />

        <div className="absolute top-2.5 left-2.5 flex items-center gap-1.5">
          {isListingApprovedPublic(listing) ? (
            <span className="inline-flex items-center gap-1 rounded-lg bg-[#059669] px-2 py-0.5 text-[11px] font-semibold text-white shadow-sm">
              <ShieldCheck className="h-3 w-3" />
              Verified by SMART ASSETZ
            </span>
          ) : (
            <span className="inline-flex items-center gap-1 rounded-lg bg-slate-900/85 px-2 py-0.5 text-[11px] font-semibold text-slate-100 backdrop-blur-xs">
              <ShieldAlert className="h-3 w-3 text-amber-400" />
              {listing.verificationStatus === 'pending' ? 'Audit Pending' : 'Unverified'}
            </span>
          )}
        </div>

        <div className="absolute top-2.5 right-2.5 flex items-center gap-1.5">
          {has360Tour && (
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                setTourOpen(true);
              }}
              aria-label={`Launch 360-degree virtual tour for ${listing.title}`}
              title="Explore interactive 360° virtual tour"
              className="inline-flex h-8 items-center gap-1 rounded-lg border border-[#F5A800]/65 bg-[#3E0A6E]/90 px-2 text-[11px] font-extrabold text-white shadow-sm backdrop-blur-xs transition hover:bg-[#4A0D7A]"
            >
              <Compass className="h-3.5 w-3.5 text-[#F5A800]" />
              <span>360°</span>
            </button>
          )}
          <button
            type="button"
            onClick={() => toggleSave(listing.id)}
            aria-label={isSaved ? `Remove ${listing.title} from saved` : `Save ${listing.title}`}
            className={`flex h-8 w-8 items-center justify-center rounded-lg transition-colors ${
              isSaved
                ? 'bg-violet-700 text-white'
                : 'bg-white/90 text-slate-800 hover:bg-white dark:bg-slate-900/85 dark:text-slate-100'
            }`}
          >
            <Heart className={`h-3.5 w-3.5 ${isSaved ? 'fill-current' : ''}`} />
          </button>
        </div>

        <div className="absolute bottom-2.5 left-3 right-3 flex items-end justify-between text-white">
          <div className="tabular-nums">
            <span className="font-display text-sm sm:text-base font-bold tracking-tight">
              {formatPrice(listing.price)}
            </span>
            <span className="ml-1 text-[11px] text-slate-200">{listing.priceUnit}</span>
          </div>
          {listing.hotelDetails && (
            <div className="flex items-center gap-1 text-[11px] font-semibold text-amber-300">
              <Star className="h-3 w-3 fill-current" />
              <span className="tabular-nums">{listing.hotelDetails.starRating}.0</span>
            </div>
          )}
        </div>
      </div>

      <div className="flex flex-1 flex-col p-3.5">
        <div className="flex items-center gap-1.5 text-[11px] font-medium text-slate-500 dark:text-slate-400">
          <span className="truncate">{sectorLabelMap[listing.sector]}</span>
          <span aria-hidden="true">·</span>
          <span className="truncate">
            {listing.location.neighbourhood}, {listing.location.city}
          </span>
        </div>

        <h3 className="mt-1 line-clamp-2 font-display text-sm font-semibold leading-snug text-slate-900 dark:text-white">
          <button
            type="button"
            onClick={() => navigate(`/listing/${listing.id}`)}
            className="text-left transition-colors hover:text-violet-700 dark:hover:text-violet-400 focus-visible:outline-none focus-visible:underline"
          >
            {listing.title}
          </button>
        </h3>

        <button
          type="button"
          onClick={() =>
            navigate(
              `/search?view=map&focus=${encodeURIComponent(listing.id)}&lat=${listing.location.coordinates.lat}&lng=${listing.location.coordinates.lng}`
            )
          }
          title="Locate and verify exact address on Google Maps"
          className="mt-1 flex w-full items-center gap-1 text-left text-[11px] font-medium text-slate-600 transition-colors hover:text-[#5B21B6] dark:text-slate-400 dark:hover:text-violet-400"
        >
          <MapPin className="h-3.5 w-3.5 shrink-0 text-[#5B21B6] dark:text-violet-400" />
          <span className="truncate underline decoration-slate-300 underline-offset-2 hover:decoration-[#5B21B6]">
            {listing.location.address}
          </span>
        </button>

        {specSummary && (
          <p className="mt-2 text-[11px] font-medium text-slate-700 tabular-nums dark:text-slate-300">
            {specSummary}
          </p>
        )}

        <div className="mt-auto flex flex-wrap items-center justify-between gap-2 border-t border-slate-100 pt-3 dark:border-slate-800">
          <button
            type="button"
            onClick={() => navigate(`/listing/${listing.id}`)}
            className="inline-flex h-8 items-center rounded-lg bg-slate-900 px-3 text-[11px] font-semibold text-white transition-colors hover:bg-violet-700 dark:bg-white dark:text-slate-900 dark:hover:bg-violet-600 dark:hover:text-white whitespace-nowrap shrink-0"
          >
            View Details
          </button>

          <div className="flex items-center gap-1.5 min-w-0">
            {onBookInspection && isVerifiedPropertyOrHotelListing(listing) && (
              <button
                type="button"
                onClick={() => onBookInspection(listing)}
                title="Book physical or virtual inspection"
                className="inline-flex h-8 items-center gap-1 rounded-lg border border-violet-200 bg-violet-50 px-2.5 text-[11px] font-semibold text-[#5B21B6] transition-colors hover:border-[#5B21B6] hover:bg-violet-100 dark:border-violet-800/70 dark:bg-violet-950/40 dark:text-violet-300 dark:hover:bg-violet-950 whitespace-nowrap shrink-0"
              >
                <Calendar className="h-3 w-3" />
                Inspect
              </button>
            )}

            {showCompareToggle && listing.sector === 'properties' ? (
              <button
                type="button"
                onClick={() => toggleCompare(listing.id)}
                className={`inline-flex h-8 items-center gap-1 rounded-lg border px-2.5 text-[11px] font-semibold transition-colors whitespace-nowrap shrink-0 ${
                  isCompared
                    ? 'border-violet-700 bg-violet-50 text-violet-800 dark:border-violet-500 dark:bg-violet-950/40 dark:text-violet-300'
                    : 'border-slate-200 text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-300 dark:hover:bg-slate-800'
                }`}
              >
                <Scale className="h-3 w-3" />
                {isCompared ? 'Compared' : 'Compare'}
              </button>
            ) : !onBookInspection ? (
              <span className="truncate text-[11px] text-slate-500 dark:text-slate-400">
                {listing.partner.company}
              </span>
            ) : null}
          </div>
        </div>
      </div>
      {has360Tour && tourOpen && (
        <VirtualTour360Modal
          listing={listing}
          isOpen={tourOpen}
          onClose={() => setTourOpen(false)}
          onBookInspection={
            onBookInspection && isVerifiedPropertyOrHotelListing(listing)
              ? () => {
                  setTourOpen(false);
                  onBookInspection(listing);
                }
              : () => {
                  setTourOpen(false);
                  navigate(`/listing/${listing.id}`);
                }
          }
          onChatPartner={() => {
            setTourOpen(false);
            void openChatForListing(listing);
          }}
        />
      )}
    </article>
  );
};
