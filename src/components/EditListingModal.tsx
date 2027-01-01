import React, { useEffect, useState } from 'react';
import { ImagePlus, Loader2, Save, Trash2, X } from 'lucide-react';
import { CityName, Listing, PropertyAvailabilityStatus } from '../types/marketplace';
import { useMarketplace } from '../context/MarketplaceContext';
import { PlaceAutocompleteInput, SelectedPlaceResult } from './PlaceAutocompleteInput';
import { LocationMapPreview } from './LocationMapPreview';
import { latLngToApproximatePercent } from '../utils/mapsQuota';

interface EditListingModalProps {
  listing: Listing | null;
  onClose: () => void;
}

const CITY_STATES: Record<CityName, string> = {
  Ilorin: 'Kwara',
  Ibadan: 'Oyo',
  Lagos: 'Lagos',
  Abuja: 'FCT',
  Osogbo: 'Osun',
};

async function compressFileToDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      const img = new Image();
      img.onload = () => {
        const maxW = 1080;
        const scale = img.width > maxW ? maxW / img.width : 1;
        const canvas = document.createElement('canvas');
        canvas.width = Math.round(img.width * scale);
        canvas.height = Math.round(img.height * scale);
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          resolve(String(reader.result || ''));
          return;
        }
        ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
        resolve(canvas.toDataURL('image/jpeg', 0.78));
      };
      img.onerror = () => reject(new Error('Invalid image file.'));
      img.src = String(reader.result || '');
    };
    reader.onerror = () => reject(new Error('Could not read selected file.'));
    reader.readAsDataURL(file);
  });
}

export const EditListingModal: React.FC<EditListingModalProps> = ({ listing, onClose }) => {
  const { updateListing, deleteListing, user, showToast } = useMarketplace();
  const isAdmin = user.role === 'ADMIN';

  const [title, setTitle] = useState('');
  const [city, setCity] = useState<CityName>('Lagos');
  const [neighbourhood, setNeighbourhood] = useState('');
  const [address, setAddress] = useState('');
  const [formattedAddress, setFormattedAddress] = useState('');
  const [placeId, setPlaceId] = useState('');
  const [coords, setCoords] = useState<{ lat: number; lng: number }>({ lat: 6.4541, lng: 3.3947 });
  const [landmark, setLandmark] = useState('');
  const [price, setPrice] = useState('');
  const [priceUnit, setPriceUnit] = useState('');
  const [description, setDescription] = useState('');
  const [videoTourTitle, setVideoTourTitle] = useState('');
  const [images, setImages] = useState<string[]>([]);
  const [featured, setFeatured] = useState(false);

  // Sector quick fields
  const [landSizeSqm, setLandSizeSqm] = useState('');
  const [landPlots, setLandPlots] = useState('');
  const [propStatus, setPropStatus] = useState<PropertyAvailabilityStatus>('Available');
  const [hostelTotalRooms, setHostelTotalRooms] = useState('');
  const [hostelAvailRooms, setHostelAvailRooms] = useState('');
  const [shortletWeekendRate, setShortletWeekendRate] = useState('');
  const [shortletCaution, setShortletCaution] = useState('');
  const [shortletMaxGuests, setShortletMaxGuests] = useState('');

  const [saving, setSaving] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);

  useEffect(() => {
    if (!listing) return;
    setTitle(listing.title);
    setCity(listing.location.city);
    setNeighbourhood(listing.location.neighbourhood);
    setAddress(listing.location.address);
    setFormattedAddress(listing.location.formattedAddress || listing.location.address);
    setPlaceId(listing.location.placeId || '');
    setCoords({
      lat: listing.location.coordinates.lat,
      lng: listing.location.coordinates.lng,
    });
    setLandmark(listing.location.landmark || '');
    setPrice(String(listing.price));
    setPriceUnit(listing.priceUnit);
    setDescription(listing.description);
    setVideoTourTitle(listing.videoTourTitle || '');
    setImages(listing.images || []);
    setFeatured(Boolean(listing.featured));

    setLandSizeSqm(String(listing.landDetails?.sizeSqm || 600));
    setLandPlots(String(listing.landDetails?.plotsCount || 1));
    setPropStatus(listing.propertyDetails?.availabilityStatus || 'Available');
    setHostelTotalRooms(String(listing.hostelDetails?.totalRooms || 10));
    setHostelAvailRooms(String(listing.hostelDetails?.availableRooms || 5));
    setShortletWeekendRate(String(listing.shortletDetails?.weekendRate || listing.price));
    setShortletCaution(String(listing.shortletDetails?.cautionDeposit ?? listing.cautionDeposit ?? 0));
    setShortletMaxGuests(String(listing.shortletDetails?.maxGuests || listing.maxGuests || 4));
    setConfirmDelete(false);
  }, [listing]);

  if (!listing) return null;

  const handleAddPhotos = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(e.target.files || []);
    if (files.length === 0) return;
    try {
      const encoded = await Promise.all(files.slice(0, 6).map(compressFileToDataUrl));
      setImages((prev) => Array.from(new Set([...prev, ...encoded])).slice(0, 12));
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Unable to attach photos.', 'error');
    } finally {
      e.target.value = '';
    }
  };

  const handleRemovePhoto = (index: number) => {
    if (images.length <= 1) {
      showToast('Keep at least 1 property image.', 'error');
      return;
    }
    setImages((prev) => prev.filter((_, i) => i !== index));
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim() || !neighbourhood.trim()) {
      showToast('Listing title and neighbourhood are required.', 'error');
      return;
    }
    const parsedPrice = Math.max(0, Number(price) || 0);
    if (listing.sector === 'shortlets' && images.length < 5) {
      showToast('Shortlets must keep at least 5 photos.', 'error');
      return;
    }

    setSaving(true);
    try {
      const patch: Partial<Listing> = {
        title: title.trim(),
        price: parsedPrice,
        priceUnit: priceUnit.trim() || listing.priceUnit,
        description: description.trim() || listing.description,
        videoTourTitle: videoTourTitle.trim() || undefined,
        images,
        location: {
          ...listing.location,
          state: CITY_STATES[city] || listing.location.state,
          city,
          neighbourhood: neighbourhood.trim(),
          address: address.trim() || listing.location.address,
          formattedAddress: (formattedAddress || address).trim() || undefined,
          placeId: placeId || listing.location.placeId,
          landmark: landmark.trim() || undefined,
          coordinates: {
            lat: coords.lat,
            lng: coords.lng,
            ...latLngToApproximatePercent(coords.lat, coords.lng),
          },
        },
      };

      if (isAdmin) {
        patch.featured = featured;
      }

      if (listing.sector === 'land' && listing.landDetails) {
        patch.landDetails = {
          ...listing.landDetails,
          pricePerPlot: parsedPrice,
          sizeSqm: Math.max(100, Number(landSizeSqm) || listing.landDetails.sizeSqm),
          plotsCount: Math.max(1, Number(landPlots) || listing.landDetails.plotsCount),
        };
      } else if (listing.sector === 'properties' && listing.propertyDetails) {
        patch.propertyDetails = {
          ...listing.propertyDetails,
          availabilityStatus: propStatus,
        };
      } else if (listing.sector === 'hostels' && listing.hostelDetails) {
        const total = Math.max(1, Number(hostelTotalRooms) || listing.hostelDetails.totalRooms);
        const avail = Math.max(0, Math.min(total, Number(hostelAvailRooms) || 0));
        patch.hostelDetails = {
          ...listing.hostelDetails,
          totalRooms: total,
          availableRooms: avail,
        };
      } else if (listing.sector === 'shortlets' && listing.shortletDetails) {
        const caution = Math.max(0, Number(shortletCaution) || 0);
        const maxG = Math.max(1, Number(shortletMaxGuests) || 4);
        patch.nightlyRate = parsedPrice;
        patch.cautionDeposit = caution;
        patch.maxGuests = maxG;
        patch.shortletDetails = {
          ...listing.shortletDetails,
          dailyRate: parsedPrice,
          weekendRate: Math.max(parsedPrice, Number(shortletWeekendRate) || parsedPrice),
          cautionDeposit: caution,
          maxGuests: maxG,
        };
      }

      const ok = await updateListing(listing.id, patch);
      if (ok) onClose();
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async () => {
    setDeleting(true);
    try {
      const ok = await deleteListing(listing.id);
      if (ok) onClose();
    } finally {
      setDeleting(false);
    }
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={`Edit ${listing.title}`}
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/70 p-3 sm:p-5 backdrop-blur-xs"
    >
      <div className="max-h-[92vh] w-full max-w-2xl overflow-y-auto rounded-2xl border border-slate-200 bg-white p-5 sm:p-6 shadow-2xl dark:border-slate-800 dark:bg-slate-900">
        <div className="flex items-start justify-between gap-3 border-b border-slate-100 pb-4 dark:border-slate-800">
          <div>
            <span className="text-[11px] font-bold uppercase tracking-wider text-[#5B21B6] dark:text-violet-400">
              Edit {listing.category || listing.sector} Property
            </span>
            <h2 className="mt-0.5 font-display text-lg font-extrabold text-slate-900 dark:text-white">
              {listing.title}
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close editor"
            className="rounded-xl p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700 dark:hover:bg-slate-800"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <form onSubmit={handleSave} className="mt-4 space-y-4 text-xs">
          <div>
            <label htmlFor="edit-lst-title" className="mb-1 block font-semibold text-slate-700 dark:text-slate-300">
              Listing Title
            </label>
            <input
              id="edit-lst-title"
              type="text"
              required
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              className="h-10 w-full rounded-xl border border-slate-200 px-3 text-sm dark:border-slate-700 dark:bg-slate-950 dark:text-white"
            />
          </div>

          <div className="grid gap-3 sm:grid-cols-3">
            <div>
              <label htmlFor="edit-lst-city" className="mb-1 block font-semibold text-slate-700 dark:text-slate-300">
                City Hub
              </label>
              <select
                id="edit-lst-city"
                value={city}
                onChange={(e) => setCity(e.target.value as CityName)}
                className="h-10 w-full rounded-xl border border-slate-200 bg-white px-3 text-xs font-semibold dark:border-slate-700 dark:bg-slate-950 dark:text-white"
              >
                {Object.keys(CITY_STATES).map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label htmlFor="edit-lst-area" className="mb-1 block font-semibold text-slate-700 dark:text-slate-300">
                Neighbourhood
              </label>
              <input
                id="edit-lst-area"
                type="text"
                required
                value={neighbourhood}
                onChange={(e) => setNeighbourhood(e.target.value)}
                className="h-10 w-full rounded-xl border border-slate-200 px-3 text-xs dark:border-slate-700 dark:bg-slate-950 dark:text-white"
              />
            </div>
            <div>
              <label htmlFor="edit-lst-landmark" className="mb-1 block font-semibold text-slate-700 dark:text-slate-300">
                Landmark
              </label>
              <input
                id="edit-lst-landmark"
                type="text"
                value={landmark}
                onChange={(e) => setLandmark(e.target.value)}
                className="h-10 w-full rounded-xl border border-slate-200 px-3 text-xs dark:border-slate-700 dark:bg-slate-950 dark:text-white"
              />
            </div>
          </div>

          <div className="space-y-2.5">
            <label htmlFor="edit-lst-address" className="block font-semibold text-slate-700 dark:text-slate-300">
              Street Address (Google Maps Autocomplete)
            </label>
            <PlaceAutocompleteInput
              id="edit-lst-address"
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
              placeholder="Search Nigerian street address..."
              ariaLabel="Edit listing street address"
            />
            <LocationMapPreview
              lat={coords.lat}
              lng={coords.lng}
              label={title || listing.title}
              sublabel={address || neighbourhood}
              heightClassName="h-40"
              interactivePin
              onPinMove={(lat, lng) => setCoords({ lat, lng })}
            />
          </div>

          <div className="grid gap-3 sm:grid-cols-2">
            <div>
              <label htmlFor="edit-lst-price" className="mb-1 block font-semibold text-slate-700 dark:text-slate-300">
                Price (₦)
              </label>
              <input
                id="edit-lst-price"
                type="number"
                min={0}
                required
                value={price}
                onChange={(e) => setPrice(e.target.value)}
                className="h-10 w-full rounded-xl border border-slate-200 px-3 font-mono text-sm tabular-nums dark:border-slate-700 dark:bg-slate-950 dark:text-white"
              />
            </div>
            <div>
              <label htmlFor="edit-lst-unit" className="mb-1 block font-semibold text-slate-700 dark:text-slate-300">
                Pricing Unit
              </label>
              <input
                id="edit-lst-unit"
                type="text"
                value={priceUnit}
                onChange={(e) => setPriceUnit(e.target.value)}
                placeholder="per night / per plot / per annum"
                className="h-10 w-full rounded-xl border border-slate-200 px-3 text-xs dark:border-slate-700 dark:bg-slate-950 dark:text-white"
              />
            </div>
          </div>

          {/* Sector-Specific Quick Fields */}
          {listing.sector === 'land' && (
            <div className="grid gap-3 sm:grid-cols-2">
              <div>
                <label className="mb-1 block font-semibold text-slate-700 dark:text-slate-300">
                  Plot Size (SQM)
                </label>
                <input
                  type="number"
                  min={100}
                  value={landSizeSqm}
                  onChange={(e) => setLandSizeSqm(e.target.value)}
                  className="h-10 w-full rounded-xl border border-slate-200 px-3 font-mono text-xs dark:border-slate-700 dark:bg-slate-950 dark:text-white"
                />
              </div>
              <div>
                <label className="mb-1 block font-semibold text-slate-700 dark:text-slate-300">
                  Available Plots
                </label>
                <input
                  type="number"
                  min={1}
                  value={landPlots}
                  onChange={(e) => setLandPlots(e.target.value)}
                  className="h-10 w-full rounded-xl border border-slate-200 px-3 font-mono text-xs dark:border-slate-700 dark:bg-slate-950 dark:text-white"
                />
              </div>
            </div>
          )}

          {listing.sector === 'properties' && (
            <div>
              <label className="mb-1 block font-semibold text-slate-700 dark:text-slate-300">
                Availability Status
              </label>
              <select
                value={propStatus}
                onChange={(e) => setPropStatus(e.target.value as PropertyAvailabilityStatus)}
                className="h-10 w-full rounded-xl border border-slate-200 bg-white px-3 text-xs font-semibold dark:border-slate-700 dark:bg-slate-950 dark:text-white"
              >
                <option value="Available">Available</option>
                <option value="Under Offer">Under Offer</option>
                <option value="Rented">Rented</option>
                <option value="Sold">Sold</option>
              </select>
            </div>
          )}

          {listing.sector === 'hostels' && (
            <div className="grid gap-3 sm:grid-cols-2">
              <div>
                <label className="mb-1 block font-semibold text-slate-700 dark:text-slate-300">
                  Total Rooms
                </label>
                <input
                  type="number"
                  min={1}
                  value={hostelTotalRooms}
                  onChange={(e) => setHostelTotalRooms(e.target.value)}
                  className="h-10 w-full rounded-xl border border-slate-200 px-3 font-mono text-xs dark:border-slate-700 dark:bg-slate-950 dark:text-white"
                />
              </div>
              <div>
                <label className="mb-1 block font-semibold text-slate-700 dark:text-slate-300">
                  Vacant Rooms
                </label>
                <input
                  type="number"
                  min={0}
                  value={hostelAvailRooms}
                  onChange={(e) => setHostelAvailRooms(e.target.value)}
                  className="h-10 w-full rounded-xl border border-slate-200 px-3 font-mono text-xs dark:border-slate-700 dark:bg-slate-950 dark:text-white"
                />
              </div>
            </div>
          )}

          {listing.sector === 'shortlets' && (
            <div className="grid gap-3 sm:grid-cols-3">
              <div>
                <label className="mb-1 block font-semibold text-slate-700 dark:text-slate-300">
                  Weekend Rate (₦)
                </label>
                <input
                  type="number"
                  min={0}
                  value={shortletWeekendRate}
                  onChange={(e) => setShortletWeekendRate(e.target.value)}
                  className="h-10 w-full rounded-xl border border-slate-200 px-3 font-mono text-xs dark:border-slate-700 dark:bg-slate-950 dark:text-white"
                />
              </div>
              <div>
                <label className="mb-1 block font-semibold text-slate-700 dark:text-slate-300">
                  Caution Deposit (₦)
                </label>
                <input
                  type="number"
                  min={0}
                  value={shortletCaution}
                  onChange={(e) => setShortletCaution(e.target.value)}
                  className="h-10 w-full rounded-xl border border-slate-200 px-3 font-mono text-xs dark:border-slate-700 dark:bg-slate-950 dark:text-white"
                />
              </div>
              <div>
                <label className="mb-1 block font-semibold text-slate-700 dark:text-slate-300">
                  Max Guests
                </label>
                <input
                  type="number"
                  min={1}
                  max={20}
                  value={shortletMaxGuests}
                  onChange={(e) => setShortletMaxGuests(e.target.value)}
                  className="h-10 w-full rounded-xl border border-slate-200 px-3 font-mono text-xs dark:border-slate-700 dark:bg-slate-950 dark:text-white"
                />
              </div>
            </div>
          )}

          <div>
            <label htmlFor="edit-lst-desc" className="mb-1 block font-semibold text-slate-700 dark:text-slate-300">
              Description
            </label>
            <textarea
              id="edit-lst-desc"
              rows={3}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              className="w-full rounded-xl border border-slate-200 p-3 text-xs leading-relaxed dark:border-slate-700 dark:bg-slate-950 dark:text-white"
            />
          </div>

          {/* Photo Gallery Manager */}
          <div className="space-y-2 rounded-xl border border-slate-200 bg-slate-50 p-3.5 dark:border-slate-800 dark:bg-slate-950">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="font-semibold text-slate-800 dark:text-slate-200">
                Property Photos ({images.length}
                {listing.sector === 'shortlets' ? ' — min 5 required' : ''})
              </span>
              <label className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg bg-[#5B21B6] px-2.5 py-1.5 text-[11px] font-semibold text-white hover:bg-[#7C3AED]">
                <ImagePlus className="h-3.5 w-3.5" />
                <span>Add from Device</span>
                <input
                  type="file"
                  accept="image/*"
                  multiple
                  onChange={handleAddPhotos}
                  className="sr-only"
                />
              </label>
            </div>
            <div className="grid grid-cols-4 gap-2 sm:grid-cols-6">
              {images.map((src, idx) => (
                <div key={`${idx}-${src.slice(0, 24)}`} className="group relative aspect-square overflow-hidden rounded-lg border border-slate-200 dark:border-slate-700">
                  <img src={src} alt={`Photo ${idx + 1}`} className="h-full w-full object-cover" />
                  <button
                    type="button"
                    onClick={() => handleRemovePhoto(idx)}
                    aria-label={`Remove photo ${idx + 1}`}
                    className="absolute top-1 right-1 rounded-md bg-slate-950/75 p-1 text-white opacity-90 hover:bg-red-600"
                  >
                    <X className="h-3 w-3" />
                  </button>
                </div>
              ))}
            </div>
          </div>

          {isAdmin && (
            <label className="flex items-center gap-2 font-semibold text-slate-700 dark:text-slate-300">
              <input
                type="checkbox"
                checked={featured}
                onChange={(e) => setFeatured(e.target.checked)}
                className="h-4 w-4 rounded border-slate-300 text-[#5B21B6]"
              />
              <span>Feature this listing on the SMART ASSETZ Home Showcase</span>
            </label>
          )}

          {/* Footer Save & Delete Bar */}
          <div className="flex flex-col-reverse justify-between gap-3 border-t border-slate-100 pt-4 sm:flex-row sm:items-center dark:border-slate-800">
            <div>
              {!confirmDelete ? (
                <button
                  type="button"
                  onClick={() => setConfirmDelete(true)}
                  className="inline-flex items-center gap-1.5 rounded-xl border border-red-200 px-3 py-2 text-xs font-semibold text-red-600 hover:bg-red-50 dark:border-red-900/50 dark:hover:bg-red-950/30"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                  <span>Delete Listing</span>
                </button>
              ) : (
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    disabled={deleting}
                    onClick={() => void handleDelete()}
                    className="inline-flex items-center gap-1.5 rounded-xl bg-red-600 px-3 py-2 text-xs font-semibold text-white hover:bg-red-700 disabled:opacity-60"
                  >
                    {deleting ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Trash2 className="h-3.5 w-3.5" />}
                    <span>Confirm Permanent Delete</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setConfirmDelete(false)}
                    className="rounded-xl border border-slate-200 px-2.5 py-2 text-xs font-semibold text-slate-600 dark:border-slate-700 dark:text-slate-300"
                  >
                    Cancel
                  </button>
                </div>
              )}
            </div>

            <div className="flex items-center justify-end gap-2">
              <button
                type="button"
                onClick={onClose}
                className="rounded-xl border border-slate-200 px-4 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-200"
              >
                Close
              </button>
              <button
                type="submit"
                disabled={saving}
                className="inline-flex items-center gap-1.5 rounded-xl bg-[#5B21B6] px-4 py-2 text-xs font-semibold text-white hover:bg-[#7C3AED] disabled:opacity-60"
              >
                {saving ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Save className="h-3.5 w-3.5" />}
                <span>Save Updates</span>
              </button>
            </div>
          </div>
        </form>
      </div>
    </div>
  );
};
