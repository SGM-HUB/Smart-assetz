import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  increment,
  limit,
  onSnapshot,
  query,
  runTransaction,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
  writeBatch,
} from 'firebase/firestore';
import {
  AccountKycVerificationStatus,
  ActivityFeedEvent,
  AgentPipelineLead,
  AppNotificationItem,
  BookedDateRange,
  Booking,
  ChatMessage,
  ChatThread,
  InspectionRequest,
  Listing,
  ListingCategoryCode,
  ListingImageSubmission,
  ListingWorkflowStatus,
  MaintenanceTicket,
  OfferSubmission,
  PartnerProfile,
  PartnerRole,
  PromoBoostRequest,
  ReferralConfig,
  ReferralRecord,
  SectorType,
  SmartRideBooking,
  SystemUserRole,
  TenancyLeaseRecord,
  UserProfileDoc,
  VerificationDocument,
  VerificationStatus,
  WalletAccount,
  WalletTransaction,
} from '../types/marketplace';
import { auth, db, handleFirestoreError, OperationType } from './firebase';

export const ADMIN_EMAIL = 'supportgroupmobilization@gmail.com';

function isTransientFirestoreNetworkError(error: unknown): boolean {
  const code =
    typeof error === 'object' && error !== null && 'code' in error
      ? String((error as { code?: unknown }).code || '').toLowerCase()
      : '';
  const msg = (error instanceof Error ? error.message : String(error || '')).toLowerCase();
  return (
    code === 'unavailable' ||
    code === 'deadline-exceeded' ||
    code === 'aborted' ||
    msg.includes('the client is offline') ||
    msg.includes('could not reach cloud firestore backend') ||
    msg.includes('load failed') ||
    msg.includes('failed to fetch')
  );
}

export function sectorToCategory(sector: SectorType): ListingCategoryCode {
  switch (sector) {
    case 'land':
      return 'LAND';
    case 'properties':
      return 'PROPERTY';
    case 'hostels':
      return 'HOSTEL';
    case 'shortlets':
      return 'SHORTLET';
    case 'hotels':
      return 'HOTEL';
  }
}

export function verificationToWorkflowStatus(status: VerificationStatus): ListingWorkflowStatus {
  if (status === 'verified') return 'APPROVED';
  if (status === 'unverified') return 'REJECTED';
  return 'PENDING_REVIEW';
}

export function workflowToVerificationStatus(status?: ListingWorkflowStatus): VerificationStatus {
  if (status === 'APPROVED') return 'verified';
  if (status === 'REJECTED') return 'unverified';
  return 'pending';
}

export function isFirebaseAdminUser(profileRole?: SystemUserRole): boolean {
  const current = auth.currentUser;
  if (!current) return false;
  if (current.email?.toLowerCase() === ADMIN_EMAIL && current.emailVerified) return true;
  return profileRole === 'ADMIN';
}

function stripUndefinedDeep<T>(value: T): T {
  if (Array.isArray(value)) {
    return value.map((item) => stripUndefinedDeep(item)) as unknown as T;
  }
  if (value !== null && typeof value === 'object') {
    const result: Record<string, unknown> = {};
    for (const [key, val] of Object.entries(value as Record<string, unknown>)) {
      if (val !== undefined) {
        result[key] = stripUndefinedDeep(val);
      }
    }
    return result as T;
  }
  return value;
}

function sanitizeListingDoc(listing: Listing, ownerId: string) {
  const category = listing.category || sectorToCategory(listing.sector);
  const status = listing.status || verificationToWorkflowStatus(listing.verificationStatus);

  const payload: Record<string, unknown> = {
    id: listing.id,
    ownerId,
    title: listing.title.slice(0, 200),
    sector: listing.sector,
    category,
    status,
    price: Number(listing.price) || 0,
    priceUnit: listing.priceUnit.slice(0, 80),
    description: listing.description.slice(0, 3000),
    location: stripUndefinedDeep(listing.location),
    verificationStatus: listing.verificationStatus,
    images: (
      listing.images.length > 0
        ? listing.images
        : ['/src/assets/images/hero_nigerian_estate_1795215988462.jpg']
    ).slice(0, 12),
    createdAt: listing.createdAt.slice(0, 64),
    partner: stripUndefinedDeep(listing.partner),
    updatedAt: serverTimestamp(),
  };

  if (listing.verificationNote !== undefined) {
    payload.verificationNote = listing.verificationNote.slice(0, 500);
  }
  if (listing.videoTourTitle !== undefined) {
    payload.videoTourTitle = listing.videoTourTitle.slice(0, 200);
  }
  if (listing.featured !== undefined) {
    payload.featured = Boolean(listing.featured);
  }
  if (listing.nightlyRate !== undefined) {
    payload.nightlyRate = Number(listing.nightlyRate) || 0;
  } else if (listing.shortletDetails?.dailyRate !== undefined) {
    payload.nightlyRate = Number(listing.shortletDetails.dailyRate) || 0;
  }
  if (listing.cautionDeposit !== undefined) {
    payload.cautionDeposit = Number(listing.cautionDeposit) || 0;
  } else if (listing.shortletDetails?.cautionDeposit !== undefined) {
    payload.cautionDeposit = Number(listing.shortletDetails.cautionDeposit) || 0;
  }
  if (listing.maxGuests !== undefined) {
    payload.maxGuests = Number(listing.maxGuests) || 1;
  } else if (listing.shortletDetails?.maxGuests !== undefined) {
    payload.maxGuests = Number(listing.shortletDetails.maxGuests) || 1;
  }
  if (listing.amenities) {
    payload.amenities = listing.amenities.slice(0, 25);
  } else if (listing.shortletDetails?.amenities) {
    payload.amenities = listing.shortletDetails.amenities.slice(0, 25);
  }
  if (listing.bookedDateRanges) {
    payload.bookedDateRanges = stripUndefinedDeep(listing.bookedDateRanges);
  }
  if (listing.landDetails) {
    payload.landDetails = stripUndefinedDeep(listing.landDetails);
  }
  if (listing.propertyDetails) {
    payload.propertyDetails = stripUndefinedDeep(listing.propertyDetails);
  }
  if (listing.hostelDetails) {
    payload.hostelDetails = stripUndefinedDeep(listing.hostelDetails);
  }
  if (listing.shortletDetails) {
    payload.shortletDetails = stripUndefinedDeep(listing.shortletDetails);
  }
  if (listing.hotelDetails) {
    payload.hotelDetails = stripUndefinedDeep(listing.hotelDetails);
  }

  return payload;
}

function sanitizeVerificationDocPayload(vdoc: VerificationDocument, ownerId: string) {
  const payload: Record<string, unknown> = {
    id: vdoc.id,
    ownerId,
    listingId: vdoc.listingId,
    listingTitle: vdoc.listingTitle.slice(0, 200),
    partnerId: vdoc.partnerId.slice(0, 128),
    partnerName: vdoc.partnerName.slice(0, 160),
    sector: vdoc.sector,
    documentType: vdoc.documentType.slice(0, 60),
    fileName: vdoc.fileName.slice(0, 200),
    fileSizeLabel: vdoc.fileSizeLabel.slice(0, 40),
    referenceCode: vdoc.referenceCode.slice(0, 80),
    uploadedAt: vdoc.uploadedAt.slice(0, 40),
    status: vdoc.status,
    updatedAt: serverTimestamp(),
  };
  if (vdoc.reviewerNote !== undefined) {
    payload.reviewerNote = vdoc.reviewerNote.slice(0, 500);
  }
  return payload;
}

function sanitizeImageSubmissionPayload(sub: ListingImageSubmission, ownerId: string) {
  const payload: Record<string, unknown> = {
    id: sub.id,
    ownerId,
    listingId: sub.listingId,
    listingTitle: sub.listingTitle.slice(0, 200),
    sector: sub.sector,
    partnerId: sub.partnerId.slice(0, 128),
    partnerName: sub.partnerName.slice(0, 160),
    imageUrl: sub.imageUrl.slice(0, 449_000),
    fileName: sub.fileName.slice(0, 200),
    categoryTag: sub.categoryTag,
    caption: sub.caption.slice(0, 300),
    uploadedAt: sub.uploadedAt.slice(0, 40),
    status: sub.status,
    updatedAt: serverTimestamp(),
  };
  if (sub.reviewerNote !== undefined) {
    payload.reviewerNote = sub.reviewerNote.slice(0, 500);
  }
  return payload;
}

// ======================== USERS/{UID} PROFILE & PERSISTENCE ========================
export async function fetchUserProfileDoc(uid: string): Promise<UserProfileDoc | null> {
  const path = `users/${uid}`;
  try {
    const snap = await getDoc(doc(db, 'users', uid));
    if (!snap.exists()) return null;
    return snap.data() as UserProfileDoc;
  } catch (error) {
    if (isTransientFirestoreNetworkError(error)) return null;
    try {
      handleFirestoreError(error, OperationType.GET, path);
    } catch {
      return null;
    }
    return null;
  }
}

const inFlightEnsureUserByUid = new Map<string, Promise<UserProfileDoc>>();

export function ensureUserProfileDoc(input: {
  uid: string;
  email: string;
  fullName: string;
  phone?: string;
  role?: SystemUserRole;
  partnerCategories?: SectorType[];
  preferredPortalRole?: PartnerRole;
  authProvider: 'password' | 'google' | 'apple' | 'facebook';
  emailVerified: boolean;
}): Promise<UserProfileDoc> {
  const existingFlight = inFlightEnsureUserByUid.get(input.uid);
  if (existingFlight) {
    return existingFlight;
  }

  const run = (async (): Promise<UserProfileDoc> => {
    const userRef = doc(db, 'users', input.uid);
    const existing = await getDoc(userRef);
    if (existing.exists()) {
      const data = existing.data() as UserProfileDoc;
      const updates: Record<string, unknown> = {};
      if (input.emailVerified && !data.emailVerified) {
        updates.emailVerified = true;
      }
      const incomingName = input.fullName?.trim();
      if (
        incomingName &&
        incomingName !== 'AYSMART Member' &&
        data.fullName === 'AYSMART Member'
      ) {
        updates.fullName = incomingName.slice(0, 120);
      }
      if (Object.keys(updates).length > 0) {
        try {
          await updateDoc(userRef, {
            ...updates,
            updatedAt: serverTimestamp(),
          });
          return { ...data, ...(updates as Partial<UserProfileDoc>) };
        } catch {
          return data;
        }
      }
      return data;
    }

    const normalizedEmail = input.email.trim().toLowerCase();
    const isBootstrapAdmin = normalizedEmail === ADMIN_EMAIL && input.emailVerified;
    const assignedRole: SystemUserRole = isBootstrapAdmin
      ? 'ADMIN'
      : input.role && input.role !== 'ADMIN'
        ? input.role
        : 'TENANT';

    const newDoc: UserProfileDoc = {
      uid: input.uid,
      email: normalizedEmail,
      fullName: (input.fullName || normalizedEmail.split('@')[0] || 'SMART ASSETZ User').slice(0, 120),
      phone: (input.phone || '').slice(0, 32),
      role: assignedRole,
      partnerCategories: input.partnerCategories?.length ? input.partnerCategories : [],
      preferredPortalRole:
        isBootstrapAdmin
          ? 'AYSMART Super Admin'
          : input.preferredPortalRole || 'Tenants',
      onboardingCompleted: false,
      verificationStatus: isBootstrapAdmin ? 'VERIFIED' : 'UNVERIFIED',
      subscriptionStatus: isBootstrapAdmin ? 'ACTIVE' : 'NONE',
      emailVerified: Boolean(input.emailVerified),
      emailOtpVerified: Boolean(input.emailVerified && input.authProvider !== 'password'),
      authProvider: input.authProvider,
      status: 'ACTIVE',
      createdAt: new Date().toISOString().slice(0, 10),
    };

    try {
      await setDoc(userRef, {
        ...stripUndefinedDeep(newDoc),
        updatedAt: serverTimestamp(),
      });
      return newDoc;
    } catch (err) {
      // If a concurrent listener created the doc just milliseconds earlier, fetch and return it safely
      const retrySnap = await getDoc(userRef).catch(() => null);
      if (retrySnap && retrySnap.exists()) {
        return retrySnap.data() as UserProfileDoc;
      }
      throw err;
    }
  })().finally(() => {
    inFlightEnsureUserByUid.delete(input.uid);
  });

  inFlightEnsureUserByUid.set(input.uid, run);
  return run;
}

export async function syncUserVerificationFlags(
  uid: string,
  flags: { emailVerified?: boolean; emailOtpVerified?: boolean }
): Promise<void> {
  const payload: Record<string, unknown> = {
    updatedAt: serverTimestamp(),
  };
  if (flags.emailVerified !== undefined) payload.emailVerified = flags.emailVerified;
  if (flags.emailOtpVerified !== undefined) payload.emailOtpVerified = flags.emailOtpVerified;
  await updateDoc(doc(db, 'users', uid), payload);
}

export async function updateUserPartnerOnboardingInFirestore(
  uid: string,
  updates: {
    phone?: string;
    role?: SystemUserRole;
    partnerCategories?: SectorType[];
    preferredPortalRole?: PartnerRole;
    onboardingCompleted?: boolean;
    verificationStatus?: AccountKycVerificationStatus;
    businessName?: string;
    cacNumber?: string;
    bvn?: string;
    bvnVerified?: boolean;
    govIdType?: PartnerProfile['govIdType'];
    govIdFileName?: string;
    cacFileName?: string;
    bankCode?: string;
    bankName?: string;
    nubanAccount?: string;
    accountName?: string;
    avatarUrl?: string;
    twoFactorEnabled?: boolean;
    biometricEnabled?: boolean;
    biometricCredentialId?: string;
    subscriptionTier?: PartnerProfile['subscriptionTier'];
    subscriptionStatus?: 'NONE' | 'ACTIVE' | 'EXPIRED';
    subscriptionReference?: string;
    subscriptionExpiresAt?: string;
    subscriptionGateway?: 'Paystack' | 'Flutterwave';
    city?: PartnerProfile['city'];
    address?: string;
    formattedAddress?: string;
    placeId?: string;
    lat?: number;
    lng?: number;
  }
): Promise<void> {
  const path = `users/${uid}`;
  // Deliberately never includes email or fullName so immutable fields remain untouched
  const safePayload: Record<string, unknown> = {
    ...stripUndefinedDeep(updates),
    updatedAt: serverTimestamp(),
  };
  try {
    await updateDoc(doc(db, 'users', uid), safePayload);
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function adminUpdateUserInFirestore(
  uid: string,
  updates: {
    role?: SystemUserRole;
    verificationStatus?: AccountKycVerificationStatus;
    subscriptionStatus?: 'NONE' | 'ACTIVE' | 'EXPIRED';
    subscriptionTier?: 'BASIC' | 'STANDARD' | 'PREMIUM';
    status?: 'ACTIVE' | 'SUSPENDED';
    onboardingCompleted?: boolean;
  }
): Promise<void> {
  const path = `users/${uid}`;
  try {
    await updateDoc(doc(db, 'users', uid), {
      ...stripUndefinedDeep(updates),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export function subscribeAllUsersForAdmin(
  onUsers: (users: UserProfileDoc[]) => void
): () => void {
  return onSnapshot(
    query(collection(db, 'users'), limit(100)),
    (snap) => {
      onUsers(snap.docs.map((d) => d.data() as UserProfileDoc));
    },
    (error) => {
      if (!auth.currentUser || isTransientFirestoreNetworkError(error)) return;
      try {
        handleFirestoreError(error, OperationType.LIST, 'users');
      } catch {
        // non-blocking
      }
    }
  );
}

export async function checkUserHasBlockingBookingsOrPayouts(
  uid: string
): Promise<{ allowed: boolean; reason?: string }> {
  try {
    const [guestSnap, hostSnap] = await Promise.all([
      getDocs(query(collection(db, 'bookings'), where('ownerId', '==', uid))),
      getDocs(query(collection(db, 'bookings'), where('hostId', '==', uid))),
    ]);
    const todayIso = new Date().toISOString().slice(0, 10);
    const docs = [...guestSnap.docs, ...hostSnap.docs].map((d) => d.data() as Booking);
    const active = docs.find(
      (b) =>
        b.status !== 'Cancelled' &&
        b.stayStatus !== 'Checked Out' &&
        b.stayStatus !== 'Cancelled' &&
        (!b.checkOut || b.checkOut >= todayIso)
    );
    if (active) {
      return {
        allowed: false,
        reason: `Cannot delete account while booking ${active.reference} is active or upcoming.`,
      };
    }
    const unsettled = docs.find((b) => b.payoutStatus === 'ESCROW_HELD');
    if (unsettled) {
      return {
        allowed: false,
        reason: `Cannot delete account while payout for ${unsettled.reference} is unsettled.`,
      };
    }
    return { allowed: true };
  } catch {
    return { allowed: true };
  }
}

export async function deleteUserProfileDocInFirestore(uid: string): Promise<void> {
  const path = `users/${uid}`;
  try {
    await deleteDoc(doc(db, 'users', uid));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

// ======================== TRANSACTIONAL SHORTLET BOOKING ========================
function expandStayNights(checkIn: string, checkOut: string): string[] | null {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(checkIn) || !/^\d{4}-\d{2}-\d{2}$/.test(checkOut)) {
    return null;
  }
  const start = new Date(`${checkIn}T00:00:00Z`);
  const end = new Date(`${checkOut}T00:00:00Z`);
  const diffDays = Math.round((end.getTime() - start.getTime()) / 86400000);
  if (diffDays <= 0 || diffDays > 366) return null;
  const result: string[] = [];
  for (let i = 0; i < diffDays; i++) {
    result.push(new Date(start.getTime() + i * 86400000).toISOString().slice(0, 10));
  }
  return result;
}

function datesOverlap(aStart: string, aEnd: string, bStart: string, bEnd: string): boolean {
  return aStart < bEnd && bStart < aEnd;
}

export async function createShortletBookingTransaction(
  listingId: string,
  booking: Booking
): Promise<BookedDateRange> {
  const current = auth.currentUser;
  if (!current) {
    throw new Error('Sign in with a verified account to reserve dates.');
  }
  const checkIn = booking.checkIn || '';
  const checkOut = booking.checkOut || '';
  const nights = expandStayNights(checkIn, checkOut);
  if (!nights) {
    throw new Error('Select valid check-in and check-out dates.');
  }

  const listingRef = doc(db, 'listings', listingId);
  const bookingRef = doc(db, 'bookings', booking.id);
  const newRange: BookedDateRange = {
    bookingId: booking.id,
    checkIn,
    checkOut,
    guestUid: current.uid,
  };

  await runTransaction(db, async (tx) => {
    const snap = await tx.get(listingRef);
    if (!snap.exists()) {
      throw new Error('Listing could not be found in Cloud Firestore.');
    }
    const data = snap.data() as Listing;
    if (data.status !== 'APPROVED' && data.verificationStatus !== 'verified') {
      throw new Error('This Shortlet is awaiting AYSMART Admin approval before booking.');
    }
    const blocked = new Set(data.shortletDetails?.blockedDates || []);
    for (const night of nights) {
      if (blocked.has(night)) {
        throw new Error(`Date ${night} is blocked by the host.`);
      }
    }
    const existingRanges = Array.isArray(data.bookedDateRanges) ? data.bookedDateRanges : [];
    for (const r of existingRanges) {
      if (datesOverlap(checkIn, checkOut, r.checkIn, r.checkOut)) {
        throw new Error(
          `Selected dates overlap with an existing reservation (${r.checkIn} to ${r.checkOut}).`
        );
      }
    }

    const updatedRanges = [...existingRanges, newRange];
    tx.update(listingRef, {
      bookedDateRanges: updatedRanges,
      updatedAt: serverTimestamp(),
    });

    tx.set(bookingRef, {
      ...stripUndefinedDeep(booking),
      ownerId: current.uid,
      guestUid: current.uid,
      guestEmail: current.email || booking.guestEmail || '',
      hostId: data.ownerId || '',
      payoutStatus: booking.payoutStatus || 'ESCROW_HELD',
      updatedAt: serverTimestamp(),
    });
  });

  return newRange;
}

// ======================== PUBLIC & WORKSPACE SUBSCRIPTIONS ========================
export function subscribeVerifiedListings(
  onListings: (items: Listing[]) => void
): () => void {
  const q = query(
    collection(db, 'listings'),
    where('verificationStatus', '==', 'verified'),
    limit(100)
  );
  return onSnapshot(
    q,
    (snapshot) => {
      const docs = snapshot.docs
        .map((d) => d.data() as Listing)
        .filter((l) => !l.status || l.status === 'APPROVED');
      onListings(docs);
    },
    (error) => {
      if (isTransientFirestoreNetworkError(error)) return;
      try {
        handleFirestoreError(error, OperationType.LIST, 'listings');
      } catch {
        // non-blocking
      }
    }
  );
}

export function subscribeWorkspaceCollections(
  uid: string,
  adminMode: boolean,
  callbacks: {
    onListings: (items: Listing[]) => void;
    onVerificationDocs: (items: VerificationDocument[]) => void;
    onImageSubmissions: (items: ListingImageSubmission[]) => void;
    onPartners: (items: PartnerProfile[]) => void;
    onBookings: (items: Booking[]) => void;
  }
): () => void {
  const listingsQuery = adminMode
    ? query(collection(db, 'listings'), limit(100))
    : query(collection(db, 'listings'), where('ownerId', '==', uid), limit(100));

  const docsQuery = adminMode
    ? query(collection(db, 'verificationDocs'), limit(100))
    : query(collection(db, 'verificationDocs'), where('ownerId', '==', uid), limit(100));

  const imagesQuery = adminMode
    ? query(collection(db, 'imageSubmissions'), limit(100))
    : query(collection(db, 'imageSubmissions'), where('ownerId', '==', uid), limit(100));

  const partnersQuery = adminMode
    ? query(collection(db, 'partners'), limit(100))
    : query(collection(db, 'partners'), where('ownerId', '==', uid), limit(50));

  const bookingsQuery = adminMode
    ? query(collection(db, 'bookings'), limit(100))
    : query(collection(db, 'bookings'), where('ownerId', '==', uid), limit(100));

  const unsub1 = onSnapshot(
    listingsQuery,
    (snap) => {
      callbacks.onListings(snap.docs.map((d) => d.data() as Listing));
    },
    (error) => {
      if (!auth.currentUser || isTransientFirestoreNetworkError(error)) return;
      try {
        handleFirestoreError(error, OperationType.LIST, 'listings');
      } catch {
        // handled via structured log
      }
    }
  );

  const unsub2 = onSnapshot(
    docsQuery,
    (snap) => {
      callbacks.onVerificationDocs(snap.docs.map((d) => d.data() as VerificationDocument));
    },
    (error) => {
      if (!auth.currentUser || isTransientFirestoreNetworkError(error)) return;
      try {
        handleFirestoreError(error, OperationType.LIST, 'verificationDocs');
      } catch {
        // handled via structured log
      }
    }
  );

  const unsub3 = onSnapshot(
    imagesQuery,
    (snap) => {
      callbacks.onImageSubmissions(snap.docs.map((d) => d.data() as ListingImageSubmission));
    },
    (error) => {
      if (!auth.currentUser || isTransientFirestoreNetworkError(error)) return;
      try {
        handleFirestoreError(error, OperationType.LIST, 'imageSubmissions');
      } catch {
        // handled via structured log
      }
    }
  );

  const unsub4 = onSnapshot(
    partnersQuery,
    (snap) => {
      callbacks.onPartners(snap.docs.map((d) => d.data() as PartnerProfile));
    },
    (error) => {
      if (!auth.currentUser || isTransientFirestoreNetworkError(error)) return;
      try {
        handleFirestoreError(error, OperationType.LIST, 'partners');
      } catch {
        // handled via structured log
      }
    }
  );

  const unsub5 = onSnapshot(
    bookingsQuery,
    (snap) => {
      callbacks.onBookings(snap.docs.map((d) => d.data() as Booking));
    },
    (error) => {
      if (!auth.currentUser || isTransientFirestoreNetworkError(error)) return;
      try {
        handleFirestoreError(error, OperationType.LIST, 'bookings');
      } catch {
        // handled via structured log
      }
    }
  );

  return () => {
    unsub1();
    unsub2();
    unsub3();
    unsub4();
    unsub5();
  };
}

export async function seedInitialListingsIfAdmin(initialListings: Listing[]): Promise<void> {
  const current = auth.currentUser;
  if (!current || !isFirebaseAdminUser()) return;
  try {
    const existingSnap = await getDocs(query(collection(db, 'listings'), limit(1)));
    if (!existingSnap.empty) return;
    const batch = writeBatch(db);
    for (const item of initialListings) {
      const ref = doc(db, 'listings', item.id);
      batch.set(ref, sanitizeListingDoc(item, current.uid));
    }
    await batch.commit();
  } catch (error) {
    try {
      handleFirestoreError(error, OperationType.WRITE, 'listings');
    } catch {
      // ignore non-blocking seed errors
    }
  }
}

export async function saveListingToFirestore(listing: Listing): Promise<void> {
  const current = auth.currentUser;
  if (!current) return;
  const path = `listings/${listing.id}`;
  try {
    await setDoc(doc(db, 'listings', listing.id), sanitizeListingDoc(listing, current.uid));
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function updateListingInFirestore(listing: Listing): Promise<void> {
  const current = auth.currentUser;
  if (!current) return;
  const path = `listings/${listing.id}`;
  try {
    await setDoc(
      doc(db, 'listings', listing.id),
      sanitizeListingDoc(listing, listing.ownerId || current.uid),
      { merge: true }
    );
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function verifyListingInFirestore(
  listing: Listing,
  status: VerificationStatus,
  note?: string
): Promise<void> {
  const current = auth.currentUser;
  if (!current) return;
  const path = `listings/${listing.id}`;
  try {
    const nextListing: Listing = {
      ...listing,
      verificationStatus: status,
      status: verificationToWorkflowStatus(status),
      verificationNote: note ?? listing.verificationNote,
    };
    const ownerId = listing.ownerId || current.uid;
    await setDoc(doc(db, 'listings', listing.id), sanitizeListingDoc(nextListing, ownerId), {
      merge: true,
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function deleteListingInFirestore(listingId: string): Promise<void> {
  const current = auth.currentUser;
  if (!current) return;
  const path = `listings/${listingId}`;
  try {
    await deleteDoc(doc(db, 'listings', listingId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function saveVerificationDocToFirestore(vdoc: VerificationDocument): Promise<void> {
  const current = auth.currentUser;
  if (!current) return;
  const path = `verificationDocs/${vdoc.id}`;
  try {
    await setDoc(
      doc(db, 'verificationDocs', vdoc.id),
      sanitizeVerificationDocPayload(vdoc, current.uid)
    );
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function updateVerificationDocStatusInFirestore(
  vdoc: VerificationDocument,
  status: VerificationDocument['status'],
  reviewerNote: string
): Promise<void> {
  const current = auth.currentUser;
  if (!current) return;
  const path = `verificationDocs/${vdoc.id}`;
  try {
    const ownerId = (vdoc as VerificationDocument & { ownerId?: string }).ownerId || current.uid;
    await setDoc(
      doc(db, 'verificationDocs', vdoc.id),
      sanitizeVerificationDocPayload({ ...vdoc, status, reviewerNote }, ownerId),
      { merge: true }
    );
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function saveImageSubmissionToFirestore(
  sub: ListingImageSubmission
): Promise<void> {
  const current = auth.currentUser;
  if (!current) return;
  const path = `imageSubmissions/${sub.id}`;
  try {
    await setDoc(
      doc(db, 'imageSubmissions', sub.id),
      sanitizeImageSubmissionPayload(sub, current.uid)
    );
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function updateImageSubmissionInFirestore(
  sub: ListingImageSubmission,
  status: ListingImageSubmission['status'],
  reviewerNote: string
): Promise<void> {
  const current = auth.currentUser;
  if (!current) return;
  const path = `imageSubmissions/${sub.id}`;
  try {
    const ownerId =
      (sub as ListingImageSubmission & { ownerId?: string }).ownerId || current.uid;
    await setDoc(
      doc(db, 'imageSubmissions', sub.id),
      sanitizeImageSubmissionPayload({ ...sub, status, reviewerNote }, ownerId),
      { merge: true }
    );
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function savePartnerProfileToFirestore(partner: PartnerProfile): Promise<void> {
  const current = auth.currentUser;
  if (!current) return;
  const path = `partners/${partner.id}`;
  try {
    await setDoc(doc(db, 'partners', partner.id), {
      ...stripUndefinedDeep(partner),
      ownerId: current.uid,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function saveBookingToFirestore(booking: Booking): Promise<void> {
  const current = auth.currentUser;
  if (!current) return;
  const path = `bookings/${booking.id}`;
  try {
    await setDoc(doc(db, 'bookings', booking.id), {
      ...stripUndefinedDeep(booking),
      ownerId: current.uid,
      guestUid: current.uid,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function updateBookingStatusInFirestore(
  bookingId: string,
  updates: Partial<Booking>
): Promise<void> {
  const current = auth.currentUser;
  if (!current) return;
  const path = `bookings/${bookingId}`;
  try {
    await updateDoc(doc(db, 'bookings', bookingId), {
      ...stripUndefinedDeep(updates),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export function subscribeActivityFeed(
  onEvents: (events: ActivityFeedEvent[]) => void
): () => void {
  const q = query(
    collection(db, 'activityFeed'),
    where('sector', 'in', ['land', 'properties', 'hostels', 'shortlets', 'hotels']),
    limit(30)
  );
  return onSnapshot(
    q,
    (snap) => {
      const items = snap.docs
        .map((d) => d.data() as ActivityFeedEvent)
        .sort((a, b) => String(b.createdAt || '').localeCompare(String(a.createdAt || '')))
        .slice(0, 30);
      onEvents(items);
    },
    () => {
      // non-blocking
    }
  );
}

export async function publishActivityEventInFirestore(
  event: ActivityFeedEvent
): Promise<void> {
  const current = auth.currentUser;
  if (!current) return;
  const payload: Record<string, unknown> = {
    id: event.id,
    ownerId: current.uid,
    actorFirstName: (event.actorFirstName || 'Member').slice(0, 40),
    actionLabel: event.actionLabel.slice(0, 80),
    assetTitle: event.assetTitle.slice(0, 180),
    city: (String(event.city || 'Nigeria').trim() || 'Nigeria').slice(0, 60),
    sector: event.sector,
    eventType: event.eventType,
    createdAt: event.createdAt,
    updatedAt: serverTimestamp(),
  };
  if (event.targetPath) {
    payload.targetPath = event.targetPath.slice(0, 200);
  }
  try {
    await setDoc(doc(db, 'activityFeed', event.id), payload);
  } catch (error) {
    if (!isTransientFirestoreNetworkError(error)) {
      console.warn('Activity feed write skipped:', error);
    }
  }
}

export async function deleteActivityEventInFirestore(eventId: string): Promise<void> {
  const path = `activityFeed/${eventId}`;
  try {
    await deleteDoc(doc(db, 'activityFeed', eventId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export function subscribeUserPrivateSavedIds(
  uid: string,
  onSavedIds: (ids: string[]) => void
): () => void {
  return onSnapshot(
    doc(db, 'users', uid, 'private', 'preferences'),
    (snap) => {
      if (!snap.exists()) {
        onSavedIds([]);
        return;
      }
      const data = snap.data() as { savedIds?: unknown };
      onSavedIds(
        Array.isArray(data.savedIds)
          ? data.savedIds.filter((x): x is string => typeof x === 'string').slice(0, 200)
          : []
      );
    },
    () => {
      // non-blocking
    }
  );
}

export async function saveUserSavedIdsInFirestore(
  uid: string,
  meta: { name: string; email?: string; phone?: string; intent: string },
  savedIds: string[]
): Promise<void> {
  const current = auth.currentUser;
  if (!current || current.uid !== uid) return;
  const ref = doc(db, 'users', uid, 'private', 'preferences');
  const validIntents = [
    'Buyer/Tenant',
    'Student',
    'Traveller',
    'Landlord / Landlady',
    'Agent',
    'Seller',
    'Shortlet Host',
    'Hotel Admin',
  ];
  const safeIntent = validIntents.includes(meta.intent) ? meta.intent : 'Buyer/Tenant';
  try {
    await setDoc(
      ref,
      {
        uid,
        name: (meta.name || 'SMART ASSETZ Member').slice(0, 120),
        ...(meta.email ? { email: meta.email.slice(0, 160) } : {}),
        ...(meta.phone ? { phone: meta.phone.slice(0, 32) } : {}),
        intent: safeIntent,
        savedIds: savedIds.slice(0, 200),
        updatedAt: serverTimestamp(),
      },
      { merge: true }
    );
  } catch {
    // non-blocking
  }
}

export function subscribeHostBookings(
  uid: string,
  onBookings: (items: Booking[]) => void
): () => void {
  const q = query(collection(db, 'bookings'), where('hostId', '==', uid), limit(50));
  return onSnapshot(
    q,
    (snap) => {
      onBookings(snap.docs.map((d) => d.data() as Booking));
    },
    () => {
      // non-blocking
    }
  );
}

export function subscribeUserNotifications(
  uid: string,
  onNotifications: (items: AppNotificationItem[]) => void
): () => void {
  const q = query(
    collection(db, 'notifications'),
    where('recipientUid', '==', uid),
    limit(40)
  );
  return onSnapshot(
    q,
    (snap) => {
      const items = snap.docs
        .map((d) => d.data() as AppNotificationItem)
        .sort((a, b) => b.createdAt.localeCompare(a.createdAt));
      onNotifications(items);
    },
    (error) => {
      if (!auth.currentUser || isTransientFirestoreNetworkError(error)) return;
      try {
        handleFirestoreError(error, OperationType.LIST, 'notifications');
      } catch {
        // non-blocking
      }
    }
  );
}

export async function createAppNotificationInFirestore(
  item: AppNotificationItem
): Promise<void> {
  const current = auth.currentUser;
  if (!current || !item.recipientUid) return;
  const payload: Record<string, unknown> = {
    id: item.id,
    recipientUid: item.recipientUid,
    ownerId: current.uid,
    category: item.category,
    title: item.title.slice(0, 140),
    body: item.body.slice(0, 500),
    read: Boolean(item.read),
    createdAt: item.createdAt.slice(0, 64),
    updatedAt: serverTimestamp(),
  };
  if (item.link) payload.link = item.link.slice(0, 200);
  if (item.listingId) payload.listingId = item.listingId.slice(0, 128);
  if (item.bookingId) payload.bookingId = item.bookingId.slice(0, 128);
  try {
    await setDoc(doc(db, 'notifications', item.id), payload);
  } catch {
    // fallback handled gracefully
  }
}

export async function markNotificationReadInFirestore(
  notificationId: string
): Promise<void> {
  const current = auth.currentUser;
  if (!current) return;
  try {
    await updateDoc(doc(db, 'notifications', notificationId), {
      read: true,
      updatedAt: serverTimestamp(),
    });
  } catch {
    // non-blocking
  }
}

// ======================== REAL-TIME BUYER-TO-PARTNER CHAT ========================
export function subscribeUserChatThreads(
  uid: string,
  adminMode: boolean,
  onThreads: (threads: ChatThread[]) => void
): () => void {
  if (adminMode) {
    const q = query(collection(db, 'chatThreads'), limit(80));
    return onSnapshot(
      q,
      (snap) => {
        const list = snap.docs
          .map((d) => d.data() as ChatThread)
          .sort((a, b) => b.lastMessageAt.localeCompare(a.lastMessageAt));
        onThreads(list);
      },
      () => {
        // fallback handled locally
      }
    );
  }

  let buyerList: ChatThread[] = [];
  let partnerList: ChatThread[] = [];

  const emitMerged = () => {
    const byId = new Map<string, ChatThread>();
    for (const t of [...buyerList, ...partnerList]) {
      byId.set(t.id, t);
    }
    const merged = Array.from(byId.values()).sort((a, b) =>
      b.lastMessageAt.localeCompare(a.lastMessageAt)
    );
    onThreads(merged);
  };

  const unsubBuyer = onSnapshot(
    query(collection(db, 'chatThreads'), where('buyerUid', '==', uid), limit(40)),
    (snap) => {
      buyerList = snap.docs.map((d) => d.data() as ChatThread);
      emitMerged();
    },
    () => {
      // non-blocking
    }
  );

  const unsubPartner = onSnapshot(
    query(collection(db, 'chatThreads'), where('partnerUid', '==', uid), limit(40)),
    (snap) => {
      partnerList = snap.docs.map((d) => d.data() as ChatThread);
      emitMerged();
    },
    () => {
      // non-blocking
    }
  );

  return () => {
    unsubBuyer();
    unsubPartner();
  };
}

export function subscribeThreadMessages(
  threadId: string,
  onMessages: (messages: ChatMessage[]) => void
): () => void {
  const q = query(collection(db, 'chatThreads', threadId, 'messages'), limit(100));
  return onSnapshot(
    q,
    (snap) => {
      const msgs = snap.docs
        .map((d) => d.data() as ChatMessage)
        .sort((a, b) => a.createdAt.localeCompare(b.createdAt));
      onMessages(msgs);
    },
    () => {
      // non-blocking
    }
  );
}

export async function createOrUpdateChatThreadInFirestore(
  thread: ChatThread,
  isNew: boolean
): Promise<void> {
  const current = auth.currentUser;
  if (!current) return;
  try {
    if (isNew) {
      await setDoc(doc(db, 'chatThreads', thread.id), {
        ...stripUndefinedDeep(thread),
        listingTitle: thread.listingTitle.slice(0, 200),
        lastMessageText: thread.lastMessageText.slice(0, 500),
        updatedAt: serverTimestamp(),
      });
    } else {
      await updateDoc(doc(db, 'chatThreads', thread.id), {
        lastMessageText: thread.lastMessageText.slice(0, 500),
        lastMessageAt: thread.lastMessageAt,
        lastSenderUid: thread.lastSenderUid,
        buyerUnreadCount: Math.max(0, Math.min(999, thread.buyerUnreadCount)),
        partnerUnreadCount: Math.max(0, Math.min(999, thread.partnerUnreadCount)),
        status: thread.status,
        updatedAt: serverTimestamp(),
      });
    }
  } catch {
    // non-blocking fallback to local state if rules not yet deployed
  }
}

export async function sendChatMessageInFirestore(message: ChatMessage): Promise<void> {
  const current = auth.currentUser;
  if (!current) return;
  try {
    await setDoc(doc(db, 'chatThreads', message.threadId, 'messages', message.id), {
      id: message.id,
      threadId: message.threadId,
      senderUid: current.uid,
      senderName: message.senderName.slice(0, 120),
      senderRole: message.senderRole,
      body: message.body.slice(0, 1500),
      kind: message.kind,
      createdAt: message.createdAt,
      updatedAt: serverTimestamp(),
    });
  } catch {
    // non-blocking fallback
  }
}

// ======================== PROMO RIBBON BOOST REQUESTS ========================
export function subscribeApprovedPromoBoosts(
  onBoosts: (items: PromoBoostRequest[]) => void
): () => void {
  const q = query(
    collection(db, 'promoBoosts'),
    where('status', '==', 'Approved & Live'),
    limit(20)
  );
  return onSnapshot(
    q,
    (snap) => {
      onBoosts(snap.docs.map((d) => d.data() as PromoBoostRequest));
    },
    () => {
      // non-blocking
    }
  );
}

export function subscribeWorkspacePromoBoosts(
  uid: string,
  adminMode: boolean,
  onBoosts: (items: PromoBoostRequest[]) => void
): () => void {
  const q = adminMode
    ? query(collection(db, 'promoBoosts'), limit(80))
    : query(collection(db, 'promoBoosts'), where('ownerId', '==', uid), limit(40));
  return onSnapshot(
    q,
    (snap) => {
      const items = snap.docs
        .map((d) => d.data() as PromoBoostRequest)
        .sort((a, b) => b.createdAt.localeCompare(a.createdAt));
      onBoosts(items);
    },
    () => {
      // non-blocking
    }
  );
}

export async function savePromoBoostInFirestore(boost: PromoBoostRequest): Promise<void> {
  const current = auth.currentUser;
  if (!current) return;
  try {
    await setDoc(doc(db, 'promoBoosts', boost.id), {
      ...stripUndefinedDeep(boost),
      ownerId: boost.ownerId || current.uid,
      headline: boost.headline.slice(0, 110),
      listingTitle: boost.listingTitle.slice(0, 200),
      partnerName: boost.partnerName.slice(0, 160),
      updatedAt: serverTimestamp(),
    });
  } catch {
    // non-blocking fallback
  }
}

export async function reviewPromoBoostInFirestore(
  boost: PromoBoostRequest
): Promise<void> {
  const current = auth.currentUser;
  if (!current) return;
  try {
    await setDoc(
      doc(db, 'promoBoosts', boost.id),
      {
        ...stripUndefinedDeep(boost),
        updatedAt: serverTimestamp(),
      },
      { merge: true }
    );
  } catch {
    // non-blocking fallback
  }
}

// ======================== INSPECTIONS SYNC ========================
export function subscribeUserInspections(
  uid: string,
  adminMode: boolean,
  onInspections: (items: InspectionRequest[]) => void
): () => void {
  if (adminMode) {
    const q = query(collection(db, 'inspections'), limit(100));
    return onSnapshot(
      q,
      (snap) => {
        const list = snap.docs
          .map((d) => d.data() as InspectionRequest)
          .sort((a, b) => b.createdAt.localeCompare(a.createdAt));
        onInspections(list);
      },
      () => {
        // fallback handled via local state
      }
    );
  }

  let ownerList: InspectionRequest[] = [];
  let hostList: InspectionRequest[] = [];

  const emitMerged = () => {
    const byId = new Map<string, InspectionRequest>();
    for (const item of [...ownerList, ...hostList]) {
      byId.set(item.id, item);
    }
    const merged = Array.from(byId.values()).sort((a, b) =>
      b.createdAt.localeCompare(a.createdAt)
    );
    onInspections(merged);
  };

  const unsubOwner = onSnapshot(
    query(collection(db, 'inspections'), where('ownerId', '==', uid), limit(50)),
    (snap) => {
      ownerList = snap.docs.map((d) => d.data() as InspectionRequest);
      emitMerged();
    },
    () => {
      // non-blocking fallback
    }
  );

  const unsubHost = onSnapshot(
    query(collection(db, 'inspections'), where('hostId', '==', uid), limit(50)),
    (snap) => {
      hostList = snap.docs.map((d) => d.data() as InspectionRequest);
      emitMerged();
    },
    () => {
      // non-blocking fallback
    }
  );

  return () => {
    unsubOwner();
    unsubHost();
  };
}

export async function saveInspectionToFirestore(
  inspection: InspectionRequest
): Promise<void> {
  const current = auth.currentUser;
  if (!current) return;
  try {
    await setDoc(doc(db, 'inspections', inspection.id), {
      ...stripUndefinedDeep(inspection),
      ownerId: inspection.ownerId || current.uid,
      inspectionMode: inspection.inspectionMode || 'physical',
      listingTitle: inspection.listingTitle.slice(0, 200),
      notes: (inspection.notes || '').slice(0, 1000),
      updatedAt: serverTimestamp(),
    });
  } catch {
    // non-blocking fallback to user-scoped localStorage if rules/offline block write
  }
}

export async function updateInspectionStatusInFirestore(
  inspectionId: string,
  status: InspectionRequest['status']
): Promise<void> {
  const current = auth.currentUser;
  if (!current) return;
  try {
    await updateDoc(doc(db, 'inspections', inspectionId), {
      status,
      updatedAt: serverTimestamp(),
    });
  } catch {
    // non-blocking fallback
  }
}

// ======================== OFFERS SYNC ========================
export function subscribeUserOffers(
  uid: string,
  adminMode: boolean,
  onOffers: (items: OfferSubmission[]) => void
): () => void {
  if (adminMode) {
    const q = query(collection(db, 'offers'), limit(100));
    return onSnapshot(
      q,
      (snap) => {
        const list = snap.docs
          .map((d) => d.data() as OfferSubmission)
          .sort((a, b) => String(b.createdAt || '').localeCompare(String(a.createdAt || '')));
        onOffers(list);
      },
      () => {
        // fallback handled locally
      }
    );
  }

  let ownerList: OfferSubmission[] = [];
  let hostList: OfferSubmission[] = [];

  const emitMerged = () => {
    const byId = new Map<string, OfferSubmission>();
    for (const item of [...ownerList, ...hostList]) {
      byId.set(item.id, item);
    }
    const merged = Array.from(byId.values()).sort((a, b) =>
      String(b.createdAt || '').localeCompare(String(a.createdAt || ''))
    );
    onOffers(merged);
  };

  const unsubOwner = onSnapshot(
    query(collection(db, 'offers'), where('ownerId', '==', uid), limit(50)),
    (snap) => {
      ownerList = snap.docs.map((d) => d.data() as OfferSubmission);
      emitMerged();
    },
    () => {
      // non-blocking fallback
    }
  );

  const unsubHost = onSnapshot(
    query(collection(db, 'offers'), where('hostId', '==', uid), limit(50)),
    (snap) => {
      hostList = snap.docs.map((d) => d.data() as OfferSubmission);
      emitMerged();
    },
    () => {
      // non-blocking fallback
    }
  );

  return () => {
    unsubOwner();
    unsubHost();
  };
}

export async function saveOfferToFirestore(offer: OfferSubmission): Promise<void> {
  const current = auth.currentUser;
  if (!current) return;
  try {
    await setDoc(doc(db, 'offers', offer.id), {
      ...stripUndefinedDeep(offer),
      ownerId: offer.ownerId || current.uid,
      listingTitle: offer.listingTitle.slice(0, 200),
      buyerName: offer.buyerName.slice(0, 120),
      buyerPhone: offer.buyerPhone.slice(0, 40),
      updatedAt: serverTimestamp(),
    });
  } catch {
    // non-blocking fallback
  }
}

export async function updateOfferStatusInFirestore(
  offerId: string,
  updates: {
    status: OfferSubmission['status'];
    counterAmount?: number;
    partnerNote?: string;
  }
): Promise<void> {
  const current = auth.currentUser;
  if (!current) return;
  try {
    const payload: Record<string, unknown> = {
      status: updates.status,
      updatedAt: serverTimestamp(),
    };
    if (updates.counterAmount !== undefined) {
      payload.counterAmount = Number(updates.counterAmount);
    }
    if (updates.partnerNote !== undefined) {
      payload.partnerNote = updates.partnerNote.slice(0, 500);
    }
    await updateDoc(doc(db, 'offers', offerId), payload);
  } catch {
    // non-blocking fallback
  }
}

// ======================== WALLET & SMART COINS REFERRALS SYNC ========================
export const DEFAULT_REFERRAL_CONFIG_CLIENT: ReferralConfig = {
  rewardMode: 'COINS',
  referrerRewardCoins: 500,
  refereeBonusCoins: 250,
  coinToNairaRate: 1,
  referrerRewardNaira: 500,
  refereeBonusNaira: 250,
  triggerEvent: 'EMAIL_VERIFIED',
  programEnabled: true,
  minAirtimeNaira: 50,
  maxAirtimeNaira: 50000,
};

export function generateDeterministicReferralCodeClient(uid: string): string {
  let hash = 2166136261;
  for (let i = 0; i < uid.length; i++) {
    hash ^= uid.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  const suffix = ((hash >>> 0).toString(36).toUpperCase() + uid.replace(/[^A-Z0-9]/gi, '').toUpperCase()).slice(0, 6);
  return `SA-${suffix.padEnd(6, '7')}`;
}

export async function ensureZeroBalanceWalletInFirestore(
  uid: string,
  referralCode: string,
  displayName: string
): Promise<WalletAccount | null> {
  const current = auth.currentUser;
  if (!current || current.uid !== uid) return null;
  const safeCode = (referralCode || generateDeterministicReferralCodeClient(uid))
    .toUpperCase()
    .replace(/[^A-Z0-9_-]/g, '')
    .slice(0, 24);
  const walletRef = doc(db, 'wallets', uid);
  const codeRef = doc(db, 'referralCodes', safeCode);
  const nowIso = new Date().toISOString();
  const firstName = (displayName || 'Member').trim().split(/\s+/)[0].slice(0, 60) || 'Member';
  try {
    const snap = await getDoc(walletRef);
    let resolvedCode = safeCode;
    let walletResult: WalletAccount;
    if (!snap.exists()) {
      const initial: WalletAccount = {
        uid,
        referralCode: safeCode,
        coinsBalance: 0,
        pendingCoins: 0,
        totalCoinsEarned: 0,
        totalCoinsSpent: 0,
        balanceNaira: 0,
        pendingRewardsNaira: 0,
        totalEarnedNaira: 0,
        totalSpentNaira: 0,
        currency: 'COINS',
        createdAt: nowIso,
      };
      await setDoc(walletRef, {
        ...initial,
        updatedAt: serverTimestamp(),
      });
      walletResult = initial;
    } else {
      const d = snap.data() as Record<string, unknown>;
      resolvedCode = String(d.referralCode || safeCode);
      walletResult = {
        uid: String(d.uid || uid),
        referralCode: resolvedCode,
        coinsBalance: Number(d.coinsBalance || 0),
        pendingCoins: Number(d.pendingCoins || 0),
        totalCoinsEarned: Number(d.totalCoinsEarned || 0),
        totalCoinsSpent: Number(d.totalCoinsSpent || 0),
        balanceNaira: Number(d.balanceNaira || 0),
        pendingRewardsNaira: Number(d.pendingRewardsNaira || 0),
        totalEarnedNaira: Number(d.totalEarnedNaira || 0),
        totalSpentNaira: Number(d.totalSpentNaira || 0),
        currency: d.currency === 'NGN' ? 'NGN' : 'COINS',
        createdAt: typeof d.createdAt === 'string' ? d.createdAt : nowIso,
      };
    }

    const activeCodeRef = doc(db, 'referralCodes', resolvedCode);
    const cSnap = await getDoc(activeCodeRef);
    if (!cSnap.exists()) {
      await setDoc(activeCodeRef, {
        code: resolvedCode,
        ownerUid: uid,
        ownerFirstName: firstName,
        createdAt: nowIso,
        updatedAt: serverTimestamp(),
      });
    }
    return walletResult;
  } catch {
    return null;
  }
}

export function subscribeUserWallet(
  uid: string,
  onWallet: (wallet: WalletAccount) => void
): () => void {
  return onSnapshot(
    doc(db, 'wallets', uid),
    (snap) => {
      if (!snap.exists()) return;
      const d = snap.data() as Record<string, unknown>;
      onWallet({
        uid: String(d.uid || uid),
        referralCode: String(d.referralCode || generateDeterministicReferralCodeClient(uid)),
        coinsBalance: Number(d.coinsBalance || 0),
        pendingCoins: Number(d.pendingCoins || 0),
        totalCoinsEarned: Number(d.totalCoinsEarned || 0),
        totalCoinsSpent: Number(d.totalCoinsSpent || 0),
        balanceNaira: Number(d.balanceNaira || 0),
        pendingRewardsNaira: Number(d.pendingRewardsNaira || 0),
        totalEarnedNaira: Number(d.totalEarnedNaira || 0),
        totalSpentNaira: Number(d.totalSpentNaira || 0),
        currency: d.currency === 'NGN' ? 'NGN' : 'COINS',
        createdAt: typeof d.createdAt === 'string' ? d.createdAt : undefined,
        updatedAt: typeof d.updatedAt === 'string' ? d.updatedAt : undefined,
      });
    },
    () => {
      // non-blocking
    }
  );
}

export function subscribeWalletTransactions(
  uid: string,
  onTransactions: (items: WalletTransaction[]) => void
): () => void {
  const q = query(collection(db, 'walletTransactions'), where('ownerId', '==', uid), limit(60));
  return onSnapshot(
    q,
    (snap) => {
      const items = snap.docs
        .map((d) => d.data() as WalletTransaction)
        .sort((a, b) => String(b.createdAt || '').localeCompare(String(a.createdAt || '')));
      onTransactions(items);
    },
    () => {
      // non-blocking
    }
  );
}

export function subscribeMyReferrals(
  uid: string,
  onReferrals: (items: ReferralRecord[]) => void
): () => void {
  let sent: ReferralRecord[] = [];
  let received: ReferralRecord[] = [];

  const emit = () => {
    const byId = new Map<string, ReferralRecord>();
    for (const item of [...sent, ...received]) {
      byId.set(item.id, item);
    }
    const merged = Array.from(byId.values()).sort((a, b) =>
      String(b.createdAt || '').localeCompare(String(a.createdAt || ''))
    );
    onReferrals(merged);
  };

  const unsubSent = onSnapshot(
    query(collection(db, 'referrals'), where('referrerUid', '==', uid), limit(50)),
    (snap) => {
      sent = snap.docs.map((d) => d.data() as ReferralRecord);
      emit();
    },
    () => {
      // non-blocking
    }
  );

  const unsubSelf = onSnapshot(
    doc(db, 'referrals', uid),
    (snap) => {
      received = snap.exists() ? [snap.data() as ReferralRecord] : [];
      emit();
    },
    () => {
      // non-blocking
    }
  );

  return () => {
    unsubSent();
    unsubSelf();
  };
}

export function subscribeReferralConfig(
  onConfig: (config: ReferralConfig) => void
): () => void {
  return onSnapshot(
    doc(db, 'platformSettings', 'referrals'),
    (snap) => {
      if (!snap.exists()) {
        onConfig({ ...DEFAULT_REFERRAL_CONFIG_CLIENT });
        return;
      }
      const d = snap.data() as Partial<ReferralConfig>;
      onConfig({
        rewardMode: d.rewardMode === 'NGN_VTU' ? 'NGN_VTU' : 'COINS',
        referrerRewardCoins: Number(d.referrerRewardCoins ?? DEFAULT_REFERRAL_CONFIG_CLIENT.referrerRewardCoins),
        refereeBonusCoins: Number(d.refereeBonusCoins ?? DEFAULT_REFERRAL_CONFIG_CLIENT.refereeBonusCoins),
        coinToNairaRate: Number(d.coinToNairaRate ?? DEFAULT_REFERRAL_CONFIG_CLIENT.coinToNairaRate),
        referrerRewardNaira: Number(d.referrerRewardNaira ?? DEFAULT_REFERRAL_CONFIG_CLIENT.referrerRewardNaira),
        refereeBonusNaira: Number(d.refereeBonusNaira ?? DEFAULT_REFERRAL_CONFIG_CLIENT.refereeBonusNaira),
        triggerEvent:
          d.triggerEvent === 'FIRST_VERIFIED_BOOKING' ? 'FIRST_VERIFIED_BOOKING' : 'EMAIL_VERIFIED',
        programEnabled: d.programEnabled !== false,
        minAirtimeNaira: Number(d.minAirtimeNaira ?? DEFAULT_REFERRAL_CONFIG_CLIENT.minAirtimeNaira),
        maxAirtimeNaira: Number(d.maxAirtimeNaira ?? DEFAULT_REFERRAL_CONFIG_CLIENT.maxAirtimeNaira),
      });
    },
    () => {
      // non-blocking
    }
  );
}

export async function fetchReferralConfigFromFirestore(): Promise<ReferralConfig> {
  try {
    const snap = await getDoc(doc(db, 'platformSettings', 'referrals'));
    if (snap.exists()) {
      const d = snap.data() as Partial<ReferralConfig>;
      return {
        rewardMode: d.rewardMode === 'NGN_VTU' ? 'NGN_VTU' : 'COINS',
        referrerRewardCoins: Number(d.referrerRewardCoins ?? DEFAULT_REFERRAL_CONFIG_CLIENT.referrerRewardCoins),
        refereeBonusCoins: Number(d.refereeBonusCoins ?? DEFAULT_REFERRAL_CONFIG_CLIENT.refereeBonusCoins),
        coinToNairaRate: Number(d.coinToNairaRate ?? DEFAULT_REFERRAL_CONFIG_CLIENT.coinToNairaRate),
        referrerRewardNaira: Number(d.referrerRewardNaira ?? DEFAULT_REFERRAL_CONFIG_CLIENT.referrerRewardNaira),
        refereeBonusNaira: Number(d.refereeBonusNaira ?? DEFAULT_REFERRAL_CONFIG_CLIENT.refereeBonusNaira),
        triggerEvent:
          d.triggerEvent === 'FIRST_VERIFIED_BOOKING' ? 'FIRST_VERIFIED_BOOKING' : 'EMAIL_VERIFIED',
        programEnabled: d.programEnabled !== false,
        minAirtimeNaira: Number(d.minAirtimeNaira ?? DEFAULT_REFERRAL_CONFIG_CLIENT.minAirtimeNaira),
        maxAirtimeNaira: Number(d.maxAirtimeNaira ?? DEFAULT_REFERRAL_CONFIG_CLIENT.maxAirtimeNaira),
      };
    }
  } catch {
    // fallback to defaults
  }
  return { ...DEFAULT_REFERRAL_CONFIG_CLIENT };
}

export async function saveReferralConfigInFirestore(
  config: ReferralConfig
): Promise<void> {
  await setDoc(doc(db, 'platformSettings', 'referrals'), {
    rewardMode: config.rewardMode || 'COINS',
    referrerRewardCoins: Math.max(0, Math.round(config.referrerRewardCoins)),
    refereeBonusCoins: Math.max(0, Math.round(config.refereeBonusCoins)),
    coinToNairaRate: Math.max(0.01, Number(config.coinToNairaRate || 1)),
    referrerRewardNaira: Math.max(0, Math.round(config.referrerRewardNaira)),
    refereeBonusNaira: Math.max(0, Math.round(config.refereeBonusNaira)),
    triggerEvent: config.triggerEvent,
    programEnabled: config.programEnabled,
    minAirtimeNaira: config.minAirtimeNaira,
    maxAirtimeNaira: config.maxAirtimeNaira,
    updatedAt: serverTimestamp(),
  });
}

export async function applyReferralCodeClientFallback(
  refereeUid: string,
  refereeFirstName: string,
  rawCode: string,
  config: ReferralConfig,
  isAccountVerifiedNow = false
): Promise<{ record: ReferralRecord; credited: boolean; message: string }> {
  const code = rawCode.trim().toUpperCase().replace(/[^A-Z0-9_-]/g, '');
  const codeSnap = await getDoc(doc(db, 'referralCodes', code));
  if (!codeSnap.exists()) {
    throw new Error('Referral code not found. Please check the code and try again.');
  }
  const codeData = codeSnap.data() as { ownerUid?: string; ownerFirstName?: string };
  const referrerUid = String(codeData?.ownerUid || '');
  const referrerFirstName = String(codeData?.ownerFirstName || 'Member').slice(0, 40);
  if (!referrerUid || referrerUid === refereeUid) {
    throw new Error('You cannot apply your own referral code.');
  }

  const existingRefSnap = await getDoc(doc(db, 'referrals', refereeUid));
  if (existingRefSnap.exists()) {
    const existing = existingRefSnap.data() as ReferralRecord;
    if (existing.status === 'CREDITED') {
      throw new Error('You have already claimed a referral reward on this account.');
    }
    throw new Error('A referral code is already linked to your account.');
  }

  const liveConfig = await fetchReferralConfigFromFirestore();
  const referrerRewardCoins = Math.round(liveConfig.referrerRewardCoins ?? config.referrerRewardCoins ?? 500);
  const refereeBonusCoins = Math.round(liveConfig.refereeBonusCoins ?? config.refereeBonusCoins ?? 250);
  const nowIso = new Date().toISOString();
  const cleanFirstName = (refereeFirstName || 'Member').trim().split(/\s+/)[0].slice(0, 60) || 'Member';

  const shouldSettleNow =
    isAccountVerifiedNow &&
    liveConfig.programEnabled &&
    liveConfig.triggerEvent === 'EMAIL_VERIFIED';

  // Ensure referee has a wallet document before batch increment
  await ensureZeroBalanceWalletInFirestore(
    refereeUid,
    generateDeterministicReferralCodeClient(refereeUid),
    cleanFirstName
  );

  if (shouldSettleNow) {
    const refWalletSnap = await getDoc(doc(db, 'wallets', refereeUid));
    const currentRefCoins = Number(refWalletSnap.data()?.coinsBalance || 0);
    const batch = writeBatch(db);
    const record: ReferralRecord = {
      id: refereeUid,
      referrerUid,
      refereeUid,
      refereeFirstName: cleanFirstName,
      referralCode: code,
      status: 'CREDITED',
      rewardMode: 'COINS',
      referrerRewardCoins,
      refereeBonusCoins,
      referrerRewardNaira: liveConfig.referrerRewardNaira,
      refereeBonusNaira: liveConfig.refereeBonusNaira,
      triggerEvent: liveConfig.triggerEvent,
      creditedAt: nowIso,
      createdAt: nowIso,
    };

    batch.set(doc(db, 'referrals', refereeUid), {
      ...record,
      updatedAt: serverTimestamp(),
    });
    batch.update(doc(db, 'wallets', refereeUid), {
      coinsBalance: increment(refereeBonusCoins),
      totalCoinsEarned: increment(refereeBonusCoins),
      updatedAt: serverTimestamp(),
    });
    batch.update(doc(db, 'wallets', referrerUid), {
      coinsBalance: increment(referrerRewardCoins),
      totalCoinsEarned: increment(referrerRewardCoins),
      updatedAt: serverTimestamp(),
    });
    batch.set(doc(db, 'walletTransactions', `wtx_wel_${refereeUid}`), {
      id: `wtx_wel_${refereeUid}`,
      ownerId: refereeUid,
      type: 'coin_welcome_bonus',
      direction: 'credit',
      currencyUnit: 'COINS',
      coinsAmount: refereeBonusCoins,
      coinsBalanceAfter: currentRefCoins + refereeBonusCoins,
      amountNaira: 0,
      balanceAfterNaira: Number(refWalletSnap.data()?.balanceNaira || 0),
      status: 'COMPLETED',
      reference: `COIN-WEL-${code}`,
      title: `Welcome Bonus (+${refereeBonusCoins.toLocaleString()} Smart Coins)`,
      description: `Joined Smart Assetz using ${referrerFirstName}'s referral code ${code}.`,
      referralId: refereeUid,
      createdAt: nowIso,
      updatedAt: serverTimestamp(),
    });
    batch.set(doc(db, 'walletTransactions', `wtx_ref_${refereeUid}`), {
      id: `wtx_ref_${refereeUid}`,
      ownerId: referrerUid,
      type: 'coin_referral_reward',
      direction: 'credit',
      currencyUnit: 'COINS',
      coinsAmount: referrerRewardCoins,
      amountNaira: 0,
      balanceAfterNaira: 0,
      status: 'COMPLETED',
      reference: `COIN-REF-${code}`,
      title: `Referral Reward (+${referrerRewardCoins.toLocaleString()} Smart Coins)`,
      description: `${cleanFirstName} verified their Smart Assetz account using your invite code.`,
      referralId: refereeUid,
      createdAt: nowIso,
      updatedAt: serverTimestamp(),
    });
    batch.set(doc(db, 'activityFeed', `act_ref_${refereeUid.slice(0, 20)}_${Date.now()}`), {
      id: `act_ref_${refereeUid.slice(0, 20)}_${Date.now()}`,
      ownerId: refereeUid,
      actorFirstName: cleanFirstName,
      actionLabel: `earned +${refereeBonusCoins} Smart Coins & rewarded ${referrerFirstName} (+${referrerRewardCoins})`,
      assetTitle: 'Refer & Earn Smart Coins',
      city: 'Nigeria',
      sector: 'properties',
      eventType: 'referral_coins_earned',
      targetPath: '/wallet',
      createdAt: nowIso,
      updatedAt: serverTimestamp(),
    });

    await batch.commit();
    return {
      record,
      credited: true,
      message: `Success! +${refereeBonusCoins.toLocaleString()} Smart Coins credited to your wallet and +${referrerRewardCoins.toLocaleString()} Smart Coins sent to ${referrerFirstName}.`,
    };
  }

  const pendingRecord: ReferralRecord = {
    id: refereeUid,
    referrerUid,
    refereeUid,
    refereeFirstName: cleanFirstName,
    referralCode: code,
    status: 'PENDING_VERIFICATION',
    rewardMode: 'COINS',
    referrerRewardCoins,
    refereeBonusCoins,
    referrerRewardNaira: liveConfig.referrerRewardNaira,
    refereeBonusNaira: liveConfig.refereeBonusNaira,
    triggerEvent: liveConfig.triggerEvent,
    createdAt: nowIso,
  };
  await setDoc(doc(db, 'referrals', refereeUid), {
    ...pendingRecord,
    updatedAt: serverTimestamp(),
  });
  return {
    record: pendingRecord,
    credited: false,
    message: `Referral code ${code} linked! Verify your email to unlock +${refereeBonusCoins.toLocaleString()} Smart Coins instantly.`,
  };
}

export async function claimPendingReferralCoinsClient(
  refereeUid: string,
  refereeFirstName: string
): Promise<{ credited: boolean; reason?: string; bonusCoins?: number }> {
  const refDocRef = doc(db, 'referrals', refereeUid);
  const snap = await getDoc(refDocRef);
  if (!snap.exists()) return { credited: false, reason: 'NO_REFERRAL' };
  const existing = snap.data() as ReferralRecord;
  if (existing.status !== 'PENDING_VERIFICATION') {
    return { credited: false, reason: existing.status };
  }

  const liveConfig = await fetchReferralConfigFromFirestore();
  if (!liveConfig.programEnabled) return { credited: false, reason: 'PROGRAM_PAUSED' };
  const referrerRewardCoins = Math.round(liveConfig.referrerRewardCoins ?? 500);
  const refereeBonusCoins = Math.round(liveConfig.refereeBonusCoins ?? 250);
  const nowIso = new Date().toISOString();
  const cleanFirstName = (refereeFirstName || existing.refereeFirstName || 'Member')
    .trim()
    .split(/\s+/)[0]
    .slice(0, 60);

  await ensureZeroBalanceWalletInFirestore(
    refereeUid,
    generateDeterministicReferralCodeClient(refereeUid),
    cleanFirstName
  );
  const refWalletSnap = await getDoc(doc(db, 'wallets', refereeUid));
  const currentRefCoins = Number(refWalletSnap.data()?.coinsBalance || 0);

  const batch = writeBatch(db);
  batch.update(refDocRef, {
    status: 'CREDITED',
    rewardMode: 'COINS',
    referrerRewardCoins,
    refereeBonusCoins,
    creditedAt: nowIso,
    updatedAt: serverTimestamp(),
  });
  batch.update(doc(db, 'wallets', refereeUid), {
    coinsBalance: increment(refereeBonusCoins),
    totalCoinsEarned: increment(refereeBonusCoins),
    updatedAt: serverTimestamp(),
  });
  batch.update(doc(db, 'wallets', existing.referrerUid), {
    coinsBalance: increment(referrerRewardCoins),
    totalCoinsEarned: increment(referrerRewardCoins),
    updatedAt: serverTimestamp(),
  });
  batch.set(doc(db, 'walletTransactions', `wtx_wel_${refereeUid}`), {
    id: `wtx_wel_${refereeUid}`,
    ownerId: refereeUid,
    type: 'coin_welcome_bonus',
    direction: 'credit',
    currencyUnit: 'COINS',
    coinsAmount: refereeBonusCoins,
    coinsBalanceAfter: currentRefCoins + refereeBonusCoins,
    amountNaira: 0,
    balanceAfterNaira: Number(refWalletSnap.data()?.balanceNaira || 0),
    status: 'COMPLETED',
    reference: `COIN-WEL-${existing.referralCode}`,
    title: `Welcome Bonus (+${refereeBonusCoins.toLocaleString()} Smart Coins)`,
    description: `Email verified! Welcome Smart Coins unlocked from invite code ${existing.referralCode}.`,
    referralId: refereeUid,
    createdAt: nowIso,
    updatedAt: serverTimestamp(),
  });
  batch.set(doc(db, 'walletTransactions', `wtx_ref_${refereeUid}`), {
    id: `wtx_ref_${refereeUid}`,
    ownerId: existing.referrerUid,
    type: 'coin_referral_reward',
    direction: 'credit',
    currencyUnit: 'COINS',
    coinsAmount: referrerRewardCoins,
    amountNaira: 0,
    balanceAfterNaira: 0,
    status: 'COMPLETED',
    reference: `COIN-REF-${existing.referralCode}`,
    title: `Referral Reward (+${referrerRewardCoins.toLocaleString()} Smart Coins)`,
    description: `${cleanFirstName} verified their Smart Assetz account using your referral code.`,
    referralId: refereeUid,
    createdAt: nowIso,
    updatedAt: serverTimestamp(),
  });
  const actId = `act_ref_${refereeUid.slice(0, 20)}_${Date.now()}`;
  batch.set(doc(db, 'activityFeed', actId), {
    id: actId,
    ownerId: refereeUid,
    actorFirstName: cleanFirstName,
    actionLabel: `unlocked +${refereeBonusCoins} Smart Coins via Refer & Earn`,
    assetTitle: 'Smart Coins Rewards',
    city: 'Nigeria',
    sector: 'properties',
    eventType: 'referral_coins_earned',
    targetPath: '/wallet',
    createdAt: nowIso,
    updatedAt: serverTimestamp(),
  });

  await batch.commit();
  return { credited: true, bonusCoins: refereeBonusCoins };
}

export async function adminCreditReferralCoinsClient(
  refereeUid: string
): Promise<{ credited: boolean; reason?: string }> {
  const refDocRef = doc(db, 'referrals', refereeUid);
  const snap = await getDoc(refDocRef);
  if (!snap.exists()) throw new Error('Referral record not found.');
  const existing = snap.data() as ReferralRecord;
  if (existing.status === 'CREDITED') return { credited: false, reason: 'ALREADY_CREDITED' };

  const liveConfig = await fetchReferralConfigFromFirestore();
  const referrerRewardCoins = Math.round(existing.referrerRewardCoins ?? liveConfig.referrerRewardCoins ?? 500);
  const refereeBonusCoins = Math.round(existing.refereeBonusCoins ?? liveConfig.refereeBonusCoins ?? 250);
  const nowIso = new Date().toISOString();

  const [refWalletSnap, ownerWalletSnap] = await Promise.all([
    getDoc(doc(db, 'wallets', refereeUid)),
    getDoc(doc(db, 'wallets', existing.referrerUid)),
  ]);

  const batch = writeBatch(db);
  batch.update(refDocRef, {
    status: 'CREDITED',
    rewardMode: 'COINS',
    referrerRewardCoins,
    refereeBonusCoins,
    creditedAt: nowIso,
    updatedAt: serverTimestamp(),
  });

  if (refWalletSnap.exists()) {
    batch.update(doc(db, 'wallets', refereeUid), {
      coinsBalance: increment(refereeBonusCoins),
      totalCoinsEarned: increment(refereeBonusCoins),
      updatedAt: serverTimestamp(),
    });
  } else {
    batch.set(doc(db, 'wallets', refereeUid), {
      uid: refereeUid,
      referralCode: generateDeterministicReferralCodeClient(refereeUid),
      coinsBalance: refereeBonusCoins,
      pendingCoins: 0,
      totalCoinsEarned: refereeBonusCoins,
      totalCoinsSpent: 0,
      balanceNaira: 0,
      pendingRewardsNaira: 0,
      totalEarnedNaira: 0,
      totalSpentNaira: 0,
      currency: 'COINS',
      createdAt: nowIso,
      updatedAt: serverTimestamp(),
    });
  }

  if (ownerWalletSnap.exists()) {
    batch.update(doc(db, 'wallets', existing.referrerUid), {
      coinsBalance: increment(referrerRewardCoins),
      totalCoinsEarned: increment(referrerRewardCoins),
      updatedAt: serverTimestamp(),
    });
  } else {
    batch.set(doc(db, 'wallets', existing.referrerUid), {
      uid: existing.referrerUid,
      referralCode: existing.referralCode,
      coinsBalance: referrerRewardCoins,
      pendingCoins: 0,
      totalCoinsEarned: referrerRewardCoins,
      totalCoinsSpent: 0,
      balanceNaira: 0,
      pendingRewardsNaira: 0,
      totalEarnedNaira: 0,
      totalSpentNaira: 0,
      currency: 'COINS',
      createdAt: nowIso,
      updatedAt: serverTimestamp(),
    });
  }

  batch.set(doc(db, 'walletTransactions', `wtx_wel_${refereeUid}`), {
    id: `wtx_wel_${refereeUid}`,
    ownerId: refereeUid,
    type: 'coin_welcome_bonus',
    direction: 'credit',
    currencyUnit: 'COINS',
    coinsAmount: refereeBonusCoins,
    coinsBalanceAfter: Number(refWalletSnap.data()?.coinsBalance || 0) + refereeBonusCoins,
    amountNaira: 0,
    balanceAfterNaira: Number(refWalletSnap.data()?.balanceNaira || 0),
    status: 'COMPLETED',
    reference: `COIN-WEL-${existing.referralCode}`,
    title: `Admin Approved Welcome Bonus (+${refereeBonusCoins.toLocaleString()} Coins)`,
    description: `Approved referral bonus for code ${existing.referralCode}.`,
    referralId: refereeUid,
    createdAt: nowIso,
    updatedAt: serverTimestamp(),
  });
  batch.set(doc(db, 'walletTransactions', `wtx_ref_${refereeUid}`), {
    id: `wtx_ref_${refereeUid}`,
    ownerId: existing.referrerUid,
    type: 'coin_referral_reward',
    direction: 'credit',
    currencyUnit: 'COINS',
    coinsAmount: referrerRewardCoins,
    coinsBalanceAfter: Number(ownerWalletSnap.data()?.coinsBalance || 0) + referrerRewardCoins,
    amountNaira: 0,
    balanceAfterNaira: Number(ownerWalletSnap.data()?.balanceNaira || 0),
    status: 'COMPLETED',
    reference: `COIN-REF-${existing.referralCode}`,
    title: `Admin Approved Referral (+${referrerRewardCoins.toLocaleString()} Coins)`,
    description: `Referral reward credited for inviting ${existing.refereeFirstName}.`,
    referralId: refereeUid,
    createdAt: nowIso,
    updatedAt: serverTimestamp(),
  });

  await batch.commit();
  return { credited: true };
}

export async function adminAdjustUserCoinsInFirestore(
  targetUid: string,
  deltaCoins: number,
  reason: string
): Promise<{ newCoinsBalance: number }> {
  const rounded = Math.round(deltaCoins);
  if (!Number.isFinite(rounded) || rounded === 0) {
    throw new Error('Enter a non-zero Smart Coins adjustment amount.');
  }
  const walletRef = doc(db, 'wallets', targetUid);
  const nowIso = new Date().toISOString();
  const txId = `wtx_adm_${Date.now()}_${Math.floor(Math.random() * 900 + 100)}`;

  const snap = await getDoc(walletRef);
  const currentCoins = Number(snap.data()?.coinsBalance || 0);
  const currentEarned = Number(snap.data()?.totalCoinsEarned || 0);
  const currentSpent = Number(snap.data()?.totalCoinsSpent || 0);
  const nextCoins = Math.max(0, currentCoins + rounded);

  const batch = writeBatch(db);
  if (snap.exists()) {
    batch.update(walletRef, {
      coinsBalance: nextCoins,
      totalCoinsEarned: rounded > 0 ? currentEarned + rounded : currentEarned,
      totalCoinsSpent: rounded < 0 ? currentSpent + Math.abs(rounded) : currentSpent,
      updatedAt: serverTimestamp(),
    });
  } else {
    batch.set(walletRef, {
      uid: targetUid,
      referralCode: generateDeterministicReferralCodeClient(targetUid),
      coinsBalance: nextCoins,
      pendingCoins: 0,
      totalCoinsEarned: rounded > 0 ? rounded : 0,
      totalCoinsSpent: 0,
      balanceNaira: 0,
      pendingRewardsNaira: 0,
      totalEarnedNaira: 0,
      totalSpentNaira: 0,
      currency: 'COINS',
      createdAt: nowIso,
      updatedAt: serverTimestamp(),
    });
  }

  batch.set(doc(db, 'walletTransactions', txId), {
    id: txId,
    ownerId: targetUid,
    type: 'coin_admin_adjustment',
    direction: rounded > 0 ? 'credit' : 'debit',
    currencyUnit: 'COINS',
    coinsAmount: Math.abs(rounded),
    coinsBalanceAfter: nextCoins,
    amountNaira: 0,
    balanceAfterNaira: Number(snap.data()?.balanceNaira || 0),
    status: 'COMPLETED',
    reference: `ADM-COIN-${Date.now().toString().slice(-6)}`,
    title:
      rounded > 0
        ? `Admin Bonus (+${rounded.toLocaleString()} Smart Coins)`
        : `Admin Adjustment (-${Math.abs(rounded).toLocaleString()} Smart Coins)`,
    description: (reason || 'Super Admin Smart Coins balance adjustment').slice(0, 280),
    createdAt: nowIso,
    updatedAt: serverTimestamp(),
  });

  await batch.commit();
  return { newCoinsBalance: nextCoins };
}

export async function fetchAllReferralsAndTransactionsForAdmin(): Promise<{
  referrals: ReferralRecord[];
  transactions: WalletTransaction[];
  wallets: WalletAccount[];
}> {
  const [refSnap, txSnap, walletSnap] = await Promise.all([
    getDocs(query(collection(db, 'referrals'), limit(100))),
    getDocs(query(collection(db, 'walletTransactions'), limit(100))),
    getDocs(query(collection(db, 'wallets'), limit(100))),
  ]);
  return {
    referrals: refSnap.docs
      .map((d) => d.data() as ReferralRecord)
      .sort((a, b) => String(b.createdAt || '').localeCompare(String(a.createdAt || ''))),
    transactions: txSnap.docs
      .map((d) => d.data() as WalletTransaction)
      .sort((a, b) => String(b.createdAt || '').localeCompare(String(a.createdAt || ''))),
    wallets: walletSnap.docs.map((d) => {
      const data = d.data() as Record<string, unknown>;
      return {
        uid: String(data.uid || d.id),
        referralCode: String(data.referralCode || ''),
        coinsBalance: Number(data.coinsBalance || 0),
        pendingCoins: Number(data.pendingCoins || 0),
        totalCoinsEarned: Number(data.totalCoinsEarned || 0),
        totalCoinsSpent: Number(data.totalCoinsSpent || 0),
        balanceNaira: Number(data.balanceNaira || 0),
        pendingRewardsNaira: Number(data.pendingRewardsNaira || 0),
        totalEarnedNaira: Number(data.totalEarnedNaira || 0),
        totalSpentNaira: Number(data.totalSpentNaira || 0),
        currency: data.currency === 'NGN' ? 'NGN' : 'COINS',
        createdAt: typeof data.createdAt === 'string' ? data.createdAt : undefined,
      };
    }),
  };
}

// ======================== STAKEHOLDER PORTALS & SMART RIDE SYNC ========================
export function subscribeUserLeases(
  uid: string,
  adminMode: boolean,
  onLeases: (items: TenancyLeaseRecord[]) => void
): () => void {
  if (adminMode) {
    return onSnapshot(
      query(collection(db, 'leases'), limit(100)),
      (snap) => {
        const list = snap.docs
          .map((d) => d.data() as TenancyLeaseRecord)
          .sort((a, b) => String(b.createdAt || '').localeCompare(String(a.createdAt || '')));
        onLeases(list);
      },
      () => {
        // non-blocking
      }
    );
  }

  let ownerList: TenancyLeaseRecord[] = [];
  let landlordList: TenancyLeaseRecord[] = [];
  let tenantList: TenancyLeaseRecord[] = [];

  const emitMerged = () => {
    const byId = new Map<string, TenancyLeaseRecord>();
    for (const item of [...ownerList, ...landlordList, ...tenantList]) {
      byId.set(item.id, item);
    }
    const merged = Array.from(byId.values()).sort((a, b) =>
      String(b.createdAt || '').localeCompare(String(a.createdAt || ''))
    );
    onLeases(merged);
  };

  const unsubOwner = onSnapshot(
    query(collection(db, 'leases'), where('ownerId', '==', uid), limit(60)),
    (snap) => {
      ownerList = snap.docs.map((d) => d.data() as TenancyLeaseRecord);
      emitMerged();
    },
    () => {}
  );
  const unsubLandlord = onSnapshot(
    query(collection(db, 'leases'), where('landlordUid', '==', uid), limit(60)),
    (snap) => {
      landlordList = snap.docs.map((d) => d.data() as TenancyLeaseRecord);
      emitMerged();
    },
    () => {}
  );
  const unsubTenant = onSnapshot(
    query(collection(db, 'leases'), where('tenantUid', '==', uid), limit(60)),
    (snap) => {
      tenantList = snap.docs.map((d) => d.data() as TenancyLeaseRecord);
      emitMerged();
    },
    () => {}
  );

  return () => {
    unsubOwner();
    unsubLandlord();
    unsubTenant();
  };
}

export async function saveLeaseToFirestore(lease: TenancyLeaseRecord): Promise<void> {
  const current = auth.currentUser;
  if (!current) return;
  const payload: Record<string, unknown> = {
    id: lease.id,
    ownerId: lease.ownerId || current.uid,
    listingId: lease.listingId,
    listingTitle: (lease.listingTitle || 'Property Lease').slice(0, 200),
    city: String(lease.city || 'Lagos').slice(0, 60),
    neighbourhood: (lease.neighbourhood || 'Verified Estate').slice(0, 120),
    tenantName: (lease.tenantName || 'Tenant').slice(0, 120),
    tenantPhone: (lease.tenantPhone || '+2348000000000').slice(0, 40),
    landlordName: (lease.landlordName || 'Landlord').slice(0, 120),
    annualRent: Math.max(0, Number(lease.annualRent) || 0),
    cautionDeposit: Math.max(0, Number(lease.cautionDeposit) || 0),
    serviceCharge: Math.max(0, Number(lease.serviceCharge) || 0),
    nextDueDate: (lease.nextDueDate || new Date().toISOString().slice(0, 10)).slice(0, 32),
    leaseEndDate: (lease.leaseEndDate || new Date().toISOString().slice(0, 10)).slice(0, 32),
    paymentStatus: lease.paymentStatus,
    renewalStatus: lease.renewalStatus,
    createdAt: (lease.createdAt || new Date().toISOString().slice(0, 10)).slice(0, 64),
    updatedAt: serverTimestamp(),
  };
  if (lease.landlordUid) payload.landlordUid = lease.landlordUid;
  if (lease.tenantUid) payload.tenantUid = lease.tenantUid;
  try {
    await setDoc(doc(db, 'leases', lease.id), payload);
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, `leases/${lease.id}`);
  }
}

export async function updateLeaseInFirestore(
  leaseId: string,
  updates: Partial<Pick<TenancyLeaseRecord, 'paymentStatus' | 'renewalStatus' | 'nextDueDate' | 'leaseEndDate'>>
): Promise<void> {
  const current = auth.currentUser;
  if (!current) return;
  try {
    await updateDoc(doc(db, 'leases', leaseId), {
      ...stripUndefinedDeep(updates),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `leases/${leaseId}`);
  }
}

export function subscribeUserMaintenanceTickets(
  uid: string,
  adminMode: boolean,
  onTickets: (items: MaintenanceTicket[]) => void
): () => void {
  if (adminMode) {
    return onSnapshot(
      query(collection(db, 'maintenanceTickets'), limit(100)),
      (snap) => {
        const list = snap.docs
          .map((d) => d.data() as MaintenanceTicket)
          .sort((a, b) => String(b.createdAt || '').localeCompare(String(a.createdAt || '')));
        onTickets(list);
      },
      () => {}
    );
  }

  let ownerList: MaintenanceTicket[] = [];
  let hostList: MaintenanceTicket[] = [];

  const emitMerged = () => {
    const byId = new Map<string, MaintenanceTicket>();
    for (const item of [...ownerList, ...hostList]) {
      byId.set(item.id, item);
    }
    const merged = Array.from(byId.values()).sort((a, b) =>
      String(b.createdAt || '').localeCompare(String(a.createdAt || ''))
    );
    onTickets(merged);
  };

  const unsubOwner = onSnapshot(
    query(collection(db, 'maintenanceTickets'), where('ownerId', '==', uid), limit(60)),
    (snap) => {
      ownerList = snap.docs.map((d) => d.data() as MaintenanceTicket);
      emitMerged();
    },
    () => {}
  );
  const unsubHost = onSnapshot(
    query(collection(db, 'maintenanceTickets'), where('hostId', '==', uid), limit(60)),
    (snap) => {
      hostList = snap.docs.map((d) => d.data() as MaintenanceTicket);
      emitMerged();
    },
    () => {}
  );

  return () => {
    unsubOwner();
    unsubHost();
  };
}

export async function saveMaintenanceTicketToFirestore(
  ticket: MaintenanceTicket
): Promise<void> {
  const current = auth.currentUser;
  if (!current) return;
  const payload: Record<string, unknown> = {
    id: ticket.id,
    ownerId: ticket.ownerId || current.uid,
    listingId: ticket.listingId,
    listingTitle: (ticket.listingTitle || 'Property').slice(0, 200),
    reportedBy: (ticket.reportedBy || 'Tenant').slice(0, 120),
    category: ticket.category,
    issueTitle: (ticket.issueTitle || 'Facility issue').slice(0, 240),
    priority: ticket.priority,
    status: ticket.status,
    estimatedCostNaira: Math.max(0, Number(ticket.estimatedCostNaira) || 0),
    createdAt: (ticket.createdAt || new Date().toISOString().slice(0, 10)).slice(0, 64),
    updatedAt: serverTimestamp(),
  };
  if (ticket.hostId) payload.hostId = ticket.hostId;
  try {
    await setDoc(doc(db, 'maintenanceTickets', ticket.id), payload);
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, `maintenanceTickets/${ticket.id}`);
  }
}

export async function updateMaintenanceTicketStatusInFirestore(
  ticketId: string,
  status: MaintenanceTicket['status']
): Promise<void> {
  const current = auth.currentUser;
  if (!current) return;
  try {
    await updateDoc(doc(db, 'maintenanceTickets', ticketId), {
      status,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `maintenanceTickets/${ticketId}`);
  }
}

export function subscribeUserAgentLeads(
  uid: string,
  adminMode: boolean,
  onLeads: (items: AgentPipelineLead[]) => void
): () => void {
  if (adminMode) {
    return onSnapshot(
      query(collection(db, 'agentLeads'), limit(100)),
      (snap) => {
        const list = snap.docs
          .map((d) => d.data() as AgentPipelineLead)
          .sort((a, b) => String(b.createdAt || '').localeCompare(String(a.createdAt || '')));
        onLeads(list);
      },
      () => {}
    );
  }

  let ownerList: AgentPipelineLead[] = [];
  let hostList: AgentPipelineLead[] = [];

  const emitMerged = () => {
    const byId = new Map<string, AgentPipelineLead>();
    for (const item of [...ownerList, ...hostList]) {
      byId.set(item.id, item);
    }
    const merged = Array.from(byId.values()).sort((a, b) =>
      String(b.createdAt || '').localeCompare(String(a.createdAt || ''))
    );
    onLeads(merged);
  };

  const unsubOwner = onSnapshot(
    query(collection(db, 'agentLeads'), where('ownerId', '==', uid), limit(60)),
    (snap) => {
      ownerList = snap.docs.map((d) => d.data() as AgentPipelineLead);
      emitMerged();
    },
    () => {}
  );
  const unsubHost = onSnapshot(
    query(collection(db, 'agentLeads'), where('hostId', '==', uid), limit(60)),
    (snap) => {
      hostList = snap.docs.map((d) => d.data() as AgentPipelineLead);
      emitMerged();
    },
    () => {}
  );

  return () => {
    unsubOwner();
    unsubHost();
  };
}

export async function saveAgentLeadToFirestore(lead: AgentPipelineLead): Promise<void> {
  const current = auth.currentUser;
  if (!current) return;
  const payload: Record<string, unknown> = {
    id: lead.id,
    ownerId: lead.ownerId || current.uid,
    clientName: (lead.clientName || 'Client').slice(0, 120),
    clientPhone: (lead.clientPhone || '+2348000000000').slice(0, 40),
    listingId: lead.listingId,
    listingTitle: (lead.listingTitle || 'Property').slice(0, 200),
    sector: lead.sector,
    city: String(lead.city || 'Lagos').slice(0, 60),
    dealType: lead.dealType,
    dealValue: Math.max(0, Number(lead.dealValue) || 0),
    commissionPct: Math.min(50, Math.max(0, Number(lead.commissionPct) || 5)),
    stage: lead.stage,
    createdAt: (lead.createdAt || new Date().toISOString().slice(0, 10)).slice(0, 64),
    updatedAt: serverTimestamp(),
  };
  if (lead.hostId) payload.hostId = lead.hostId;
  try {
    await setDoc(doc(db, 'agentLeads', lead.id), payload);
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, `agentLeads/${lead.id}`);
  }
}

export async function updateAgentLeadInFirestore(
  leadId: string,
  updates: Partial<Pick<AgentPipelineLead, 'stage' | 'dealValue'>>
): Promise<void> {
  const current = auth.currentUser;
  if (!current) return;
  try {
    await updateDoc(doc(db, 'agentLeads', leadId), {
      ...stripUndefinedDeep(updates),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `agentLeads/${leadId}`);
  }
}

export function subscribeUserSmartRides(
  uid: string,
  adminMode: boolean,
  onRides: (items: SmartRideBooking[]) => void
): () => void {
  const q = adminMode
    ? query(collection(db, 'smartRides'), limit(100))
    : query(collection(db, 'smartRides'), where('ownerId', '==', uid), limit(60));
  return onSnapshot(
    q,
    (snap) => {
      const list = snap.docs
        .map((d) => d.data() as SmartRideBooking)
        .sort((a, b) => String(b.createdAt || '').localeCompare(String(a.createdAt || '')));
      onRides(list);
    },
    () => {}
  );
}

export async function saveSmartRideToFirestore(ride: SmartRideBooking): Promise<void> {
  const current = auth.currentUser;
  if (!current) return;
  const payload: Record<string, unknown> = {
    id: ride.id,
    ownerId: ride.ownerId || current.uid,
    reference: (ride.reference || `SA-RIDE-${Date.now().toString().slice(-6)}`).slice(0, 64),
    passengerName: (ride.passengerName || 'Guest').slice(0, 120),
    passengerPhone: (ride.passengerPhone || '+2348000000000').slice(0, 40),
    city: String(ride.city || 'Lagos').slice(0, 60),
    pickupAddress: (ride.pickupAddress || 'City Hub').slice(0, 240),
    dropoffDestination: (ride.dropoffDestination || 'Inspection Location').slice(0, 240),
    vehicleClass: ride.vehicleClass,
    pickupDate: (ride.pickupDate || new Date().toISOString().slice(0, 10)).slice(0, 16),
    pickupTime: (ride.pickupTime || '10:00').slice(0, 16),
    estimatedFareNaira: Math.max(0, Number(ride.estimatedFareNaira) || 0),
    status: ride.status,
    createdAt: (ride.createdAt || new Date().toISOString()).slice(0, 64),
    updatedAt: serverTimestamp(),
  };
  if (ride.notes && ride.notes.trim()) {
    payload.notes = ride.notes.trim().slice(0, 400);
  }
  try {
    await setDoc(doc(db, 'smartRides', ride.id), payload);
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, `smartRides/${ride.id}`);
  }
}

export async function updateSmartRideStatusInFirestore(
  rideId: string,
  status: SmartRideBooking['status']
): Promise<void> {
  const current = auth.currentUser;
  if (!current) return;
  try {
    await updateDoc(doc(db, 'smartRides', rideId), {
      status,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `smartRides/${rideId}`);
  }
}

