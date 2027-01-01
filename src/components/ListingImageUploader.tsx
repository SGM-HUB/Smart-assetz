import React, { useEffect, useMemo, useState } from 'react';
import {
  Camera,
  CheckCircle2,
  Clock,
  CreditCard,
  ImagePlus,
  Lock,
  ShieldCheck,
  Trash2,
  UploadCloud,
  XCircle,
} from 'lucide-react';
import { useMarketplace } from '../context/MarketplaceContext';
import { uploadListingImageToStorage } from '../services/storageService';
import { compressImageToSafeDataUrl } from '../utils/imageUploadFallback';
import { isListingOwnedByUser } from '../utils/marketplace';
import { ImageCategoryTag, SectorType } from '../types/marketplace';
import { VerificationBadge } from './VerificationBadge';

interface ListingImageUploaderProps {
  sector?: SectorType;
  sectors?: SectorType[];
  title?: string;
  description?: string;
}

interface StagedImage {
  id: string;
  imageUrl: string;
  fileName: string;
  categoryTag: ImageCategoryTag;
  caption: string;
}

const PHOTO_TAGS: ImageCategoryTag[] = [
  'Exterior / Facade',
  'Interior / Room',
  'Land Boundary & Survey',
  'Amenities & Utilities',
  'Document Snapshot',
];

const DEFAULT_TAG_BY_SECTOR: Record<SectorType, ImageCategoryTag> = {
  land: 'Land Boundary & Survey',
  properties: 'Exterior / Facade',
  hostels: 'Exterior / Facade',
  shortlets: 'Interior / Room',
  hotels: 'Interior / Room',
};

export const ListingImageUploader: React.FC<ListingImageUploaderProps> = ({
  sector,
  sectors,
  title = 'Media Upload & Pre-Live Verification',
  description = 'Upload high-resolution photos for this category. Every newly uploaded photo must be verified by a SMART ASSETZ Admin before going live on the Consumer Marketplace.',
}) => {
  const {
    listings,
    imageSubmissions,
    submitListingImages,
    user,
    activePartner,
    openAuthModal,
    showToast,
    navigate,
  } = useMarketplace();

  const isAdmin = user.role === 'ADMIN';

  const eligibleListings = useMemo(() => {
    const owned = listings.filter((l) =>
      isListingOwnedByUser(l, user.id, activePartner.id, isAdmin)
    );
    if (sector) {
      return owned.filter((l) => l.sector === sector);
    }
    if (sectors && sectors.length > 0) {
      return owned.filter((l) => sectors.includes(l.sector));
    }
    return owned;
  }, [listings, sector, sectors, user.id, activePartner.id, isAdmin]);

  const [selectedListingId, setSelectedListingId] = useState<string>(
    eligibleListings[0]?.id || ''
  );

  useEffect(() => {
    if (!eligibleListings.some((l) => l.id === selectedListingId)) {
      setSelectedListingId(eligibleListings[0]?.id || '');
    }
  }, [eligibleListings, selectedListingId]);

  const selectedListing = eligibleListings.find((l) => l.id === selectedListingId);
  const [defaultTag, setDefaultTag] = useState<ImageCategoryTag>(
    sector ? DEFAULT_TAG_BY_SECTOR[sector] : 'Exterior / Facade'
  );
  const [stagedImages, setStagedImages] = useState<StagedImage[]>([]);
  const [uploadPct, setUploadPct] = useState<number | null>(null);

  const listingQueue = useMemo(
    () => imageSubmissions.filter((s) => s.listingId === selectedListingId),
    [imageSubmissions, selectedListingId]
  );

  const isKycVerified = user.role === 'ADMIN' || user.verificationStatus === 'VERIFIED';
  const isSubscriptionActive = user.role === 'ADMIN' || user.subscriptionStatus === 'ACTIVE';
  const canUploadMedia = user.isAuthenticated && isKycVerified && isSubscriptionActive;

  const handleFilesSelected = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const fileList = e.target.files;
    if (!fileList || fileList.length === 0) return;

    if (!user.isAuthenticated) {
      showToast('Sign in first to upload listing photos.', 'error');
      openAuthModal();
      e.target.value = '';
      return;
    }
    if (!isKycVerified) {
      showToast('Super Admin KYC approval is required before uploading media.', 'error');
      navigate('/onboarding');
      e.target.value = '';
      return;
    }
    if (!isSubscriptionActive) {
      showToast('Activate a monthly Paystack Partner plan before uploading photos.', 'error');
      navigate('/subscriptions');
      e.target.value = '';
      return;
    }

    const files = Array.from(fileList)
      .filter((f) => f.type.startsWith('image/'))
      .slice(0, 10);
    if (files.length === 0) {
      showToast('Select valid image files (JPG, PNG, WebP).', 'error');
      e.target.value = '';
      return;
    }

    const targetSector = selectedListing?.sector || sector || 'shortlets';
    const targetListingId = selectedListing?.id || 'general';
    const results: StagedImage[] = [];

    for (let i = 0; i < files.length; i++) {
      const file = files[i];
      try {
        setUploadPct(Math.round((i / files.length) * 100));
        let finalUrl = '';
        try {
          finalUrl = await uploadListingImageToStorage(
            file,
            targetSector,
            targetListingId,
            (pct) => setUploadPct(Math.round(((i + pct / 100) / files.length) * 100))
          );
        } catch {
          finalUrl = await compressImageToSafeDataUrl(file);
        }
        results.push({
          id: `stg-${Date.now()}-${i}-${Math.random().toString(36).slice(2, 6)}`,
          imageUrl: finalUrl,
          fileName: file.name,
          categoryTag: selectedListing
            ? DEFAULT_TAG_BY_SECTOR[selectedListing.sector]
            : defaultTag,
          caption: '',
        });
      } catch (err) {
        showToast(
          err instanceof Error
            ? err.message
            : 'Photo upload failed. Please retry or choose a smaller JPG/PNG image.',
          'error'
        );
      }
    }

    setUploadPct(null);
    e.target.value = '';

    if (results.length > 0) {
      setStagedImages((prev) => [...prev, ...results]);
      showToast(`Uploaded ${results.length} photo(s) from your device.`);
    }
  };

  const handleSubmitQueue = (e: React.FormEvent) => {
    e.preventDefault();
    if (!canUploadMedia) {
      showToast('Verify KYC and activate your Paystack plan to submit media.', 'error');
      return;
    }
    if (!selectedListingId || stagedImages.length === 0) {
      showToast('Select a listing and attach at least one image first.', 'error');
      return;
    }
    submitListingImages(
      selectedListingId,
      stagedImages.map((img) => ({
        imageUrl: img.imageUrl,
        fileName: img.fileName,
        categoryTag: img.categoryTag,
        caption: img.caption.trim() || `${img.categoryTag} — ${selectedListing?.title || 'Asset'}`,
      }))
    );
    setStagedImages([]);
  };

  if (eligibleListings.length === 0) {
    return null;
  }

  return (
    <section
      aria-label={title}
      className="rounded-2xl border border-slate-200 bg-white p-5 sm:p-6 dark:border-slate-800 dark:bg-slate-900"
    >
      <div className="flex flex-col justify-between gap-3 border-b border-slate-100 pb-4 sm:flex-row sm:items-center dark:border-slate-800">
        <div>
          <div className="flex items-center gap-2">
            <Camera className="h-4 w-4 text-[#5B21B6] dark:text-violet-400" />
            <h2 className="font-display text-lg font-bold text-slate-900 dark:text-white">
              {title}
            </h2>
          </div>
          <p className="mt-1 text-xs text-slate-600 dark:text-slate-400">{description}</p>
        </div>

        {user.role === 'ADMIN' && (
          <button
            type="button"
            onClick={() => navigate('/admin')}
            className="inline-flex min-h-[38px] items-center gap-1.5 rounded-xl border border-slate-200 bg-slate-50 px-3 py-1.5 text-xs font-semibold text-slate-700 hover:border-[#5B21B6] hover:text-[#5B21B6] dark:border-slate-700 dark:bg-slate-950 dark:text-slate-200 whitespace-nowrap shrink-0"
          >
            <ShieldCheck className="h-3.5 w-3.5 text-[#059669]" />
            <span>Inspect in Admin Gate</span>
          </button>
        )}
      </div>

      <div className="mt-5 grid gap-6 lg:grid-cols-12">
        {/* Upload Form */}
        <form onSubmit={handleSubmitQueue} className="space-y-4 lg:col-span-6">
          <div className="grid gap-3 sm:grid-cols-2">
            <div>
              <label
                htmlFor={`img-listing-${sector || 'all'}`}
                className="mb-1 block text-xs font-semibold text-slate-700 dark:text-slate-300"
              >
                Target Listing
              </label>
              <select
                id={`img-listing-${sector || 'all'}`}
                value={selectedListingId}
                onChange={(e) => setSelectedListingId(e.target.value)}
                className="h-10 w-full rounded-xl border border-slate-200 bg-white px-3 text-xs font-medium text-slate-900 focus:border-[#5B21B6] focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-white"
              >
                {eligibleListings.map((l) => (
                  <option key={l.id} value={l.id}>
                    {l.title} ({l.location.city})
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label
                htmlFor={`img-tag-${sector || 'all'}`}
                className="mb-1 block text-xs font-semibold text-slate-700 dark:text-slate-300"
              >
                Default Photo Category
              </label>
              <select
                id={`img-tag-${sector || 'all'}`}
                value={defaultTag}
                onChange={(e) => setDefaultTag(e.target.value as ImageCategoryTag)}
                className="h-10 w-full rounded-xl border border-slate-200 bg-white px-3 text-xs font-medium text-slate-900 focus:border-[#5B21B6] focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-white"
              >
                {PHOTO_TAGS.map((tag) => (
                  <option key={tag} value={tag}>
                    {tag}
                  </option>
                ))}
              </select>
            </div>
          </div>

          {!canUploadMedia && (
            <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-amber-200 bg-amber-50 p-3.5 text-xs text-amber-900 dark:border-amber-900/60 dark:bg-amber-950/30 dark:text-amber-200">
              <div className="flex items-center gap-2">
                {!isKycVerified ? (
                  <Lock className="h-4 w-4 shrink-0 text-amber-600" />
                ) : (
                  <CreditCard className="h-4 w-4 shrink-0 text-amber-600" />
                )}
                <span>
                  {!user.isAuthenticated
                    ? 'Sign in to upload photos.'
                    : !isKycVerified
                    ? 'Media uploads unlock after Super Admin approves your Onboarding KYC profile.'
                    : 'Subscribe to BASIC, STANDARD, or PREMIUM via Paystack to unlock media uploads.'}
                </span>
              </div>
              <button
                type="button"
                onClick={() =>
                  !user.isAuthenticated
                    ? openAuthModal()
                    : navigate(!isKycVerified ? '/onboarding' : '/subscriptions')
                }
                className="rounded-lg bg-[#5B21B6] px-3 py-1.5 font-semibold text-white hover:bg-[#7C3AED] shrink-0"
              >
                {!user.isAuthenticated
                  ? 'Sign In'
                  : !isKycVerified
                  ? 'Onboarding KYC'
                  : 'Pay via Paystack'}
              </button>
            </div>
          )}

          {/* Dropzone / File Picker */}
          <label
            className={`flex flex-col items-center justify-center rounded-2xl border border-dashed px-4 py-6 text-center transition-colors ${
              canUploadMedia
                ? 'cursor-pointer border-slate-300 bg-slate-50/70 hover:border-[#5B21B6] hover:bg-violet-50/40 dark:border-slate-700 dark:bg-slate-950/60 dark:hover:border-violet-500'
                : 'cursor-not-allowed border-slate-200 bg-slate-100/80 opacity-60 dark:border-slate-800 dark:bg-slate-950/30'
            }`}
          >
            <UploadCloud className="h-7 w-7 text-[#5B21B6] dark:text-violet-400" />
            <span className="mt-2 text-xs font-bold text-slate-900 dark:text-white">
              {uploadPct !== null
                ? `Uploading Photos (${uploadPct}%)...`
                : canUploadMedia
                ? 'Select Property / Land / Room Photos'
                : 'Photo Upload Locked Until Paystack Plan Active'}
            </span>
            <span className="mt-1 text-[11px] text-slate-500 dark:text-slate-400">
              JPG, PNG, or WebP · Multi-select supported · Admin approval required before going live
            </span>
            <input
              type="file"
              accept="image/*"
              multiple
              disabled={!canUploadMedia || uploadPct !== null}
              onChange={handleFilesSelected}
              className="sr-only"
            />
          </label>

          {/* Staged Photos Waiting to Submit */}
          {stagedImages.length > 0 && (
            <div className="space-y-3">
              <div className="flex items-center justify-between text-xs font-semibold text-slate-700 dark:text-slate-300">
                <span>Ready to Queue ({stagedImages.length} photo(s))</span>
                <button
                  type="button"
                  onClick={() => setStagedImages([])}
                  className="text-red-600 hover:underline"
                >
                  Clear All
                </button>
              </div>

              <div className="space-y-2.5">
                {stagedImages.map((img) => (
                  <div
                    key={img.id}
                    className="flex flex-col gap-3 rounded-xl border border-slate-200 bg-slate-50 p-3 sm:flex-row sm:items-center dark:border-slate-800 dark:bg-slate-950"
                  >
                    <img
                      src={img.imageUrl}
                      alt={img.fileName}
                      className="h-16 w-24 shrink-0 rounded-lg object-cover border border-slate-200 dark:border-slate-800"
                    />
                    <div className="min-w-0 flex-1 space-y-1.5">
                      <div className="flex items-center justify-between gap-2">
                        <span className="truncate font-mono text-[11px] font-semibold text-slate-800 dark:text-slate-200">
                          {img.fileName}
                        </span>
                        <button
                          type="button"
                          onClick={() =>
                            setStagedImages((prev) => prev.filter((item) => item.id !== img.id))
                          }
                          aria-label={`Remove ${img.fileName}`}
                          className="rounded-lg p-1 text-slate-400 hover:text-red-600"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </div>
                      <div className="grid gap-2 sm:grid-cols-2">
                        <select
                          aria-label={`Category tag for ${img.fileName}`}
                          value={img.categoryTag}
                          onChange={(e) =>
                            setStagedImages((prev) =>
                              prev.map((item) =>
                                item.id === img.id
                                  ? { ...item, categoryTag: e.target.value as ImageCategoryTag }
                                  : item
                              )
                            )
                          }
                          className="h-8 rounded-lg border border-slate-200 bg-white px-2 text-[11px] font-medium dark:border-slate-700 dark:bg-slate-900 dark:text-white"
                        >
                          {PHOTO_TAGS.map((tag) => (
                            <option key={tag} value={tag}>
                              {tag}
                            </option>
                          ))}
                        </select>
                        <input
                          type="text"
                          value={img.caption}
                          onChange={(e) =>
                            setStagedImages((prev) =>
                              prev.map((item) =>
                                item.id === img.id ? { ...item, caption: e.target.value } : item
                              )
                            )
                          }
                          placeholder="Photo caption (e.g., Gate & borehole)..."
                          className="h-8 rounded-lg border border-slate-200 bg-white px-2.5 text-[11px] dark:border-slate-700 dark:bg-slate-900 dark:text-white"
                        />
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          <button
            type="submit"
            disabled={!canUploadMedia || stagedImages.length === 0}
            className="inline-flex min-h-[44px] w-full items-center justify-center gap-2 rounded-xl bg-[#5B21B6] px-4 text-xs font-semibold text-white transition-colors hover:bg-[#7C3AED] disabled:cursor-not-allowed disabled:opacity-50"
          >
            <ImagePlus className="h-4 w-4" />
            <span>
              Upload & Queue for Admin Verification ({stagedImages.length})
            </span>
          </button>
        </form>

        {/* Pre-Live Verification Status & Live Gallery */}
        <div className="space-y-4 lg:col-span-6">
          {selectedListing && (
            <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 dark:border-slate-800 dark:bg-slate-950">
              <div className="min-w-0">
                <div className="truncate text-xs font-bold text-slate-900 dark:text-white">
                  {selectedListing.title}
                </div>
                <div className="text-[11px] text-slate-500 dark:text-slate-400">
                  {selectedListing.verificationStatus === 'verified'
                    ? 'Listing is live on Consumer Marketplace'
                    : 'Pre-live: awaiting SMART ASSETZ Admin verification before going live'}
                </div>
              </div>
              <VerificationBadge status={selectedListing.verificationStatus} />
            </div>
          )}

          {/* Pending / Reviewed Image Submissions for Selected Listing */}
          <div>
            <h3 className="text-xs font-bold text-slate-800 dark:text-slate-200">
              Admin Pre-Live Media Queue ({listingQueue.length})
            </h3>
            {listingQueue.length === 0 ? (
              <p className="mt-2 rounded-xl border border-slate-200 bg-slate-50 p-3 text-xs text-slate-500 dark:border-slate-800 dark:bg-slate-950 dark:text-slate-400">
                No newly uploaded photos pending review for this listing yet.
              </p>
            ) : (
              <div className="mt-2 space-y-2.5 max-h-56 overflow-y-auto pr-1">
                {listingQueue.map((sub) => (
                  <div
                    key={sub.id}
                    className="flex items-start gap-3 rounded-xl border border-slate-200 bg-white p-2.5 dark:border-slate-800 dark:bg-slate-950"
                  >
                    <img
                      src={sub.imageUrl}
                      alt={sub.fileName}
                      className="h-14 w-20 shrink-0 rounded-lg object-cover border border-slate-200 dark:border-slate-800"
                    />
                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center justify-between gap-1.5 text-[11px]">
                        <span className="font-semibold text-[#5B21B6] dark:text-violet-400">
                          {sub.categoryTag}
                        </span>
                        <span
                          className={`inline-flex items-center gap-1 font-semibold ${
                            sub.status === 'Approved'
                              ? 'text-[#059669]'
                              : sub.status === 'Rejected'
                              ? 'text-red-600'
                              : 'text-amber-600 dark:text-amber-400'
                          }`}
                        >
                          {sub.status === 'Approved' ? (
                            <CheckCircle2 className="h-3 w-3" />
                          ) : sub.status === 'Rejected' ? (
                            <XCircle className="h-3 w-3" />
                          ) : (
                            <Clock className="h-3 w-3" />
                          )}
                          <span>{sub.status}</span>
                        </span>
                      </div>
                      <div className="mt-0.5 truncate text-xs font-semibold text-slate-900 dark:text-white">
                        {sub.caption}
                      </div>
                      <div className="mt-0.5 truncate font-mono text-[10px] text-slate-500">
                        {sub.fileName} · {sub.uploadedAt}
                      </div>
                      {sub.reviewerNote && (
                        <div className="mt-1 text-[11px] text-slate-600 dark:text-slate-300">
                          Admin Note: {sub.reviewerNote}
                        </div>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Live Approved Gallery */}
          {selectedListing && (
            <div>
              <h3 className="text-xs font-bold text-slate-800 dark:text-slate-200">
                Approved Gallery ({selectedListing.images.length})
              </h3>
              <div className="mt-2 grid grid-cols-3 gap-2 sm:grid-cols-4">
                {selectedListing.images.map((imgUrl, idx) => (
                  <div
                    key={`${selectedListing.id}-img-${idx}`}
                    className="relative overflow-hidden rounded-xl border border-slate-200 dark:border-slate-800"
                  >
                    <img
                      src={imgUrl}
                      alt={`${selectedListing.title} photo ${idx + 1}`}
                      className="h-16 w-full object-cover"
                    />
                    <span className="absolute bottom-1 left-1 rounded-md bg-slate-950/75 px-1.5 py-0.5 text-[10px] font-semibold text-emerald-400">
                      {selectedListing.verificationStatus === 'verified' ? 'Live' : 'Staged'}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      </div>
    </section>
  );
};
