import React, { createContext, useContext, useEffect, useState, useCallback, useMemo, useRef } from 'react';
import {
  browserLocalPersistence,
  browserSessionPersistence,
  createUserWithEmailAndPassword,
  deleteUser,
  EmailAuthProvider,
  GoogleAuthProvider,
  onAuthStateChanged,
  reauthenticateWithCredential,
  reauthenticateWithPopup,
  sendEmailVerification,
  sendPasswordResetEmail,
  setPersistence,
  signInWithEmailAndPassword,
  signInWithPopup,
  updatePassword,
  updateProfile,
  User,
} from 'firebase/auth';
import {
  AccountKycVerificationStatus,
  ActivityFeedEvent,
  AgentPipelineLead,
  AppNotificationItem,
  Booking,
  ChatMessage,
  ChatThread,
  CityName,
  CurrencyRatesState,
  HotelRoomCategory,
  ImageCategoryTag,
  InspectionRequest,
  Listing,
  ListingImageSubmission,
  LocationRegistryEntry,
  MaintenanceTicket,
  NotificationCategory,
  NotificationPreferences,
  OfferSubmission,
  PartnerProfile,
  PartnerRole,
  PartnerSubscriptionTier,
  PromoBadgeLabel,
  PromoBoostRequest,
  PropertyAvailabilityStatus,
  SectorCommissionConfig,
  SectorType,
  SmartRideBooking,
  SmartRideVehicleClass,
  MobileNetworkCode,
  ReferralConfig,
  ReferralRecord,
  StaffPermission,
  StayDurationUnit,
  SubscriptionStatus,
  SupportedCurrency,
  SuspiciousReport,
  SystemUserRole,
  TenancyLeaseRecord,
  TitleDocument,
  UserAccount,
  UserIntent,
  UserProfileDoc,
  VerificationDocument,
  VerificationStatus,
  VtuCatalogResponse,
  VtuServiceType,
  WalletAccount,
  WalletTransaction,
} from '../types/marketplace';
import { INITIAL_LISTINGS } from '../data/listings';
import {
  INITIAL_COMMISSION_CONFIGS,
  INITIAL_LOCATION_REGISTRY,
  INITIAL_STAFF_PERMISSIONS,
} from '../data/partnerMockData';
import {
  appleProvider,
  auth,
  facebookProvider,
  getAuthBearerHeaders,
  googleProvider,
  googleWorkspaceProvider,
} from '../services/firebase';
import {
  googleSignOut,
  setCachedWorkspaceToken,
} from '../services/googleWorkspace';
import {
  clearRememberedAccount,
  enrollDeviceBiometric,
  getRememberedAccount,
  RememberedDeviceAccount,
  saveRememberedAccount,
  unlockWithDeviceBiometric,
} from '../utils/biometrics';
import { safeReadJson } from '../utils/http';
import {
  ADMIN_EMAIL,
  adminUpdateUserInFirestore,
  checkUserHasBlockingBookingsOrPayouts,
  createAppNotificationInFirestore,
  createOrUpdateChatThreadInFirestore,
  createShortletBookingTransaction,
  deleteListingInFirestore,
  deleteUserProfileDocInFirestore,
  ensureUserProfileDoc,
  fetchUserProfileDoc,
  isFirebaseAdminUser,
  markNotificationReadInFirestore,
  publishActivityEventInFirestore,
  reviewPromoBoostInFirestore,
  saveAgentLeadToFirestore,
  saveBookingToFirestore,
  saveImageSubmissionToFirestore,
  saveInspectionToFirestore,
  saveLeaseToFirestore,
  saveListingToFirestore,
  saveMaintenanceTicketToFirestore,
  saveOfferToFirestore,
  savePartnerProfileToFirestore,
  savePromoBoostInFirestore,
  saveSmartRideToFirestore,
  saveVerificationDocToFirestore,
  sectorToCategory,
  seedInitialListingsIfAdmin,
  sendChatMessageInFirestore,
  subscribeActivityFeed,
  subscribeAllUsersForAdmin,
  subscribeApprovedPromoBoosts,
  subscribeHostBookings,
  subscribeThreadMessages,
  subscribeUserAgentLeads,
  subscribeUserChatThreads,
  adminAdjustUserCoinsInFirestore,
  adminCreditReferralCoinsClient,
  applyReferralCodeClientFallback,
  claimPendingReferralCoinsClient,
  DEFAULT_REFERRAL_CONFIG_CLIENT,
  deleteActivityEventInFirestore,
  ensureZeroBalanceWalletInFirestore,
  fetchReferralConfigFromFirestore,
  generateDeterministicReferralCodeClient,
  saveReferralConfigInFirestore,
  saveUserSavedIdsInFirestore,
  subscribeMyReferrals,
  subscribeReferralConfig,
  subscribeUserInspections,
  subscribeUserLeases,
  subscribeUserMaintenanceTickets,
  subscribeUserNotifications,
  subscribeUserOffers,
  subscribeUserPrivateSavedIds,
  subscribeUserSmartRides,
  subscribeUserWallet,
  subscribeVerifiedListings,
  subscribeWalletTransactions,
  subscribeWorkspaceCollections,
  subscribeWorkspacePromoBoosts,
  syncUserVerificationFlags,
  updateAgentLeadInFirestore,
  updateBookingStatusInFirestore,
  updateImageSubmissionInFirestore,
  updateInspectionStatusInFirestore,
  updateLeaseInFirestore,
  updateListingInFirestore,
  updateMaintenanceTicketStatusInFirestore,
  updateOfferStatusInFirestore,
  updateSmartRideStatusInFirestore,
  updateUserPartnerOnboardingInFirestore,
  updateVerificationDocStatusInFirestore,
  verificationToWorkflowStatus,
  verifyListingInFirestore,
} from '../services/firestoreSync';
import {
  checkPushSupportAndStatus,
  registerWebPushNotifications,
  showLocalBrowserNotification,
  subscribeForegroundPushMessages,
  unregisterWebPushNotifications,
} from '../services/messaging';
import {
  DEFAULT_NGN_FX_RATES,
  formatConvertedFromNaira,
} from '../utils/marketplace';

interface ToastState {
  id: number;
  message: string;
  tone: 'success' | 'info' | 'error';
}

export const ROLE_TO_ROUTE: Record<PartnerRole, string> = {
  'Land Manager': '/land-manager',
  'Property Manager': '/property-manager',
  'Hostel Manager': '/hostel-manager',
  'Shortlet Host': '/shortlet-host',
  'Hotel Admin': '/hotel-admin',
  Tenants: '/tenant-portal',
  'Landlord / Landlady': '/landlord-portal',
  Agent: '/agent-portal',
  Seller: '/seller-portal',
  Students: '/student-portal',
  'AYSMART Super Admin': '/admin',
};

export function partnerRoleToSystemRole(role: PartnerRole): SystemUserRole {
  switch (role) {
    case 'AYSMART Super Admin':
      return 'ADMIN';
    case 'Tenants':
      return 'TENANT';
    case 'Landlord / Landlady':
      return 'LANDLORD';
    case 'Agent':
      return 'AGENT';
    case 'Seller':
      return 'SELLER';
    case 'Students':
      return 'STUDENT';
    default:
      return 'PARTNER';
  }
}

export function intentToPartnerRole(intent: UserIntent): PartnerRole {
  switch (intent) {
    case 'Landlord / Landlady':
      return 'Landlord / Landlady';
    case 'Agent':
      return 'Agent';
    case 'Seller':
      return 'Seller';
    case 'Shortlet Host':
      return 'Shortlet Host';
    case 'Hotel Admin':
      return 'Hotel Admin';
    case 'Student':
      return 'Students';
    case 'Traveller':
    default:
      return 'Tenants';
  }
}

export function intentToSystemRole(intent: UserIntent): SystemUserRole {
  switch (intent) {
    case 'Landlord / Landlady':
      return 'LANDLORD';
    case 'Agent':
      return 'AGENT';
    case 'Seller':
      return 'SELLER';
    case 'Shortlet Host':
    case 'Hotel Admin':
      return 'PARTNER';
    case 'Student':
      return 'STUDENT';
    case 'Traveller':
      return 'TRAVELLER';
    default:
      return 'TENANT';
  }
}

export function intentToDefaultCategories(intent: UserIntent): SectorType[] {
  switch (intent) {
    case 'Shortlet Host':
      return ['shortlets'];
    case 'Hotel Admin':
      return ['hotels'];
    case 'Student':
      return ['hostels'];
    case 'Landlord / Landlady':
    case 'Agent':
    case 'Seller':
      return ['properties', 'land'];
    default:
      return [];
  }
}

export function roleAndPortalToIntent(
  role: SystemUserRole,
  preferredPortalRole?: PartnerRole,
  fallbackIntent: UserIntent = 'Buyer/Tenant'
): UserIntent {
  if (role === 'LANDLORD' || preferredPortalRole === 'Landlord / Landlady') {
    return 'Landlord / Landlady';
  }
  if (role === 'AGENT' || preferredPortalRole === 'Agent') return 'Agent';
  if (role === 'SELLER' || preferredPortalRole === 'Seller') return 'Seller';
  if (preferredPortalRole === 'Shortlet Host') return 'Shortlet Host';
  if (preferredPortalRole === 'Hotel Admin') return 'Hotel Admin';
  if (role === 'STUDENT' || preferredPortalRole === 'Students') return 'Student';
  if (role === 'TRAVELLER') return 'Traveller';
  if (role === 'PARTNER') {
    if (preferredPortalRole === 'Land Manager' || preferredPortalRole === 'Property Manager') {
      return 'Agent';
    }
    return 'Shortlet Host';
  }
  if (role === 'TENANT') return 'Buyer/Tenant';
  return fallbackIntent;
}

export function isPartnerAccountRole(role: SystemUserRole): boolean {
  return role === 'PARTNER' || role === 'LANDLORD' || role === 'AGENT' || role === 'SELLER';
}

export function isListingApprovedPublic(listing: Listing): boolean {
  if (listing.status) {
    return listing.status === 'APPROVED';
  }
  return listing.verificationStatus === 'verified';
}

interface MarketplaceContextValue {
  currentPath: string;
  navigate: (path: string) => void;
  theme: 'light' | 'dark';
  toggleTheme: () => void;
  // Role & Workspace Mode
  activeRole: PartnerRole;
  setActiveRole: (role: PartnerRole, navigateToSuite?: boolean) => void;
  isCreateListingOpen: boolean;
  openCreateListingModal: (defaultSector?: SectorType) => void;
  closeCreateListingModal: () => void;
  createListingDefaultSector: SectorType;
  // Listings & Sector Operational Mutators
  listings: Listing[];
  createListing: (
    listing: Listing,
    queuedImages?: {
      imageUrl: string;
      fileName: string;
      categoryTag: ImageCategoryTag;
      caption: string;
    }[]
  ) => Promise<boolean>;
  updateListing: (listingId: string, updates: Partial<Listing>) => Promise<boolean>;
  deleteListing: (listingId: string) => Promise<boolean>;
  clearDemoListings: () => Promise<number>;
  updateListingVerification: (
    listingId: string,
    status: VerificationStatus,
    note?: string
  ) => void;
  addLandDocument: (
    listingId: string,
    docType: TitleDocument,
    fileName: string,
    referenceCode: string
  ) => void;
  updateLandDetails: (
    listingId: string,
    updates: { price?: number; plotsCount?: number; negotiable?: boolean }
  ) => void;
  updatePropertyAvailability: (
    listingId: string,
    availabilityStatus: PropertyAvailabilityStatus
  ) => void;
  updatePropertyFees: (
    listingId: string,
    updates: {
      price: number;
      cautionFeePct: number;
      agencyFeePct: number;
      legalFeePct: number;
    }
  ) => void;
  adjustHostelRooms: (listingId: string, delta: number) => void;
  updateHostelSessionNote: (listingId: string, note: string, price?: number) => void;
  toggleShortletBlockedDate: (listingId: string, isoDate: string) => void;
  updateShortletPricing: (
    listingId: string,
    updates: {
      dailyRate: number;
      weekendRate: number;
      cautionDeposit: number;
      seasonalMultiplierPct: number;
      maxGuests?: number;
      amenities?: string[];
    }
  ) => void;
  updateHotelRoomCategory: (
    listingId: string,
    categoryId: string,
    updates: Partial<HotelRoomCategory>
  ) => void;
  updateHotelProfile: (
    listingId: string,
    updates: { checkInTime: string; checkOutTime: string; starRating: 3 | 4 | 5 }
  ) => void;
  // Consumer compatibility state
  savedIds: string[];
  toggleSave: (id: string) => void;
  compareIds: string[];
  toggleCompare: (id: string) => void;
  clearCompare: () => void;
  isCompareOpen: boolean;
  setCompareOpen: (open: boolean) => void;
  // Bookings, Inspections, Offers, Reports & Live Activity Ribbon
  activityFeed: ActivityFeedEvent[];
  bookings: Booking[];
  addBooking: (booking: Booking) => void;
  createShortletBooking: (
    listing: Listing,
    params: {
      checkIn: string;
      checkOut: string;
      durationUnit?: StayDurationUnit;
      durationCount?: number;
      guests: number;
      totalAmount: number;
      cautionDeposit: number;
      paymentProvider: 'Paystack' | 'Flutterwave';
      reference: string;
    }
  ) => Promise<Booking>;
  initializeBookingPaystack: (params: {
    listing: Listing;
    checkIn?: string;
    checkOut?: string;
    durationUnit?: StayDurationUnit;
    durationCount?: number;
    guests?: number;
    roomSummary?: string;
    amountNaira: number;
    cautionDeposit?: number;
    callbackUrl?: string;
  }) => Promise<{
    checkoutRequired: boolean;
    mode: 'live' | 'test_api' | 'escrow_reserve';
    authorizationUrl?: string;
    reference: string;
    bookingId: string;
    amountNaira: number;
    message?: string;
  }>;
  verifyBookingPaystack: (
    reference: string,
    fallbackListing?: Listing
  ) => Promise<{
    booking: Booking;
    emailSent: boolean;
    whatsappBackupUrl: string;
  }>;
  cancelBooking: (bookingId: string) => void;
  confirmKeyHandover: (bookingId: string) => Promise<void>;
  updateBookingStayStatus: (
    bookingId: string,
    stayStatus: 'Upcoming' | 'Checked In' | 'Checked Out' | 'Cancelled'
  ) => void;
  approveHostelReservation: (
    bookingId: string,
    decision: 'Approved' | 'Declined'
  ) => void;
  inspections: InspectionRequest[];
  addInspection: (inspection: InspectionRequest) => void;
  updateInspectionStatus: (
    inspectionId: string,
    status: 'Scheduled' | 'Completed' | 'Cancelled'
  ) => void;
  // Personal Reward Wallet, Refer & Earn, and VTU Airtime/Data
  wallet: WalletAccount | null;
  walletTransactions: WalletTransaction[];
  referrals: ReferralRecord[];
  referralConfig: ReferralConfig;
  vtuCatalog: VtuCatalogResponse | null;
  pendingReferralCode: string;
  walletIamNote: string;
  refreshWallet: () => Promise<void>;
  applyReferralCode: (code: string) => Promise<{ ok: boolean; credited?: boolean; message: string }>;
  claimPendingReferralRewards: () => Promise<{ credited: boolean; reason?: string }>;
  purchaseAirtimeOrData: (input: {
    serviceType: VtuServiceType;
    network: MobileNetworkCode;
    phoneNumber: string;
    amountNaira?: number;
    planCode?: string;
  }) => Promise<{ ok: boolean; reference?: string; message: string; code?: string }>;
  updateReferralConfig: (config: ReferralConfig) => Promise<void>;
  adminCreditReferral: (refereeUid: string) => Promise<{ credited: boolean; reason?: string }>;
  adminAdjustUserCoins: (
    uid: string,
    deltaCoins: number,
    reason: string
  ) => Promise<{ newCoinsBalance: number }>;
  deleteActivityEvent: (eventId: string) => Promise<void>;
  publishAdminBroadcast: (
    message: string,
    targetPath?: string,
    sector?: SectorType
  ) => Promise<void>;
  isOnboardingOpen: boolean;
  openOnboardingTour: () => void;
  closeOnboardingTour: () => void;
  completeOnboardingTour: (openSignupAfter?: boolean) => void;
  offers: OfferSubmission[];
  addOffer: (offer: OfferSubmission) => void;
  respondToOffer: (
    offerId: string,
    action: 'Accepted' | 'Countered' | 'Declined',
    counterAmount?: number,
    partnerNote?: string
  ) => void;
  reports: SuspiciousReport[];
  addReport: (report: SuspiciousReport) => void;
  resolveReport: (
    reportId: string,
    status: 'Resolved' | 'Dismissed',
    suspendListing?: boolean
  ) => void;
  // Partner KYC, Subscriptions & Super Admin Governance State
  partners: PartnerProfile[];
  activePartner: PartnerProfile;
  allUsers: UserProfileDoc[];
  savePartnerOnboarding: (
    profile: Omit<PartnerProfile, 'id' | 'joinedAt'> & {
      preferredPortalRole?: PartnerRole;
    }
  ) => Promise<void>;
  saveCategorySelectionToProfile: (
    categories: SectorType[],
    preferredRole: PartnerRole
  ) => Promise<void>;
  adminUpdateUserRecord: (
    uid: string,
    updates: {
      role?: SystemUserRole;
      verificationStatus?: AccountKycVerificationStatus;
      subscriptionStatus?: SubscriptionStatus;
      subscriptionTier?: PartnerSubscriptionTier;
      status?: 'ACTIVE' | 'SUSPENDED';
    }
  ) => Promise<void>;
  updatePartnerKycStatus: (
    partnerId: string,
    kycStatus: PartnerProfile['kycStatus'],
    subaccountStatus: PartnerProfile['subaccountStatus']
  ) => void;
  updatePartnerSubscription: (
    tier: PartnerSubscriptionTier,
    gateway?: 'Paystack' | 'Flutterwave'
  ) => void;
  initializePaystackSubscription: (
    tier: PartnerSubscriptionTier,
    callbackUrl?: string
  ) => Promise<{
    authorizationUrl: string;
    reference: string;
    amountNaira: number;
    mode: 'live' | 'test_api';
  }>;
  verifyPaystackSubscription: (
    reference: string,
    tier?: PartnerSubscriptionTier
  ) => Promise<{
    tier: PartnerSubscriptionTier;
    reference: string;
    expiresAt: string;
    mode?: 'live' | 'test_api';
  }>;
  verificationDocs: VerificationDocument[];
  reviewVerificationDoc: (
    docId: string,
    decision: 'Approved' | 'Rejected',
    reviewerNote: string
  ) => void;
  imageSubmissions: ListingImageSubmission[];
  submitListingImages: (
    listingId: string,
    items: {
      imageUrl: string;
      fileName: string;
      categoryTag: ImageCategoryTag;
      caption: string;
    }[],
    fallbackMeta?: { title: string; sector: SectorType }
  ) => void;
  reviewImageSubmission: (
    submissionId: string,
    decision: 'Approved' | 'Rejected',
    reviewerNote?: string,
    publishListingLive?: boolean
  ) => void;
  commissionConfigs: SectorCommissionConfig[];
  updateCommissionConfig: (
    sector: SectorType,
    updates: Partial<SectorCommissionConfig>
  ) => void;
  staffPermissions: StaffPermission[];
  addStaffMember: (member: Omit<StaffPermission, 'id' | 'lastActive'>) => void;
  updateStaffPermission: (
    staffId: string,
    updates: Partial<StaffPermission>
  ) => void;
  locationRegistry: LocationRegistryEntry[];
  addLocationEntry: (entry: Omit<LocationRegistryEntry, 'id'>) => void;
  addLandmarkToLocation: (locationId: string, landmark: string, lga?: string) => void;
  toggleLocationActive: (locationId: string) => void;
  // Stakeholder Portals & Smart Ride
  leases: TenancyLeaseRecord[];
  createLease: (lease: Omit<TenancyLeaseRecord, 'id' | 'createdAt'>) => Promise<TenancyLeaseRecord>;
  recordRentPayment: (leaseId: string) => void;
  requestLeaseRenewal: (leaseId: string) => void;
  maintenanceTickets: MaintenanceTicket[];
  addMaintenanceTicket: (
    ticket: Omit<MaintenanceTicket, 'id' | 'createdAt' | 'status'>
  ) => void;
  updateMaintenanceTicketStatus: (
    ticketId: string,
    status: MaintenanceTicket['status']
  ) => void;
  agentLeads: AgentPipelineLead[];
  addAgentLead: (lead: Omit<AgentPipelineLead, 'id' | 'createdAt'>) => void;
  advanceAgentLeadStage: (
    leadId: string,
    stage: AgentPipelineLead['stage']
  ) => void;
  smartRides: SmartRideBooking[];
  requestSmartRide: (input: {
    city: CityName;
    pickupAddress: string;
    dropoffDestination: string;
    vehicleClass: SmartRideVehicleClass;
    pickupDate: string;
    pickupTime: string;
    passengerName?: string;
    passengerPhone?: string;
    notes?: string;
  }) => Promise<SmartRideBooking>;
  updateSmartRideStatus: (rideId: string, status: SmartRideBooking['status']) => void;
  // Account Auth, Security, Biometrics & Avatar Lifecycle
  user: UserAccount;
  authReady: boolean;
  workspaceToken: string | null;
  pending2fa: boolean;
  rememberedAccount: RememberedDeviceAccount | null;
  registerWithEmailPassword: (params: {
    fullName: string;
    email: string;
    password: string;
    phone: string;
    intent: UserIntent;
    partnerCategories?: SectorType[];
  }) => Promise<{ otpChannel: string; reason?: string; emailDispatched?: boolean }>;
  loginWithEmailPassword: (
    email: string,
    password: string,
    rememberMe?: boolean
  ) => Promise<{ requires2fa?: boolean }>;
  loginWithApple: (intent?: UserIntent) => Promise<void>;
  loginWithFacebook: (intent?: UserIntent) => Promise<void>;
  connectGoogleWorkspace: (intent?: UserIntent) => Promise<string | null>;
  syncGoogleAuthUser: (
    fbUser: User,
    accessToken: string | null,
    intent?: UserIntent
  ) => Promise<void>;
  sendVerificationOtpAndLink: () => Promise<{
    channel: string;
    cooldownSec?: number;
    reason?: string;
    emailDispatched?: boolean;
  }>;
  verifyEmailOtpCode: (code: string) => Promise<void>;
  refreshEmailVerificationStatus: () => Promise<boolean>;
  requestPasswordReset: (email: string) => Promise<{ channel: 'resend' | 'firebase_email' }>;
  changeAccountPassword: (currentPassword: string, newPassword: string) => Promise<void>;
  deleteUserAccount: (currentPassword?: string) => Promise<void>;
  updateUserAvatar: (avatarUrl: string) => Promise<void>;
  toggleTwoFactor: (enabled: boolean) => Promise<void>;
  enableBiometricUnlock: () => Promise<void>;
  unlockWithBiometrics: () => Promise<boolean>;
  clearRememberedDevice: () => void;
  validateBvn: (params: {
    bvn: string;
    nubanAccount?: string;
    bankCode?: string;
    firstName?: string;
    lastName?: string;
  }) => Promise<{ verified: boolean; mode: string; message: string }>;
  logoutUser: () => Promise<void>;
  updateUserIntent: (intent: UserIntent) => void;
  updateNotifications: (prefs: NotificationPreferences) => void;
  notificationsList: AppNotificationItem[];
  unreadNotificationCount: number;
  pushStatus: {
    supported: boolean;
    permission: NotificationPermission | 'unsupported';
    vapidConfigured: boolean;
    enabled: boolean;
    token: string | null;
    reason?: string;
  };
  enablePushNotifications: () => Promise<void>;
  disablePushNotifications: () => Promise<void>;
  markNotificationRead: (id: string) => void;
  markAllNotificationsRead: () => void;
  liveEmailConfigured: boolean;
  isNotificationInboxOpen: boolean;
  openNotificationInbox: () => void;
  closeNotificationInbox: () => void;
  sendPartnerEnquiry: (params: {
    listing: Listing;
    senderName: string;
    senderPhone: string;
    message: string;
  }) => Promise<void>;
  requestListingVerification: (listing: Listing) => Promise<void>;
  // Real-Time Buyer-to-Partner Chat Inbox
  chatThreads: ChatThread[];
  activeChatThreadId: string | null;
  isChatDrawerOpen: boolean;
  chatMessagesByThread: Record<string, ChatMessage[]>;
  unreadChatCount: number;
  openChatDrawer: (threadId?: string) => void;
  closeChatDrawer: () => void;
  selectChatThread: (threadId: string) => void;
  openChatForListing: (listing: Listing) => Promise<ChatThread | null>;
  sendChatMessage: (
    threadId: string,
    body: string,
    kind?: ChatMessage['kind']
  ) => Promise<void>;
  markChatThreadRead: (threadId: string) => void;
  // Partner Self-Serve Ribbon Boosts & Admin Moderation
  promoBoosts: PromoBoostRequest[];
  submitPromoBoost: (params: {
    listing: Listing;
    headline: string;
    badgeLabel: PromoBadgeLabel;
    durationDays: 3 | 7 | 14 | 30;
    budgetNaira: number;
  }) => Promise<PromoBoostRequest | null>;
  reviewPromoBoost: (
    boostId: string,
    decision: 'Approved & Live' | 'Rejected',
    reviewerNote?: string
  ) => Promise<void>;
  isAuthModalOpen: boolean;
  openAuthModal: () => void;
  closeAuthModal: () => void;
  toast: ToastState | null;
  showToast: (message: string, tone?: ToastState['tone']) => void;
  clearToast: () => void;
  heroSearchPreset: {
    sector: SectorType;
    city: string;
    neighbourhood: string;
    budget: string;
    checkIn: string;
    checkOut: string;
    guests: number;
  } | null;
  setHeroSearchPreset: (
    preset: {
      sector: SectorType;
      city: string;
      neighbourhood: string;
      budget: string;
      checkIn: string;
      checkOut: string;
      guests: number;
    } | null
  ) => void;
  // Multi-Currency & Real Estate Calculator
  currency: SupportedCurrency;
  setCurrency: (currency: SupportedCurrency) => void;
  fxRates: CurrencyRatesState;
  refreshFxRates: (force?: boolean) => Promise<void>;
  formatPrice: (amountNaira: number, compact?: boolean) => string;
  isCalculatorOpen: boolean;
  calculatorSeedNaira: number | null;
  openCalculator: (initialNaira?: number | null) => void;
  closeCalculator: () => void;
}

const DEFAULT_USER: UserAccount = {
  id: 'guest',
  name: 'Guest Visitor',
  fullName: 'Guest Visitor',
  email: '',
  phone: '',
  intent: 'Buyer/Tenant',
  role: 'TENANT',
  partnerCategories: [],
  preferredPortalRole: 'Tenants',
  onboardingCompleted: false,
  verificationStatus: 'UNVERIFIED',
  subscriptionStatus: 'NONE',
  emailVerified: false,
  emailOtpVerified: false,
  authMethod: 'password',
  isAuthenticated: false,
  notifications: {
    emailAlerts: true,
    smsAlerts: true,
    whatsappAlerts: true,
    priceDropAlerts: true,
    inspectionReminders: true,
  },
};

const USER_INTENT_STORAGE_KEY = 'sa_user_intent';
const ONBOARDING_SEEN_KEY = 'sa_onboarding_seen_v1';

function mergeByIdPreferIncoming<T extends { id: string }>(incoming: T[], existing: T[]): T[] {
  const map = new Map<string, T>();
  for (const item of incoming) {
    map.set(item.id, item);
  }
  for (const item of existing) {
    if (!map.has(item.id)) {
      map.set(item.id, item);
    }
  }
  return Array.from(map.values());
}

const readStoredUserIntent = (): UserIntent | null => {
  if (typeof window === 'undefined') return null;
  try {
    const raw = window.localStorage.getItem(USER_INTENT_STORAGE_KEY);
    if (
      raw === 'Buyer/Tenant' ||
      raw === 'Student' ||
      raw === 'Traveller' ||
      raw === 'Landlord / Landlady' ||
      raw === 'Agent' ||
      raw === 'Seller' ||
      raw === 'Shortlet Host' ||
      raw === 'Hotel Admin'
    ) {
      return raw;
    }
  } catch {
    // ignore
  }
  return null;
};

function profileDocToUserAccount(
  docData: UserProfileDoc,
  fbUser: User,
  fallbackIntent: UserIntent
): UserAccount {
  const isBootstrapAdmin =
    fbUser.email?.toLowerCase() === ADMIN_EMAIL && Boolean(fbUser.emailVerified);
  const resolvedRole: SystemUserRole = isBootstrapAdmin ? 'ADMIN' : docData.role;
  const resolvedIntent = roleAndPortalToIntent(
    resolvedRole,
    docData.preferredPortalRole,
    fallbackIntent
  );

  return {
    id: fbUser.uid,
    name: docData.fullName || fbUser.displayName || 'AYSMART Member',
    fullName: docData.fullName || fbUser.displayName || 'AYSMART Member',
    email: docData.email || fbUser.email || '',
    phone: docData.phone || '',
    avatarUrl: docData.avatarUrl || fbUser.photoURL || undefined,
    intent: resolvedIntent,
    role: resolvedRole,
    partnerCategories: docData.partnerCategories || [],
    preferredPortalRole: isBootstrapAdmin
      ? 'AYSMART Super Admin'
      : docData.preferredPortalRole || 'Tenants',
    onboardingCompleted: Boolean(docData.onboardingCompleted),
    verificationStatus: isBootstrapAdmin ? 'VERIFIED' : docData.verificationStatus || 'UNVERIFIED',
    subscriptionTier: docData.subscriptionTier,
    subscriptionStatus: isBootstrapAdmin ? 'ACTIVE' : docData.subscriptionStatus || 'NONE',
    subscriptionReference: docData.subscriptionReference,
    subscriptionExpiresAt: docData.subscriptionExpiresAt,
    emailVerified: Boolean(fbUser.emailVerified || docData.emailVerified),
    emailOtpVerified: Boolean(
      docData.emailOtpVerified || (fbUser.emailVerified && docData.authProvider !== 'password')
    ),
    twoFactorEnabled: Boolean(docData.twoFactorEnabled),
    biometricEnabled: Boolean(docData.biometricEnabled),
    biometricCredentialId: docData.biometricCredentialId,
    bvn: docData.bvn,
    bvnVerified: Boolean(docData.bvnVerified),
    authMethod: docData.authProvider || 'password',
    isAuthenticated: true,
    notifications: DEFAULT_USER.notifications,
  };
}

const MarketplaceContext = createContext<MarketplaceContextValue | undefined>(undefined);

export const MarketplaceProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [currentPath, setCurrentPath] = useState<string>(() => {
    if (typeof window !== 'undefined') {
      return `${window.location.pathname || '/'}${window.location.search || ''}`;
    }
    return '/';
  });

  const [theme, setTheme] = useState<'light' | 'dark'>(() => {
    if (typeof window !== 'undefined') {
      const saved = window.localStorage.getItem('sa_theme_v2');
      if (saved === 'dark' || saved === 'light') return saved;
    }
    return 'dark';
  });

  const [isOnboardingOpen, setOnboardingOpen] = useState<boolean>(() => {
    if (typeof window === 'undefined') return false;
    try {
      const cleanPath = window.location.pathname.replace(/\/+$/, '') || '/';
      if (cleanPath.startsWith('/admin') || cleanPath.startsWith('/listing/')) {
        return false;
      }
      return window.localStorage.getItem(ONBOARDING_SEEN_KEY) !== '1';
    } catch {
      return false;
    }
  });

  const [currency, setCurrencyState] = useState<SupportedCurrency>(() => {
    if (typeof window !== 'undefined') {
      const saved = window.localStorage.getItem('sa_currency_v1');
      if (saved === 'NGN' || saved === 'USD' || saved === 'GBP' || saved === 'EUR') {
        return saved;
      }
    }
    return 'NGN';
  });
  const [fxRates, setFxRates] = useState<CurrencyRatesState>({
    base: 'NGN',
    rates: DEFAULT_NGN_FX_RATES,
    source: 'reference_fallback',
    providerLabel: 'Reference Rate',
    keyConfigured: false,
    updatedAt: new Date().toISOString(),
    loading: false,
  });
  const [isCalculatorOpen, setCalculatorOpen] = useState(false);
  const [calculatorSeedNaira, setCalculatorSeedNaira] = useState<number | null>(null);

  const [activeRole, setActiveRoleState] = useState<PartnerRole>('Shortlet Host');
  const [isCreateListingOpen, setCreateListingOpen] = useState(false);
  const [createListingDefaultSector, setCreateListingDefaultSector] = useState<SectorType>('shortlets');

  const [deletedListingIds, setDeletedListingIds] = useState<string[]>([]);
  const deletedListingIdsRef = React.useRef<Set<string>>(new Set());
  useEffect(() => {
    deletedListingIdsRef.current = new Set(deletedListingIds);
  }, [deletedListingIds]);

  // 100% live Firestore inventory (no device localStorage cache)
  const [listings, setListings] = useState<Listing[]>([]);

  const [savedIds, setSavedIds] = useState<string[]>([]);

  const [compareIds, setCompareIds] = useState<string[]>([]);
  const [isCompareOpen, setCompareOpen] = useState(false);

  const [activityFeed, setActivityFeed] = useState<ActivityFeedEvent[]>([]);
  const [bookings, setBookings] = useState<Booking[]>([]);
  const [inspections, setInspections] = useState<InspectionRequest[]>([]);
  const [offers, setOffers] = useState<OfferSubmission[]>([]);
  const [reports, setReports] = useState<SuspiciousReport[]>([]);
  const [wallet, setWallet] = useState<WalletAccount | null>(null);
  const [walletTransactions, setWalletTransactions] = useState<WalletTransaction[]>([]);
  const [referrals, setReferrals] = useState<ReferralRecord[]>([]);
  const [referralConfig, setReferralConfig] = useState<ReferralConfig>(DEFAULT_REFERRAL_CONFIG_CLIENT);
  const [vtuCatalog, setVtuCatalog] = useState<VtuCatalogResponse | null>(null);
  const [walletIamNote, setWalletIamNote] = useState('');
  const [pendingReferralCode, setPendingReferralCode] = useState<string>(() => {
    if (typeof window === 'undefined') return '';
    try {
      const fromUrl = new URLSearchParams(window.location.search).get('ref');
      if (fromUrl) {
        const cleaned = fromUrl.trim().toUpperCase().replace(/[^A-Z0-9_-]/g, '').slice(0, 24);
        if (cleaned.length >= 4) {
          window.localStorage.setItem('sa_pending_referral_code', cleaned);
          return cleaned;
        }
      }
      return window.localStorage.getItem('sa_pending_referral_code') || '';
    } catch {
      return '';
    }
  });

  const [partners, setPartners] = useState<PartnerProfile[]>([]);
  const [activePartnerId, setActivePartnerId] = useState<string>('');
  const [allUsers, setAllUsers] = useState<UserProfileDoc[]>([]);
  const [verificationDocs, setVerificationDocs] = useState<VerificationDocument[]>([]);
  const [imageSubmissions, setImageSubmissions] = useState<ListingImageSubmission[]>([]);
  const [commissionConfigs, setCommissionConfigs] = useState<SectorCommissionConfig[]>(
    INITIAL_COMMISSION_CONFIGS
  );
  const [staffPermissions, setStaffPermissions] = useState<StaffPermission[]>(
    INITIAL_STAFF_PERMISSIONS
  );
  const [locationRegistry, setLocationRegistry] = useState<LocationRegistryEntry[]>(
    INITIAL_LOCATION_REGISTRY
  );
  const [leases, setLeases] = useState<TenancyLeaseRecord[]>([]);
  const [maintenanceTickets, setMaintenanceTickets] = useState<MaintenanceTicket[]>([]);
  const [agentLeads, setAgentLeads] = useState<AgentPipelineLead[]>([]);
  const [smartRides, setSmartRides] = useState<SmartRideBooking[]>([]);
  const [liveEmailConfigured, setLiveEmailConfigured] = useState<boolean>(false);
  const [isNotificationInboxOpen, setNotificationInboxOpen] = useState<boolean>(false);

  const [chatThreads, setChatThreads] = useState<ChatThread[]>([]);
  const [chatMessagesByThread, setChatMessagesByThread] = useState<Record<string, ChatMessage[]>>({});
  const [activeChatThreadId, setActiveChatThreadId] = useState<string | null>(null);
  const [isChatDrawerOpen, setChatDrawerOpen] = useState<boolean>(false);

  const [promoBoosts, setPromoBoosts] = useState<PromoBoostRequest[]>([]);

  const [user, setUser] = useState<UserAccount>(() => {
    const storedIntent = readStoredUserIntent();
    return storedIntent ? { ...DEFAULT_USER, intent: storedIntent } : DEFAULT_USER;
  });
  const [authReady, setAuthReady] = useState(false);
  const workspaceCleanupRef = React.useRef<(() => void) | null>(null);
  const [workspaceToken, setWorkspaceToken] = useState<string | null>(null);
  const [pending2fa, setPending2fa] = useState(false);
  const [rememberedAccount, setRememberedAccount] = useState<RememberedDeviceAccount | null>(() =>
    getRememberedAccount()
  );
  const [isAuthModalOpen, setAuthModalOpen] = useState(false);
  const [toast, setToast] = useState<ToastState | null>(null);
  const [notificationsList, setNotificationsList] = useState<AppNotificationItem[]>([]);
  const seenNotificationIdsRef = React.useRef<Set<string>>(new Set());
  const initialNotifHydratedRef = React.useRef(false);
  const [pushStatus, setPushStatus] = useState<MarketplaceContextValue['pushStatus']>({
    supported: false,
    permission: 'default',
    vapidConfigured: false,
    enabled: false,
    token: null,
  });
  const [heroSearchPreset, setHeroSearchPreset] =
    useState<MarketplaceContextValue['heroSearchPreset']>(null);

  const activePartner = useMemo<PartnerProfile>(
    () =>
      partners.find(
        (p) =>
          (activePartnerId && p.id === activePartnerId) ||
          (user.id !== 'guest' && p.id === `prt-${user.id}`) ||
          (Boolean(user.email) && p.email?.toLowerCase() === user.email.toLowerCase())
      ) ||
      (user.role === 'ADMIN' ? partners[0] : undefined) || {
        id: user.id !== 'guest' ? `prt-${user.id}` : 'prt-guest',
        businessName: user.fullName || 'Partner Account',
        contactName: user.fullName || 'Partner Contact',
        email: user.email || '',
        phone: user.phone || '',
        cacNumber: '',
        bvn: user.bvn || '',
        bvnVerified: Boolean(user.bvnVerified),
        govIdType: 'NIN Slip',
        govIdFileName: '',
        bankCode: '058',
        bankName: 'Guaranty Trust Bank (GTBank)',
        nubanAccount: '',
        accountName: '',
        subaccountStatus: user.verificationStatus === 'VERIFIED' ? 'Active' : 'Pending KYC',
        kycStatus:
          user.verificationStatus === 'VERIFIED'
            ? 'Verified'
            : user.verificationStatus === 'PENDING_KYC'
              ? 'In Review'
              : 'Unverified',
        subscriptionTier: user.subscriptionTier || 'BASIC',
        sectors: user.partnerCategories.length > 0 ? user.partnerCategories : ['shortlets'],
        city: 'Lagos',
        joinedAt: new Date().toISOString().slice(0, 10),
      },
    [partners, activePartnerId, user]
  );

  const showToast = useCallback((message: string, tone: ToastState['tone'] = 'success') => {
    const id = Date.now();
    setToast({ id, message, tone });
    window.setTimeout(() => {
      setToast((prev) => (prev?.id === id ? null : prev));
    }, 4500);
  }, []);

  const clearToast = useCallback(() => setToast(null), []);

  const navigate = useCallback((path: string) => {
    const currentFull = `${window.location.pathname}${window.location.search}`;
    if (currentFull !== path) {
      window.history.pushState({}, '', path);
    }
    setCurrentPath(path);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }, []);

  useEffect(() => {
    const root = document.documentElement;
    if (theme === 'dark') {
      root.classList.add('dark');
    } else {
      root.classList.remove('dark');
    }
    try {
      window.localStorage.setItem('sa_theme_v2', theme);
    } catch {
      // ignore
    }
  }, [theme]);

  useEffect(() => {
    const handlePopState = () => {
      setCurrentPath(`${window.location.pathname || '/'}${window.location.search || ''}`);
    };
    window.addEventListener('popstate', handlePopState);
    return () => window.removeEventListener('popstate', handlePopState);
  }, []);

  const hydrateUserFromProfile = useCallback(
    (profile: UserProfileDoc, fbUser: User, autoRouteIfOnRoot = false) => {
      const storedIntent = readStoredUserIntent() || DEFAULT_USER.intent;
      const account = profileDocToUserAccount(profile, fbUser, storedIntent);
      setUser(account);

      if (profile.preferredPortalRole) {
        if (profile.preferredPortalRole === 'AYSMART Super Admin' && account.role !== 'ADMIN') {
          setActiveRoleState('Shortlet Host');
        } else {
          setActiveRoleState(profile.preferredPortalRole);
        }
      }

      if (account.role !== 'ADMIN') {
        // Isolate non-admin account data to real Firestore user-scoped records
        setBookings([]);
        setInspections([]);
        setOffers([]);
        setLeases([]);
        setMaintenanceTickets([]);
        setAgentLeads([]);
        setSmartRides([]);
      }

      if (profile.businessName) {
        const syncedPartner: PartnerProfile = {
          id: `prt-${fbUser.uid}`,
          businessName: profile.businessName,
          contactName: profile.fullName,
          email: profile.email,
          phone: profile.phone || '',
          cacNumber: profile.cacNumber || '',
          bvn: profile.bvn || '',
          bvnVerified: Boolean(profile.bvnVerified),
          govIdType: profile.govIdType || 'NIN Slip',
          govIdFileName: profile.govIdFileName || '',
          cacFileName: profile.cacFileName,
          bankCode: profile.bankCode || '058',
          bankName: profile.bankName || 'Guaranty Trust Bank (GTBank)',
          nubanAccount: profile.nubanAccount || '',
          accountName: profile.accountName || profile.businessName,
          subaccountStatus:
            profile.verificationStatus === 'VERIFIED' ? 'Active' : 'Pending KYC',
          kycStatus:
            profile.verificationStatus === 'VERIFIED'
              ? 'Verified'
              : profile.verificationStatus === 'PENDING_KYC'
                ? 'In Review'
                : 'Unverified',
          subscriptionTier: profile.subscriptionTier || 'STANDARD',
          sectors:
            profile.partnerCategories && profile.partnerCategories.length > 0
              ? profile.partnerCategories
              : ['shortlets'],
          city: profile.city || 'Lagos',
          joinedAt: profile.createdAt || new Date().toISOString().slice(0, 10),
        };
        setPartners((prev) =>
          account.role === 'ADMIN'
            ? mergeByIdPreferIncoming([syncedPartner], prev)
            : [syncedPartner]
        );
        setActivePartnerId(syncedPartner.id);
      } else if (account.role !== 'ADMIN') {
        setPartners([]);
        setActivePartnerId(`prt-${fbUser.uid}`);
      }

      if (autoRouteIfOnRoot) {
        const cleanNow = window.location.pathname.replace(/\/+$/, '') || '/';
        if (account.role === 'ADMIN') {
          if (cleanNow === '/onboarding' || cleanNow === '/partner-overview') {
            navigate('/admin');
          }
        } else if (isPartnerAccountRole(account.role) && profile.onboardingCompleted && profile.preferredPortalRole) {
          if (cleanNow === '/onboarding') {
            navigate(ROLE_TO_ROUTE[profile.preferredPortalRole] || '/partner-overview');
          }
        }
      }
    },
    [navigate]
  );

  const activeSignupPromiseRef = useRef<Promise<unknown> | null>(null);
  const otpChallengeTokenRef = useRef<string>('');

  // Live auth state listener with account profile hydration
  useEffect(() => {
    const unsub = onAuthStateChanged(auth, async (fbUser) => {
      if (!fbUser) {
        setWorkspaceToken(null);
        setPending2fa(false);
        setUser((prev) => ({
          ...DEFAULT_USER,
          intent: prev.intent,
          isAuthenticated: false,
        }));
        setAllUsers([]);
        setSavedIds([]);
        setChatThreads([]);
        setChatMessagesByThread({});
        setVerificationDocs([]);
        setImageSubmissions([]);
        setPartners([]);
        setLeases([]);
        setMaintenanceTickets([]);
        setAgentLeads([]);
        setSmartRides([]);
        setAuthReady(true);
        return;
      }

      if (activeSignupPromiseRef.current) {
        try {
          await activeSignupPromiseRef.current;
        } catch {
          // Proceed cleanly with auth state recovery
        }
      }

      try {
        const providerId = fbUser.providerData[0]?.providerId || 'password';
        const authProvider: 'password' | 'google' | 'apple' | 'facebook' =
          providerId.includes('google')
            ? 'google'
            : providerId.includes('apple')
              ? 'apple'
              : providerId.includes('facebook')
                ? 'facebook'
                : 'password';
        const storedIntent = readStoredUserIntent() || 'Buyer/Tenant';
        const profile = await ensureUserProfileDoc({
          uid: fbUser.uid,
          email: fbUser.email || '',
          fullName: fbUser.displayName || 'AYSMART Member',
          role: intentToSystemRole(storedIntent),
          preferredPortalRole: intentToPartnerRole(storedIntent),
          authProvider,
          emailVerified: fbUser.emailVerified,
        });
        hydrateUserFromProfile(profile, fbUser, true);
      } catch {
        setUser((prev) => ({
          ...prev,
          id: fbUser.uid,
          name: fbUser.displayName || prev.name,
          fullName: fbUser.displayName || prev.fullName,
          email: fbUser.email || prev.email,
          avatarUrl: fbUser.photoURL || prev.avatarUrl,
          emailVerified: fbUser.emailVerified,
          role:
            fbUser.email?.toLowerCase() === ADMIN_EMAIL && fbUser.emailVerified
              ? 'ADMIN'
              : prev.role,
          isAuthenticated: true,
        }));
      } finally {
        setAuthReady(true);
      }
    });
    return () => unsub();
  }, [hydrateUserFromProfile]);

  // Real-time APPROVED listings + Live Activity Ribbon + Approved Promo Boosts + Referral Config (Public + Signed-In)
  useEffect(() => {
    if (!authReady) return;
    const unsubPublic = subscribeVerifiedListings((cloudVerified) => {
      const fresh = cloudVerified.filter((item) => !deletedListingIdsRef.current.has(item.id));
      setListings((prev) => {
        // Keep any user-owned pending listings in memory alongside live public verified listings
        const ownPending = user.isAuthenticated
          ? prev.filter(
              (item) =>
                item.ownerId === user.id &&
                item.status !== 'APPROVED' &&
                !deletedListingIdsRef.current.has(item.id)
            )
          : [];
        return mergeByIdPreferIncoming(fresh, ownPending);
      });
    });
    const unsubActivity = subscribeActivityFeed((cloudEvents) => {
      setActivityFeed(cloudEvents.slice(0, 30));
    });
    const unsubApprovedBoosts = subscribeApprovedPromoBoosts((cloudBoosts) => {
      setPromoBoosts(cloudBoosts);
    });
    const unsubRefConfig = subscribeReferralConfig((cfg) => {
      setReferralConfig(cfg);
    });
    return () => {
      unsubPublic();
      unsubActivity();
      unsubApprovedBoosts();
      unsubRefConfig();
    };
  }, [authReady, user.isAuthenticated, user.id]);

  // Real-time user-scoped & host workspace collections when signed in
  useEffect(() => {
    if (!authReady || !user.isAuthenticated) return;
    const fbUser = auth.currentUser;
    if (!fbUser || fbUser.uid !== user.id) return;

    const adminMode = isFirebaseAdminUser(user.role);
    if (adminMode) {
      const nonDeletedSeeds = INITIAL_LISTINGS.filter(
        (item) => !deletedListingIdsRef.current.has(item.id)
      );
      if (nonDeletedSeeds.length > 0) {
        void seedInitialListingsIfAdmin(nonDeletedSeeds);
      }
    }

    const unsubWorkspace = subscribeWorkspaceCollections(fbUser.uid, adminMode, {
      onListings: (cloudListings) => {
        const fresh = cloudListings.filter((item) => !deletedListingIdsRef.current.has(item.id));
        if (fresh.length === 0) return;
        setListings((prev) =>
          mergeByIdPreferIncoming(fresh, prev).filter((item) => !deletedListingIdsRef.current.has(item.id))
        );
      },
      onVerificationDocs: (cloudDocs) => {
        if (!adminMode) {
          setVerificationDocs(cloudDocs);
        } else if (cloudDocs.length > 0) {
          setVerificationDocs((prev) => mergeByIdPreferIncoming(cloudDocs, prev));
        }
      },
      onImageSubmissions: (cloudImgs) => {
        if (!adminMode) {
          setImageSubmissions(cloudImgs);
        } else if (cloudImgs.length > 0) {
          setImageSubmissions((prev) => mergeByIdPreferIncoming(cloudImgs, prev));
        }
      },
      onPartners: (cloudPartners) => {
        if (cloudPartners.length === 0) return;
        setPartners((prev) =>
          adminMode ? mergeByIdPreferIncoming(cloudPartners, prev) : cloudPartners
        );
      },
      onBookings: (cloudBookings) => {
        setBookings((prev) => {
          const ownOrIncoming = adminMode
            ? mergeByIdPreferIncoming(cloudBookings, prev)
            : mergeByIdPreferIncoming(
                cloudBookings,
                prev.filter((b) => b.hostId === fbUser.uid || b.ownerId === fbUser.uid)
              );
          return ownOrIncoming;
        });
      },
    });

    const unsubHostBookings = adminMode
      ? () => {}
      : subscribeHostBookings(fbUser.uid, (hostBookings) => {
          if (hostBookings.length === 0) return;
          setBookings((prev) => mergeByIdPreferIncoming(hostBookings, prev));
        });

    const unsubUsers = adminMode ? subscribeAllUsersForAdmin(setAllUsers) : () => {};
    initialNotifHydratedRef.current = false;
    seenNotificationIdsRef.current = new Set();
    const unsubNotifications = subscribeUserNotifications(fbUser.uid, (items) => {
      if (!initialNotifHydratedRef.current) {
        items.forEach((n) => seenNotificationIdsRef.current.add(n.id));
        initialNotifHydratedRef.current = true;
      } else {
        const freshUnread = items.find(
          (n) => !n.read && !seenNotificationIdsRef.current.has(n.id)
        );
        items.forEach((n) => seenNotificationIdsRef.current.add(n.id));
        if (freshUnread && typeof window !== 'undefined' && 'Notification' in window && Notification.permission === 'granted') {
          void showLocalBrowserNotification(freshUnread.title, freshUnread.body, freshUnread.link);
        }
      }
      setNotificationsList((prev) => mergeByIdPreferIncoming(items, prev));
    });
    const unsubChatThreads = subscribeUserChatThreads(fbUser.uid, adminMode, (cloudThreads) => {
      if (cloudThreads.length === 0) return;
      setChatThreads((prev) => mergeByIdPreferIncoming(cloudThreads, prev));
    });
    const unsubWorkspaceBoosts = subscribeWorkspacePromoBoosts(fbUser.uid, adminMode, (cloudBoosts) => {
      if (cloudBoosts.length === 0) return;
      setPromoBoosts((prev) => mergeByIdPreferIncoming(cloudBoosts, prev));
    });
    const unsubUserInspections = subscribeUserInspections(fbUser.uid, adminMode, (cloudInspections) => {
      if (cloudInspections.length === 0) return;
      setInspections((prev) => mergeByIdPreferIncoming(cloudInspections, prev));
    });
    const unsubUserOffers = subscribeUserOffers(fbUser.uid, adminMode, (cloudOffers) => {
      if (cloudOffers.length === 0) return;
      setOffers((prev) => mergeByIdPreferIncoming(cloudOffers, prev));
    });
    const unsubLeases = subscribeUserLeases(fbUser.uid, adminMode, (cloudLeases) => {
      setLeases(cloudLeases);
    });
    const unsubMaintenance = subscribeUserMaintenanceTickets(fbUser.uid, adminMode, (cloudTickets) => {
      setMaintenanceTickets(cloudTickets);
    });
    const unsubAgentLeads = subscribeUserAgentLeads(fbUser.uid, adminMode, (cloudLeads) => {
      setAgentLeads(cloudLeads);
    });
    const unsubSmartRides = subscribeUserSmartRides(fbUser.uid, adminMode, (cloudRides) => {
      setSmartRides(cloudRides);
    });
    const unsubWallet = subscribeUserWallet(fbUser.uid, (w) => {
      setWallet((prev) => ({ ...(prev || w), ...w }));
    });
    const unsubWalletTx = subscribeWalletTransactions(fbUser.uid, (txs) => {
      setWalletTransactions(txs);
    });
    const unsubReferrals = subscribeMyReferrals(fbUser.uid, (refs) => {
      setReferrals(refs);
    });
    const unsubSavedIds = subscribeUserPrivateSavedIds(fbUser.uid, (ids) => {
      setSavedIds(ids);
    });

    // Always bootstrap a real Firestore Smart Coins wallet + referral code immediately on sign-in
    void (async () => {
      const ensured = await ensureZeroBalanceWalletInFirestore(
        fbUser.uid,
        generateDeterministicReferralCodeClient(fbUser.uid),
        fbUser.displayName || fbUser.email || 'Member'
      );
      if (ensured) {
        setWallet((prev) => prev || ensured);
      }
      const cfg = await fetchReferralConfigFromFirestore();
      setReferralConfig(cfg);
      try {
        const headers = await getAuthBearerHeaders();
        const [walletResp, catalogResp] = await Promise.all([
          fetch('/api/wallet/me', { headers }),
          fetch('/api/vtu/catalog', { headers }),
        ]);
        if (walletResp.ok) {
          const data = await safeReadJson<{
            wallet?: WalletAccount;
            transactions?: WalletTransaction[];
            referrals?: ReferralRecord[];
            config?: ReferralConfig;
            referralCode?: string;
            clientReadFallback?: boolean;
            iamNote?: string;
          }>(walletResp);
          if (data.config) setReferralConfig((prev) => ({ ...prev, ...data.config }));
          if (data.iamNote) setWalletIamNote(data.iamNote);
          if (data.wallet) {
            setWallet((prev) => ({
              ...(prev || data.wallet!),
              ...data.wallet!,
              coinsBalance: Math.max(Number(prev?.coinsBalance || 0), Number(data.wallet?.coinsBalance || 0)),
              totalCoinsEarned: Math.max(Number(prev?.totalCoinsEarned || 0), Number(data.wallet?.totalCoinsEarned || 0)),
            }));
          }
          if (Array.isArray(data.transactions) && data.transactions.length > 0) {
            setWalletTransactions((prev) => mergeByIdPreferIncoming(prev, data.transactions!));
          }
          if (Array.isArray(data.referrals) && data.referrals.length > 0) {
            setReferrals((prev) => mergeByIdPreferIncoming(prev, data.referrals!));
          }
        }
        if (catalogResp.ok) {
          const cat = (await catalogResp.json()) as VtuCatalogResponse;
          setVtuCatalog(cat);
        }
      } catch {
        // non-blocking — Firestore listeners remain the real-time source of truth
      }
    })();

    let unsubForegroundPush = () => {};
    void subscribeForegroundPushMessages((payload) => {
      const cat: NotificationCategory =
        payload.category === 'booking_confirmation'
          ? 'booking_confirmation'
          : payload.category === 'partner_enquiry'
            ? 'partner_enquiry'
            : 'listing_update';
      const localAlert: AppNotificationItem = {
        id: `push-${Date.now()}`,
        recipientUid: fbUser.uid,
        ownerId: fbUser.uid,
        category: cat,
        title: payload.title,
        body: payload.body,
        link: payload.link,
        read: false,
        createdAt: new Date().toISOString(),
      };
      setNotificationsList((prev) => [localAlert, ...prev].slice(0, 40));
      showToast(`${payload.title}${payload.body ? ` — ${payload.body}` : ''}`, 'info');
    }).then((unsubFn) => {
      unsubForegroundPush = unsubFn;
    });

    const cleanup = () => {
      unsubWorkspace();
      unsubHostBookings();
      unsubUsers();
      unsubNotifications();
      unsubChatThreads();
      unsubWorkspaceBoosts();
      unsubUserInspections();
      unsubUserOffers();
      unsubLeases();
      unsubMaintenance();
      unsubAgentLeads();
      unsubSmartRides();
      unsubWallet();
      unsubWalletTx();
      unsubReferrals();
      unsubSavedIds();
      unsubForegroundPush();
    };
    workspaceCleanupRef.current = cleanup;

    return () => {
      if (workspaceCleanupRef.current === cleanup) {
        workspaceCleanupRef.current = null;
      }
      cleanup();
    };
  }, [authReady, user.isAuthenticated, user.id, user.role, showToast]);

  // Live subscription to active chat thread messages subcollection
  useEffect(() => {
    if (!authReady || !user.isAuthenticated || !activeChatThreadId) return;
    const unsub = subscribeThreadMessages(activeChatThreadId, (cloudMsgs) => {
      setChatMessagesByThread((prev) => ({
        ...prev,
        [activeChatThreadId]: cloudMsgs,
      }));
    });
    return () => unsub();
  }, [authReady, user.isAuthenticated, activeChatThreadId]);

  useEffect(() => {
    void checkPushSupportAndStatus().then((status) => {
      setPushStatus((prev) => ({
        ...prev,
        supported: status.supported,
        permission: status.permission,
        vapidConfigured: status.vapidConfigured,
        token: status.cachedToken,
        enabled: Boolean(
          status.supported &&
            status.permission === 'granted' &&
            ((status.vapidConfigured && status.cachedToken) || status.browserPushActive)
        ),
      }));
    });
    void fetch('/api/health')
      .then((r) => (r.ok ? r.json() : null))
      .then((data: { emailConfigured?: boolean; resendConfigured?: boolean } | null) => {
        if (data) {
          setLiveEmailConfigured(Boolean(data.emailConfigured || data.resendConfigured));
        }
      })
      .catch(() => {});
  }, []);

  const setActiveRole = useCallback(
    (role: PartnerRole, navigateToSuite = true) => {
      if (role === 'AYSMART Super Admin' && user.role !== 'ADMIN') {
        showToast('Administrator Center is restricted to authorized admin accounts.', 'error');
        return;
      }
      setActiveRoleState(role);
      if (navigateToSuite) {
        navigate(ROLE_TO_ROUTE[role]);
      }
      showToast(`Switched active workspace role to ${role}.`, 'info');
    },
    [navigate, showToast, user.role]
  );

  const openCreateListingModal = useCallback((defaultSector: SectorType = 'shortlets') => {
    setCreateListingDefaultSector(defaultSector);
    setCreateListingOpen(true);
  }, []);

  const closeCreateListingModal = useCallback(() => {
    setCreateListingOpen(false);
  }, []);

  const submitListingImages = useCallback(
    (
      listingId: string,
      items: {
        imageUrl: string;
        fileName: string;
        categoryTag: ImageCategoryTag;
        caption: string;
      }[],
      fallbackMeta?: { title: string; sector: SectorType; autoApprove?: boolean }
    ) => {
      if (items.length === 0) return;
      const target = listings.find((l) => l.id === listingId);
      const listingTitle = target?.title || fallbackMeta?.title || 'Partner Listing';
      const sector = target?.sector || fallbackMeta?.sector || 'shortlets';
      const partnerId = target?.partner.id || activePartner.id;
      const partnerName = target?.partner.company || activePartner.businessName;
      const today = new Date().toISOString().slice(0, 10);
      const autoApprove = Boolean(fallbackMeta?.autoApprove);

      const nextSubs: ListingImageSubmission[] = items.map((item, idx) => ({
        id: `imgsub-${Date.now()}-${idx}`,
        listingId,
        listingTitle,
        sector,
        partnerId,
        partnerName,
        imageUrl: item.imageUrl,
        fileName: item.fileName,
        categoryTag: item.categoryTag,
        caption: item.caption || `${item.categoryTag} photo for ${listingTitle}`,
        uploadedAt: today,
        status: autoApprove ? 'Approved' : 'Pending Admin Verification',
      }));

      setImageSubmissions((prev) => [...nextSubs, ...prev]);
      for (const sub of nextSubs) {
        void saveImageSubmissionToFirestore(sub).catch(() => {});
      }
      if (!autoApprove) {
        showToast(
          `${items.length} photo(s) uploaded and queued for AYSMART Admin approval.`,
          'info'
        );
      }
    },
    [listings, activePartner, showToast]
  );

  const dispatchNotificationHelper = useCallback(
    async (input: {
      recipientUid: string;
      category: NotificationCategory;
      title: string;
      body: string;
      link?: string;
      listingId?: string;
      bookingId?: string;
    }) => {
      const fbUser = auth.currentUser;
      if (!fbUser || !input.recipientUid) return;
      const item: AppNotificationItem = {
        id: `notif-${Date.now()}-${Math.floor(Math.random() * 1000)}`,
        recipientUid: input.recipientUid,
        ownerId: fbUser.uid,
        category: input.category,
        title: input.title,
        body: input.body,
        link: input.link,
        listingId: input.listingId,
        bookingId: input.bookingId,
        read: false,
        createdAt: new Date().toISOString(),
      };
      if (input.recipientUid === fbUser.uid) {
        setNotificationsList((prev) => [item, ...prev].slice(0, 40));
      }
      try {
        const headers = await getAuthBearerHeaders();
        const res = await fetch('/api/notifications/dispatch', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', ...headers },
          body: JSON.stringify(input),
        });
        if (!res.ok) {
          await createAppNotificationInFirestore(item);
        }
      } catch {
        await createAppNotificationInFirestore(item);
      }
    },
    []
  );

  const createListing = useCallback(
    async (
      listing: Listing,
      queuedImages?: {
        imageUrl: string;
        fileName: string;
        categoryTag: ImageCategoryTag;
        caption: string;
      }[]
    ): Promise<boolean> => {
      if (!user.isAuthenticated || !auth.currentUser) {
        showToast('Sign in to create and publish listings.', 'error');
        setAuthModalOpen(true);
        return false;
      }
      if (!user.emailVerified && !user.emailOtpVerified) {
        showToast('Complete Email / 6-digit verification before creating a listing.', 'error');
        setAuthModalOpen(true);
        return false;
      }
      if (user.role !== 'ADMIN' && user.verificationStatus !== 'VERIFIED') {
        showToast(
          'Your Partner profile must be verified by AYSMART Admin before creating listings.',
          'error'
        );
        navigate('/onboarding');
        return false;
      }
      if (user.role !== 'ADMIN' && user.subscriptionStatus !== 'ACTIVE') {
        showToast(
          'Activate a monthly Partner Plan via Paystack before creating or uploading listings.',
          'error'
        );
        navigate('/subscriptions');
        return false;
      }
      if (listing.sector === 'shortlets' && listing.images.length < 5) {
        showToast('Shortlets require at least 5 uploaded high-resolution photos.', 'error');
        return false;
      }

      const isAdminCreator = user.role === 'ADMIN';
      const normalizedListing: Listing = {
        ...listing,
        ownerId: auth.currentUser.uid,
        category: listing.category || sectorToCategory(listing.sector),
        status: isAdminCreator ? listing.status || 'APPROVED' : 'PENDING_REVIEW',
        verificationStatus: isAdminCreator ? listing.verificationStatus || 'verified' : 'pending',
        verificationNote: isAdminCreator
          ? listing.verificationNote || 'Verified & published live by SMART ASSETZ Admin.'
          : listing.verificationNote,
        bookedDateRanges: listing.bookedDateRanges || [],
      };

      setListings((prev) => [normalizedListing, ...prev]);
      try {
        const headers = await getAuthBearerHeaders();
        const apiRes = await fetch('/api/listings', {
          method: 'POST',
          headers: { ...headers, 'Content-Type': 'application/json' },
          body: JSON.stringify({ listing: normalizedListing }),
        });
        if (!apiRes.ok) {
          await saveListingToFirestore(normalizedListing);
        }
      } catch (err) {
        try {
          await saveListingToFirestore(normalizedListing);
        } catch (fbErr) {
          showToast(
            fbErr instanceof Error
              ? fbErr.message
              : err instanceof Error
                ? err.message
                : 'Unable to save listing right now.',
            'error'
          );
        }
      }

      const autoDossier: VerificationDocument = {
        id: `vdoc-lst-${Date.now()}`,
        listingId: normalizedListing.id,
        listingTitle: normalizedListing.title,
        partnerId: normalizedListing.partner.id,
        partnerName: normalizedListing.partner.company,
        sector: normalizedListing.sector,
        documentType: normalizedListing.sector === 'land' ? 'Survey Plan' : 'CAC Certificate',
        fileName: `${normalizedListing.id}_Compliance_Dossier.pdf`,
        fileSizeLabel: '1.2 MB',
        referenceCode: `SA-${normalizedListing.sector.toUpperCase()}-${normalizedListing.id.slice(-6).toUpperCase()}`,
        uploadedAt: normalizedListing.createdAt,
        status: isAdminCreator ? 'Approved' : 'Pending Review',
      };
      setVerificationDocs((prev) => [autoDossier, ...prev]);
      void saveVerificationDocToFirestore(autoDossier).catch(() => {});

      if (queuedImages && queuedImages.length > 0) {
        submitListingImages(normalizedListing.id, queuedImages, {
          title: normalizedListing.title,
          sector: normalizedListing.sector,
          autoApprove: isAdminCreator,
        });
      }

      if (isAdminCreator) {
        const liveEvt: ActivityFeedEvent = {
          id: `act-${Date.now()}-${Math.floor(Math.random() * 1000)}`,
          createdAt: new Date().toISOString(),
          actorFirstName: 'SMART ASSETZ',
          actionLabel: 'published new verified asset:',
          assetTitle: normalizedListing.title,
          city: normalizedListing.location.city,
          sector: normalizedListing.sector,
          eventType: 'admin_broadcast',
        };
        setActivityFeed((prev) => [liveEvt, ...prev].slice(0, 20));
        void publishActivityEventInFirestore(liveEvt).catch(() => {});
      }

      void dispatchNotificationHelper({
        recipientUid: auth.currentUser.uid,
        category: 'listing_update',
        title: isAdminCreator ? 'Property Published Live' : 'Listing Submitted for Verification',
        body: isAdminCreator
          ? `"${normalizedListing.title}" (${normalizedListing.location.city}) is now live on the Consumer Marketplace.`
          : `"${normalizedListing.title}" (${normalizedListing.location.city}) was received and queued for approval.`,
        link: `/listing/${normalizedListing.id}`,
        listingId: normalizedListing.id,
      });
      showToast(
        isAdminCreator
          ? `Published "${normalizedListing.title}" live to the Consumer Marketplace!`
          : `Created "${normalizedListing.title}" (${normalizedListing.category}) — queued in Super Admin for approval before going live.`
      );
      return true;
    },
    [
      user.isAuthenticated,
      user.emailVerified,
      user.emailOtpVerified,
      user.role,
      user.verificationStatus,
      user.subscriptionStatus,
      submitListingImages,
      dispatchNotificationHelper,
      navigate,
      showToast,
    ]
  );

  const updateListing = useCallback(
    async (listingId: string, updates: Partial<Listing>): Promise<boolean> => {
      const existing = listings.find((l) => l.id === listingId);
      if (!existing) {
        showToast('Listing not found.', 'error');
        return false;
      }
      const isAdmin = user.role === 'ADMIN';
      const canPartnerEdit =
        isPartnerAccountRole(user.role) && (!existing.ownerId || existing.ownerId === user.id);
      if (!isAdmin && !canPartnerEdit) {
        showToast('Only Admin or the owning Partner can edit this property.', 'error');
        return false;
      }

      const merged: Listing = {
        ...existing,
        ...updates,
        location: updates.location ? { ...existing.location, ...updates.location } : existing.location,
        landDetails: updates.landDetails
          ? { ...(existing.landDetails || ({} as Listing['landDetails'])), ...updates.landDetails }
          : existing.landDetails,
        propertyDetails: updates.propertyDetails
          ? {
              ...(existing.propertyDetails || ({} as Listing['propertyDetails'])),
              ...updates.propertyDetails,
            }
          : existing.propertyDetails,
        hostelDetails: updates.hostelDetails
          ? { ...(existing.hostelDetails || ({} as Listing['hostelDetails'])), ...updates.hostelDetails }
          : existing.hostelDetails,
        shortletDetails: updates.shortletDetails
          ? {
              ...(existing.shortletDetails || ({} as Listing['shortletDetails'])),
              ...updates.shortletDetails,
            }
          : existing.shortletDetails,
        hotelDetails: updates.hotelDetails
          ? { ...(existing.hotelDetails || ({} as Listing['hotelDetails'])), ...updates.hotelDetails }
          : existing.hotelDetails,
      };

      if (merged.sector === 'shortlets' && merged.images.length < 5) {
        showToast('Shortlet listings must keep at least 5 photos.', 'error');
        return false;
      }

      setListings((prev) => prev.map((l) => (l.id === listingId ? merged : l)));

      if (auth.currentUser) {
        try {
          const headers = await getAuthBearerHeaders();
          await fetch(`/api/listings/${encodeURIComponent(listingId)}`, {
            method: 'PATCH',
            headers: { ...headers, 'Content-Type': 'application/json' },
            body: JSON.stringify({ updates: merged }),
          });
        } catch {
          // Non-blocking API fallback handled by client Firestore SDK below
        }
        try {
          await updateListingInFirestore(merged);
        } catch {
          // Keep updated state for local seeded listings
        }
      }

      if (auth.currentUser) {
        void dispatchNotificationHelper({
          recipientUid: existing.ownerId || auth.currentUser.uid,
          category: 'listing_update',
          title: 'Listing Details Updated',
          body: `"${merged.title}" has been updated and synced.`,
          link: `/listing/${merged.id}`,
          listingId: merged.id,
        });
      }
      showToast(`Saved updates for "${merged.title}".`);
      return true;
    },
    [listings, user.role, user.id, dispatchNotificationHelper, showToast]
  );

  const deleteListing = useCallback(
    async (listingId: string): Promise<boolean> => {
      const existing = listings.find((l) => l.id === listingId);
      if (!existing) return false;

      const isAdmin = user.role === 'ADMIN';
      const canPartnerDelete =
        isPartnerAccountRole(user.role) && (!existing.ownerId || existing.ownerId === user.id);
      if (!isAdmin && !canPartnerDelete) {
        showToast('Only Admin or the owning Partner can remove this property.', 'error');
        return false;
      }

      const todayIso = new Date().toISOString().slice(0, 10);
      const hasActiveBooking = bookings.some(
        (b) =>
          b.listingId === listingId &&
          b.status !== 'Cancelled' &&
          b.stayStatus !== 'Checked Out' &&
          b.stayStatus !== 'Cancelled' &&
          (!b.checkOut || b.checkOut >= todayIso)
      );
      if (hasActiveBooking && !isAdmin) {
        showToast('Cannot delete a property while an active or upcoming stay exists.', 'error');
        return false;
      }

      if (auth.currentUser) {
        try {
          const headers = await getAuthBearerHeaders();
          const res = await fetch(`/api/listings/${encodeURIComponent(listingId)}`, {
            method: 'DELETE',
            headers,
          });
          if (res.status === 403 || res.status === 409) {
            const data = await safeReadJson(res).catch(() => ({ error: '' }));
            showToast(data.error || 'Unable to delete this listing.', 'error');
            return false;
          }
        } catch {
          // Continue with client deletion + Firestore cleanup
        }
        void deleteListingInFirestore(listingId).catch(() => {});
      }

      setDeletedListingIds((prev) => (prev.includes(listingId) ? prev : [...prev, listingId]));
      setListings((prev) => prev.filter((l) => l.id !== listingId));
      setVerificationDocs((prev) => prev.filter((d) => d.listingId !== listingId));
      setImageSubmissions((prev) => prev.filter((s) => s.listingId !== listingId));
      setSavedIds((prev) => prev.filter((id) => id !== listingId));
      setCompareIds((prev) => prev.filter((id) => id !== listingId));

      showToast(`Removed "${existing.title}" from inventory.`, 'info');
      return true;
    },
    [listings, bookings, user.role, user.id, showToast]
  );

  const clearDemoListings = useCallback(async (): Promise<number> => {
    if (user.role !== 'ADMIN') {
      showToast('Only Super Admin can clear starter catalog listings.', 'error');
      return 0;
    }
    const seedIds = INITIAL_LISTINGS.map((item) => item.id);
    const seedSet = new Set(seedIds);
    const removedCount = listings.filter((l) => seedSet.has(l.id)).length;

    setDeletedListingIds((prev) => Array.from(new Set([...prev, ...seedIds])));
    setListings((prev) => prev.filter((l) => !seedSet.has(l.id)));
    setSavedIds((prev) => prev.filter((id) => !seedSet.has(id)));
    setCompareIds((prev) => prev.filter((id) => !seedSet.has(id)));

    if (auth.currentUser) {
      for (const id of seedIds) {
        void deleteListingInFirestore(id).catch(() => {});
      }
    }

    showToast(
      removedCount > 0
        ? `Cleared ${removedCount} starter catalog listing(s). Ready for live inventory.`
        : 'All starter catalog listings are already cleared.',
      'info'
    );
    return removedCount;
  }, [listings, user.role, showToast]);

  const updateListingVerification = useCallback(
    (listingId: string, status: VerificationStatus, note?: string) => {
      if (user.role !== 'ADMIN') {
        showToast('Only Admin accounts can approve or reject listings.', 'error');
        return;
      }
      const workflowStatus = verificationToWorkflowStatus(status);
      const approvedImagesForListing = imageSubmissions
        .filter((s) => s.listingId === listingId && s.status !== 'Rejected')
        .map((s) => s.imageUrl);

      setListings((prev) =>
        prev.map((l) => {
          if (l.id !== listingId) return l;
          const mergedImages =
            status === 'verified' && approvedImagesForListing.length > 0
              ? Array.from(new Set([...approvedImagesForListing, ...l.images]))
              : l.images;
          const updated: Listing = {
            ...l,
            images: mergedImages,
            status: workflowStatus,
            verificationStatus: status,
            verificationNote: note ?? l.verificationNote,
          };
          void verifyListingInFirestore(updated, status, updated.verificationNote).catch(() => {});
          return updated;
        })
      );

      if (status === 'verified') {
        const appliedNote =
          note?.trim() || 'Approved & published live to Consumer Marketplace by AYSMART Admin.';
        setVerificationDocs((prev) =>
          prev.map((d) => {
            if (d.listingId !== listingId || d.status === 'Approved') return d;
            void updateVerificationDocStatusInFirestore(d, 'Approved', appliedNote).catch(() => {});
            return { ...d, status: 'Approved', reviewerNote: appliedNote };
          })
        );
        setImageSubmissions((prev) =>
          prev.map((img) => {
            if (img.listingId !== listingId || img.status !== 'Pending Admin Verification') return img;
            void updateImageSubmissionInFirestore(img, 'Approved', appliedNote).catch(() => {});
            return { ...img, status: 'Approved', reviewerNote: appliedNote };
          })
        );
      }
      const targetListing = listings.find((l) => l.id === listingId);
      if (targetListing?.ownerId) {
        const title =
          status === 'verified'
            ? 'Listing Verified & Published'
            : status === 'unverified'
              ? 'Listing Verification Update'
              : 'Listing Under Review';
        const body =
          status === 'verified'
            ? `"${targetListing.title}" is now approved and live on SMART ASSETZ.`
            : note || `"${targetListing.title}" status updated to ${status}.`;
        void dispatchNotificationHelper({
          recipientUid: targetListing.ownerId,
          category: 'listing_update',
          title,
          body,
          link: `/listing/${listingId}`,
          listingId,
        });
      }
    },
    [imageSubmissions, listings, user.role, dispatchNotificationHelper, showToast]
  );

  const addLandDocument = useCallback(
    (listingId: string, docType: TitleDocument, fileName: string, referenceCode: string) => {
      const target = listings.find((l) => l.id === listingId);
      if (!target) return;

      setListings((prev) =>
        prev.map((l) => {
          if (l.id !== listingId || !l.landDetails) return l;
          const nextDocs = l.landDetails.titleDocuments.includes(docType)
            ? l.landDetails.titleDocuments
            : [...l.landDetails.titleDocuments, docType];
          return {
            ...l,
            landDetails: { ...l.landDetails, titleDocuments: nextDocs },
          };
        })
      );

      const newDoc: VerificationDocument = {
        id: `vdoc-${Date.now()}`,
        listingId,
        listingTitle: target.title,
        partnerId: target.partner.id,
        partnerName: target.partner.company,
        sector: 'land',
        documentType: docType,
        fileName,
        fileSizeLabel: '2.4 MB',
        referenceCode: referenceCode || `SA-${Date.now().toString().slice(-6)}`,
        uploadedAt: new Date().toISOString().slice(0, 10),
        status: 'Pending Review',
      };
      setVerificationDocs((prev) => [newDoc, ...prev]);
      void saveVerificationDocToFirestore(newDoc).catch(() => {});
      showToast(`${docType} uploaded and queued for AYSMART Legal verification.`);
    },
    [listings, showToast]
  );

  const updateLandDetails = useCallback(
    (listingId: string, updates: { price?: number; plotsCount?: number; negotiable?: boolean }) => {
      setListings((prev) =>
        prev.map((l) => {
          if (l.id !== listingId || !l.landDetails) return l;
          const updated: Listing = {
            ...l,
            price: updates.price ?? l.price,
            landDetails: {
              ...l.landDetails,
              pricePerPlot: updates.price ?? l.landDetails.pricePerPlot,
              plotsCount: updates.plotsCount ?? l.landDetails.plotsCount,
              negotiable: updates.negotiable ?? l.landDetails.negotiable,
            },
          };
          void updateListingInFirestore(updated).catch(() => {});
          return updated;
        })
      );
      showToast('Land parcel specifications updated.');
    },
    [showToast]
  );

  const updatePropertyAvailability = useCallback(
    (listingId: string, availabilityStatus: PropertyAvailabilityStatus) => {
      setListings((prev) =>
        prev.map((l) => {
          if (l.id !== listingId || !l.propertyDetails) return l;
          const updated = { ...l, propertyDetails: { ...l.propertyDetails, availabilityStatus } };
          void updateListingInFirestore(updated).catch(() => {});
          return updated;
        })
      );
      showToast(`Property status changed to ${availabilityStatus}.`, 'info');
    },
    [showToast]
  );

  const updatePropertyFees = useCallback(
    (
      listingId: string,
      updates: { price: number; cautionFeePct: number; agencyFeePct: number; legalFeePct: number }
    ) => {
      setListings((prev) =>
        prev.map((l) => {
          if (l.id !== listingId || !l.propertyDetails) return l;
          const updated = {
            ...l,
            price: updates.price,
            propertyDetails: {
              ...l.propertyDetails,
              cautionFeePct: updates.cautionFeePct,
              agencyFeePct: updates.agencyFeePct,
              legalFeePct: updates.legalFeePct,
            },
          };
          void updateListingInFirestore(updated).catch(() => {});
          return updated;
        })
      );
      showToast('Property pricing & transparent fee breakdown saved.');
    },
    [showToast]
  );

  const adjustHostelRooms = useCallback((listingId: string, delta: number) => {
    setListings((prev) =>
      prev.map((l) => {
        if (l.id !== listingId || !l.hostelDetails) return l;
        const nextAvailable = Math.max(
          0,
          Math.min(l.hostelDetails.totalRooms, l.hostelDetails.availableRooms + delta)
        );
        const updated = {
          ...l,
          hostelDetails: {
            ...l.hostelDetails,
            availableRooms: nextAvailable,
          },
        };
        void updateListingInFirestore(updated).catch(() => {});
        return updated;
      })
    );
  }, []);

  const updateHostelSessionNote = useCallback(
    (listingId: string, note: string, price?: number) => {
      setListings((prev) =>
        prev.map((l) => {
          if (l.id !== listingId || !l.hostelDetails) return l;
          const updated = {
            ...l,
            price: price ?? l.price,
            hostelDetails: { ...l.hostelDetails, academicSessionNote: note },
          };
          void updateListingInFirestore(updated).catch(() => {});
          return updated;
        })
      );
      showToast('Hostel session terms & rent updated.');
    },
    [showToast]
  );

  const toggleShortletBlockedDate = useCallback((listingId: string, isoDate: string) => {
    setListings((prev) =>
      prev.map((l) => {
        if (l.id !== listingId || !l.shortletDetails) return l;
        const exists = l.shortletDetails.blockedDates.includes(isoDate);
        const nextBlocked = exists
          ? l.shortletDetails.blockedDates.filter((d) => d !== isoDate)
          : [...l.shortletDetails.blockedDates, isoDate].sort();
        const updated = {
          ...l,
          shortletDetails: { ...l.shortletDetails, blockedDates: nextBlocked },
        };
        void updateListingInFirestore(updated).catch(() => {});
        return updated;
      })
    );
  }, []);

  const updateShortletPricing = useCallback(
    (
      listingId: string,
      updates: {
        dailyRate: number;
        weekendRate: number;
        cautionDeposit: number;
        seasonalMultiplierPct: number;
        maxGuests?: number;
        amenities?: string[];
      }
    ) => {
      setListings((prev) =>
        prev.map((l) => {
          if (l.id !== listingId || !l.shortletDetails) return l;
          const updated: Listing = {
            ...l,
            price: updates.dailyRate,
            nightlyRate: updates.dailyRate,
            cautionDeposit: updates.cautionDeposit,
            maxGuests: updates.maxGuests ?? l.shortletDetails.maxGuests,
            amenities: updates.amenities ?? l.shortletDetails.amenities,
            shortletDetails: {
              ...l.shortletDetails,
              dailyRate: updates.dailyRate,
              weekendRate: updates.weekendRate,
              cautionDeposit: updates.cautionDeposit,
              seasonalMultiplierPct: updates.seasonalMultiplierPct,
              maxGuests: updates.maxGuests ?? l.shortletDetails.maxGuests,
              amenities: updates.amenities ?? l.shortletDetails.amenities,
            },
          };
          void updateListingInFirestore(updated).catch(() => {});
          return updated;
        })
      );
      showToast('Shortlet rates, caution deposit, and amenities saved.');
    },
    [showToast]
  );

  const updateHotelRoomCategory = useCallback(
    (listingId: string, categoryId: string, updates: Partial<HotelRoomCategory>) => {
      setListings((prev) =>
        prev.map((l) => {
          if (l.id !== listingId || !l.hotelDetails) return l;
          const nextCategories = l.hotelDetails.roomCategories.map((cat) =>
            cat.id === categoryId ? { ...cat, ...updates } : cat
          );
          const minRate = Math.min(...nextCategories.map((c) => c.nightlyRate));
          const updated = {
            ...l,
            price: minRate,
            hotelDetails: { ...l.hotelDetails, roomCategories: nextCategories },
          };
          void updateListingInFirestore(updated).catch(() => {});
          return updated;
        })
      );
    },
    []
  );

  const updateHotelProfile = useCallback(
    (
      listingId: string,
      updates: { checkInTime: string; checkOutTime: string; starRating: 3 | 4 | 5 }
    ) => {
      setListings((prev) =>
        prev.map((l) => {
          if (l.id !== listingId || !l.hotelDetails) return l;
          const updated = { ...l, hotelDetails: { ...l.hotelDetails, ...updates } };
          void updateListingInFirestore(updated).catch(() => {});
          return updated;
        })
      );
      showToast('Hotel profile settings updated.');
    },
    [showToast]
  );

  const toggleTheme = useCallback(() => {
    setTheme((prev) => (prev === 'light' ? 'dark' : 'light'));
  }, []);

  const toggleSave = useCallback(
    (id: string) => {
      setSavedIds((prev) => {
        const exists = prev.includes(id);
        const next = exists ? prev.filter((item) => item !== id) : [id, ...prev];
        if (auth.currentUser && user.isAuthenticated) {
          void saveUserSavedIdsInFirestore(
            auth.currentUser.uid,
            {
              name: user.fullName || user.name || 'Smart Assetz Member',
              email: user.email,
              phone: user.phone,
              intent: user.intent,
            },
            next
          );
        }
        showToast(exists ? 'Removed from Saved Listings.' : 'Saved to your Account.', 'info');
        return next;
      });
    },
    [showToast, user.isAuthenticated, user.fullName, user.name, user.email, user.phone, user.intent]
  );

  const toggleCompare = useCallback(
    (id: string) => {
      setCompareIds((prev) => {
        if (prev.includes(id)) return prev.filter((x) => x !== id);
        if (prev.length >= 3) {
          showToast('You can compare up to 3 properties at once.', 'info');
          return prev;
        }
        showToast('Added property to side-by-side comparison.', 'info');
        return [...prev, id];
      });
    },
    [showToast]
  );

  const clearCompare = useCallback(() => {
    setCompareIds([]);
    setCompareOpen(false);
  }, []);

  const recordActivityEvent = useCallback(
    (input: Omit<ActivityFeedEvent, 'id' | 'createdAt'>) => {
      const event: ActivityFeedEvent = {
        ...input,
        id: `act-${Date.now()}-${Math.floor(Math.random() * 1000)}`,
        createdAt: new Date().toISOString(),
      };
      setActivityFeed((prev) => [event, ...prev].slice(0, 20));
      void publishActivityEventInFirestore(event).catch(() => {});
    },
    []
  );

  const addBooking = useCallback(
    (booking: Booking) => {
      setBookings((prev) => [booking, ...prev]);
      void saveBookingToFirestore(booking).catch(() => {});
      const firstName = (booking.guestName || user.fullName || 'Guest').split(' ')[0];
      const actionMap: Record<SectorType, { label: string; type: ActivityFeedEvent['eventType'] }> = {
        land: { label: 'purchased land', type: 'land_purchase' },
        properties: { label: 'rented/bought property', type: 'property_rental' },
        hostels: { label: 'reserved a campus hostel room', type: 'hostel_booking' },
        shortlets: { label: 'booked a shortlet stay', type: 'shortlet_booking' },
        hotels: { label: 'reserved a hotel suite', type: 'hotel_booking' },
      };
      const meta = actionMap[booking.sector];
      recordActivityEvent({
        actorFirstName: firstName,
        actionLabel: meta.label,
        assetTitle: booking.listingTitle,
        city: booking.city,
        sector: booking.sector,
        eventType: meta.type,
      });
      const guestRecipient = booking.guestUid || auth.currentUser?.uid;
      if (guestRecipient) {
        void dispatchNotificationHelper({
          recipientUid: guestRecipient,
          category: 'booking_confirmation',
          title: `Booking Confirmed (${booking.reference})`,
          body: `Your reservation for "${booking.listingTitle}" in ${booking.city} is confirmed.`,
          link: '/account?tab=bookings',
          listingId: booking.listingId,
          bookingId: booking.id,
        });
      }
      if (booking.hostId && booking.hostId !== guestRecipient && !booking.hostId.startsWith('prt-')) {
        void dispatchNotificationHelper({
          recipientUid: booking.hostId,
          category: 'booking_confirmation',
          title: `New Guest Booking (${booking.reference})`,
          body: `${firstName} reserved "${booking.listingTitle}" (${booking.roomSummary}).`,
          link: booking.sector === 'hostels' ? '/hostel-manager' : `/listing/${booking.listingId}`,
          listingId: booking.listingId,
          bookingId: booking.id,
        });
      }
      if (booking.sector === 'hostels' && auth.currentUser) {
        const targetListing = listings.find((l) => l.id === booking.listingId);
        void getAuthBearerHeaders()
          .then((headers) =>
            fetch('/api/inquiries/notify', {
              method: 'POST',
              headers: { 'Content-Type': 'application/json', ...headers },
              body: JSON.stringify({
                eventType: 'hostel_booking',
                recipientUid: booking.hostId || targetListing?.ownerId || '',
                fallbackEmail: targetListing?.partner.email || '',
                fallbackName: targetListing?.partner.name || 'Hostel Caretaker',
                listingId: booking.listingId,
                listingTitle: booking.listingTitle,
                city: booking.city,
                reference: booking.reference,
                actorName: booking.guestName || user.fullName || 'Student Applicant',
                actorPhone: booking.guestPhone || user.phone || 'Not provided',
                actorEmail: booking.guestEmail || user.email,
                offeredAmount: booking.totalAmount,
                link: '/hostel-manager',
              }),
            })
          )
          .catch(() => {});
      }
    },
    [listings, recordActivityEvent, dispatchNotificationHelper, user.email, user.fullName, user.phone]
  );

  const createShortletBooking = useCallback(
    async (
      listing: Listing,
      params: {
        checkIn: string;
        checkOut: string;
        durationUnit?: StayDurationUnit;
        durationCount?: number;
        guests: number;
        totalAmount: number;
        cautionDeposit: number;
        paymentProvider: 'Paystack' | 'Flutterwave';
        reference: string;
      }
    ): Promise<Booking> => {
      if (!user.isAuthenticated || !auth.currentUser) {
        throw new Error('Sign in to complete your Shortlet reservation.');
      }
      if (!user.emailVerified && !user.emailOtpVerified) {
        throw new Error('Complete Email verification before making a booking.');
      }

      const bookingDraft: Booking = {
        id: `bk-${Date.now()}`,
        ownerId: auth.currentUser.uid,
        guestUid: auth.currentUser.uid,
        guestEmail: user.email,
        hostId: listing.ownerId || '',
        reference: params.reference,
        listingId: listing.id,
        listingTitle: listing.title,
        sector: 'shortlets',
        category: 'SHORTLET',
        city: listing.location.city,
        guestName: user.fullName || user.name,
        guestPhone: user.phone,
        checkIn: params.checkIn,
        checkOut: params.checkOut,
        durationUnit: params.durationUnit || 'night',
        durationCount: params.durationCount || 1,
        guests: params.guests,
        roomSummary: `${listing.shortletDetails?.apartmentType || 'Shortlet'} stay`,
        totalAmount: params.totalAmount,
        cautionDeposit: params.cautionDeposit,
        paymentProvider: params.paymentProvider,
        payoutStatus: 'ESCROW_HELD',
        status: 'Confirmed',
        stayStatus: 'Upcoming',
        keyHandedOver: false,
        createdAt: new Date().toISOString().slice(0, 10),
      };

      let bookedRange = {
        bookingId: bookingDraft.id,
        checkIn: params.checkIn,
        checkOut: params.checkOut,
        guestUid: auth.currentUser.uid,
      };
      let confirmedBooking = bookingDraft;
      let backendDispatched = false;

      try {
        const headers = await getAuthBearerHeaders();
        const resp = await fetch('/api/shortlets/bookings', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', ...headers },
          body: JSON.stringify({
            listingId: listing.id,
            checkIn: params.checkIn,
            checkOut: params.checkOut,
            durationUnit: params.durationUnit || 'night',
            durationCount: params.durationCount || 1,
            guests: params.guests,
            guestName: user.fullName || user.name,
            guestPhone: user.phone,
            paymentProvider: params.paymentProvider,
          }),
        });
        const data = await safeReadJson<{ booking?: Booking }>(resp);
        if (resp.ok && data.booking) {
          confirmedBooking = data.booking as Booking;
          backendDispatched = true;
          bookedRange = {
            bookingId: confirmedBooking.id,
            checkIn: params.checkIn,
            checkOut: params.checkOut,
            guestUid: auth.currentUser.uid,
          };
        } else if (resp.status === 409 || resp.status === 403 || resp.status === 400) {
          throw new Error(data.error || 'Dates unavailable.');
        } else {
          bookedRange = await createShortletBookingTransaction(listing.id, bookingDraft);
        }
      } catch (err) {
        if (err instanceof Error && (err.message.includes('overlap') || err.message.includes('blocked') || err.message.includes('verification') || err.message.includes('awaiting'))) {
          throw err;
        }
        bookedRange = await createShortletBookingTransaction(listing.id, bookingDraft);
      }

      setBookings((prev) => [confirmedBooking, ...prev]);
      setListings((prev) =>
        prev.map((item) =>
          item.id === listing.id
            ? {
                ...item,
                bookedDateRanges: [...(item.bookedDateRanges || []), bookedRange],
              }
            : item
        )
      );
      recordActivityEvent({
        actorFirstName: (user.fullName || user.name || 'Guest').split(' ')[0],
        actionLabel: 'booked a serviced apartment',
        assetTitle: listing.title,
        city: listing.location.city,
        sector: 'shortlets',
        eventType: 'shortlet_booking',
      });
      if (!backendDispatched) {
        void dispatchNotificationHelper({
          recipientUid: auth.currentUser.uid,
          category: 'booking_confirmation',
          title: `Shortlet Stay Confirmed (${confirmedBooking.reference})`,
          body: `Your stay at "${listing.title}" (${params.checkIn} to ${params.checkOut}) is booked.`,
          link: '/account?tab=bookings',
          listingId: listing.id,
          bookingId: confirmedBooking.id,
        });
        if (listing.ownerId && listing.ownerId !== auth.currentUser.uid) {
          void dispatchNotificationHelper({
            recipientUid: listing.ownerId,
            category: 'booking_confirmation',
            title: `New Shortlet Reservation (${confirmedBooking.reference})`,
            body: `${confirmedBooking.guestName} booked "${listing.title}" (${params.checkIn} to ${params.checkOut}).`,
            link: `/listing/${listing.id}`,
            listingId: listing.id,
            bookingId: confirmedBooking.id,
          });
        }
      }
      return confirmedBooking;
    },
    [user, recordActivityEvent, dispatchNotificationHelper]
  );

  const initializeBookingPaystack = useCallback(
    async (params: {
      listing: Listing;
      checkIn?: string;
      checkOut?: string;
      durationUnit?: StayDurationUnit;
      durationCount?: number;
      guests?: number;
      roomSummary?: string;
      amountNaira: number;
      cautionDeposit?: number;
      callbackUrl?: string;
    }) => {
      const fbUser = auth.currentUser;
      if (!fbUser || !user.isAuthenticated) {
        setAuthModalOpen(true);
        throw new Error('Sign in first to complete booking checkout.');
      }
      const headers = await getAuthBearerHeaders();
      const resp = await fetch('/api/paystack/booking/initialize', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', ...headers },
        body: JSON.stringify({
          listingId: params.listing.id,
          listingTitle: params.listing.title,
          sector: params.listing.sector,
          city: params.listing.location.city,
          checkIn: params.checkIn || '',
          checkOut: params.checkOut || '',
          durationUnit: params.durationUnit || 'night',
          durationCount: params.durationCount || 1,
          guests: params.guests || 1,
          guestName: user.fullName || user.name || 'Guest',
          guestPhone: user.phone || '',
          roomSummary: params.roomSummary || params.listing.title,
          amountNaira: params.amountNaira,
          cautionDeposit: params.cautionDeposit || 0,
          callbackUrl:
            params.callbackUrl ||
            `${window.location.origin}/listing/${params.listing.id}`,
        }),
      });
      const data = await safeReadJson<{
        ok?: boolean;
        checkoutRequired?: boolean;
        mode?: 'live' | 'test_api' | 'escrow_reserve';
        authorizationUrl?: string;
        reference?: string;
        bookingId?: string;
        amountNaira?: number;
        message?: string;
      }>(resp);
      if (!resp.ok || !data.ok || !data.reference || !data.bookingId) {
        throw new Error(data.error || 'Could not start booking checkout.');
      }
      return {
        checkoutRequired: Boolean(data.checkoutRequired),
        mode:
          data.mode === 'live'
            ? ('live' as const)
            : data.mode === 'test_api'
              ? ('test_api' as const)
              : ('escrow_reserve' as const),
        authorizationUrl: data.authorizationUrl,
        reference: String(data.reference),
        bookingId: String(data.bookingId),
        amountNaira: Number(data.amountNaira || params.amountNaira),
        message: data.message,
      };
    },
    [user.fullName, user.isAuthenticated, user.name, user.phone]
  );

  const verifyBookingPaystack = useCallback(
    async (reference: string, fallbackListing?: Listing) => {
      const fbUser = auth.currentUser;
      if (!fbUser) {
        setAuthModalOpen(true);
        throw new Error('Sign in first to verify your Paystack booking payment.');
      }
      const headers = await getAuthBearerHeaders();
      const resp = await fetch('/api/paystack/booking/verify', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', ...headers },
        body: JSON.stringify({
          reference: reference.trim(),
          listingId: fallbackListing?.id,
          listingTitle: fallbackListing?.title,
          sector: fallbackListing?.sector,
          city: fallbackListing?.location.city,
        }),
      });
      const data = await safeReadJson<{
        ok?: boolean;
        booking?: Booking;
        clientPersistenceFallback?: boolean;
        emailSent?: boolean;
        whatsappBackupUrl?: string;
      }>(resp);
      if (!resp.ok || !data.ok || !data.booking) {
        throw new Error(data.error || 'Unable to verify booking payment with Paystack.');
      }
      const verifiedBooking = data.booking;

      if (data.clientPersistenceFallback) {
        if (
          verifiedBooking.sector === 'shortlets' &&
          verifiedBooking.listingId &&
          verifiedBooking.checkIn &&
          verifiedBooking.checkOut
        ) {
          try {
            const bookedRange = await createShortletBookingTransaction(
              verifiedBooking.listingId,
              verifiedBooking
            );
            setListings((prev) =>
              prev.map((item) =>
                item.id === verifiedBooking.listingId
                  ? {
                      ...item,
                      bookedDateRanges: [...(item.bookedDateRanges || []), bookedRange],
                    }
                  : item
              )
            );
          } catch {
            await saveBookingToFirestore(verifiedBooking).catch(() => {});
          }
        } else {
          await saveBookingToFirestore(verifiedBooking).catch(() => {});
        }
      }

      setBookings((prev) => mergeByIdPreferIncoming([verifiedBooking], prev));
      recordActivityEvent({
        actorFirstName: (verifiedBooking.guestName || user.fullName || 'Guest').split(' ')[0],
        actionLabel:
          verifiedBooking.sector === 'shortlets'
            ? 'booked a verified shortlet stay'
            : verifiedBooking.sector === 'hotels'
              ? 'reserved a hotel suite'
              : 'confirmed a verified booking',
        assetTitle: verifiedBooking.listingTitle,
        city: verifiedBooking.city,
        sector: verifiedBooking.sector,
        eventType:
          verifiedBooking.sector === 'hotels'
            ? 'hotel_booking'
            : verifiedBooking.sector === 'hostels'
              ? 'hostel_booking'
              : 'shortlet_booking',
      });
      showToast(`Paystack payment verified (${verifiedBooking.reference})!`);
      return {
        booking: verifiedBooking,
        emailSent: Boolean(data.emailSent),
        whatsappBackupUrl:
          data.whatsappBackupUrl ||
          'https://wa.me/2348063844056?text=Hello%20SMART%20ASSETZ%20Concierge',
      };
    },
    [recordActivityEvent, showToast, user.fullName]
  );

  const confirmKeyHandover = useCallback(
    async (bookingId: string) => {
      const target = bookings.find((b) => b.id === bookingId);
      const nowIso = new Date().toISOString();
      const nights =
        target?.checkIn && target?.checkOut
          ? Math.max(
              1,
              Math.round(
                (new Date(`${target.checkOut}T00:00:00Z`).getTime() -
                  new Date(`${target.checkIn}T00:00:00Z`).getTime()) /
                  86400000
              )
            )
          : Math.max(1, Number(target?.durationCount || 1));
      let keyHandedOverAt = nowIso;
      let stayCountdownStartedAt = nowIso;
      let stayEndsAt = new Date(Date.now() + nights * 86400000).toISOString();

      try {
        const headers = await getAuthBearerHeaders();
        const resp = await fetch(`/api/bookings/${encodeURIComponent(bookingId)}/key-handover`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', ...headers },
        });
        if (resp.ok) {
          const data = await safeReadJson<{
            keyHandedOverAt?: string;
            stayCountdownStartedAt?: string;
            stayEndsAt?: string;
          }>(resp);
          keyHandedOverAt = data.keyHandedOverAt || nowIso;
          stayCountdownStartedAt = data.stayCountdownStartedAt || nowIso;
          stayEndsAt = data.stayEndsAt || stayEndsAt;
        } else {
          await updateBookingStatusInFirestore(bookingId, {
            keyHandedOver: true,
            keyHandedOverAt,
            stayCountdownStartedAt,
            stayEndsAt,
            stayStatus: 'Checked In',
            status: 'Confirmed',
          });
        }
      } catch {
        await updateBookingStatusInFirestore(bookingId, {
          keyHandedOver: true,
          keyHandedOverAt,
          stayCountdownStartedAt,
          stayEndsAt,
          stayStatus: 'Checked In',
          status: 'Confirmed',
        }).catch(() => {});
      }

      setBookings((prev) =>
        prev.map((b) =>
          b.id === bookingId
            ? {
                ...b,
                keyHandedOver: true,
                keyHandedOverAt,
                stayCountdownStartedAt,
                stayEndsAt,
                stayStatus: 'Checked In',
                status: 'Confirmed',
              }
            : b
        )
      );

      if (target) {
        recordActivityEvent({
          actorFirstName: (target.guestName || 'Guest').split(' ')[0],
          actionLabel: 'collected keys & checked in to',
          assetTitle: target.listingTitle,
          city: target.city,
          sector: target.sector,
          eventType: 'check_in',
        });
        if (target.guestUid) {
          void dispatchNotificationHelper({
            recipientUid: target.guestUid,
            category: 'booking_confirmation',
            title: 'Key Handover & Stay Countdown Live',
            body: `Keys handed over for "${target.listingTitle}". Your live stay countdown has started.`,
            link: '/account?tab=bookings',
            listingId: target.listingId,
            bookingId: target.id,
          });
        }
      }
      showToast('Key handover confirmed — guest stay countdown is now live!', 'success');
    },
    [bookings, recordActivityEvent, dispatchNotificationHelper, showToast]
  );

  const cancelBooking = useCallback(
    (bookingId: string) => {
      setBookings((prev) =>
        prev.map((b) =>
          b.id === bookingId
            ? { ...b, status: 'Cancelled', stayStatus: 'Cancelled', payoutStatus: 'REFUNDED' }
            : b
        )
      );
      void updateBookingStatusInFirestore(bookingId, {
        status: 'Cancelled',
        stayStatus: 'Cancelled',
        payoutStatus: 'REFUNDED',
      }).catch(() => {});
      showToast('Booking cancelled and refund notice recorded.', 'info');
    },
    [showToast]
  );

  const updateBookingStayStatus = useCallback(
    (
      bookingId: string,
      stayStatus: 'Upcoming' | 'Checked In' | 'Checked Out' | 'Cancelled'
    ) => {
      const target = bookings.find((b) => b.id === bookingId);
      const nextStatus = stayStatus === 'Cancelled' ? ('Cancelled' as const) : ('Confirmed' as const);
      const nextPayout =
        stayStatus === 'Checked Out'
          ? ('SETTLED' as const)
          : stayStatus === 'Cancelled'
            ? ('REFUNDED' as const)
            : ('ESCROW_HELD' as const);
      setBookings((prev) =>
        prev.map((b) =>
          b.id === bookingId
            ? { ...b, stayStatus, status: nextStatus, payoutStatus: nextPayout }
            : b
        )
      );
      void updateBookingStatusInFirestore(bookingId, {
        stayStatus,
        status: nextStatus,
        payoutStatus: nextPayout,
      }).catch(() => {});
      if (target && (stayStatus === 'Checked In' || stayStatus === 'Checked Out')) {
        recordActivityEvent({
          actorFirstName: (target.guestName || 'Guest').split(' ')[0],
          actionLabel: stayStatus === 'Checked In' ? 'checked in to' : 'checked out from',
          assetTitle: target.listingTitle,
          city: target.city,
          sector: target.sector,
          eventType: stayStatus === 'Checked In' ? 'check_in' : 'check_out',
        });
      }
      showToast(`Reservation updated to ${stayStatus}.`, 'info');
    },
    [bookings, recordActivityEvent, showToast]
  );

  const approveHostelReservation = useCallback(
    (bookingId: string, decision: 'Approved' | 'Declined') => {
      const target = bookings.find((b) => b.id === bookingId);
      const nextStatus = decision === 'Approved' ? ('Confirmed' as const) : ('Cancelled' as const);
      setBookings((prev) =>
        prev.map((b) =>
          b.id === bookingId
            ? { ...b, approvalStatus: decision, status: nextStatus }
            : b
        )
      );
      void updateBookingStatusInFirestore(bookingId, {
        approvalStatus: decision,
        status: nextStatus,
      }).catch(() => {});
      if (decision === 'Approved' && target && target.approvalStatus !== 'Approved') {
        adjustHostelRooms(target.listingId, -1);
      }
      showToast(
        decision === 'Approved'
          ? 'Student hostel reservation approved & room count updated.'
          : 'Student hostel reservation declined.',
        decision === 'Approved' ? 'success' : 'info'
      );
    },
    [bookings, adjustHostelRooms, showToast]
  );

  const addInspection = useCallback(
    (inspection: InspectionRequest) => {
      const listing = listings.find((l) => l.id === inspection.listingId);
      const currentUid = auth.currentUser?.uid || (user.isAuthenticated ? user.id : undefined);
      const enriched: InspectionRequest = {
        ...inspection,
        ownerId: inspection.ownerId || currentUid,
        hostId: inspection.hostId || listing?.ownerId || listing?.partner.id,
        inspectionMode: inspection.inspectionMode || 'physical',
        listingAddress: inspection.listingAddress || listing?.location.address,
      };
      setInspections((prev) => [enriched, ...prev]);
      void saveInspectionToFirestore(enriched);

      const modeLabel =
        enriched.inspectionMode === 'virtual'
          ? `Virtual (${enriched.virtualPlatform || 'Video'})`
          : 'Physical Site';
      recordActivityEvent({
        actorFirstName: (enriched.visitorName || 'Guest').split(' ')[0],
        actionLabel: `booked a ${enriched.inspectionMode === 'virtual' ? 'virtual tour' : 'site inspection'} for`,
        assetTitle: enriched.listingTitle,
        city: enriched.city,
        sector: enriched.sector,
        eventType: enriched.sector === 'hotels' ? 'hotel_booking' : 'property_rental',
        targetPath: `/listing/${enriched.listingId}`,
      });

      const targetUid = listing?.ownerId || auth.currentUser?.uid || '';
      if (targetUid) {
        void dispatchNotificationHelper({
          recipientUid: targetUid,
          category: 'partner_enquiry',
          title: `New ${modeLabel} Inspection Booked`,
          body: `${enriched.visitorName} booked ${enriched.preferredDate} at ${enriched.preferredTime} WAT for "${enriched.listingTitle}".`,
          link: `/listing/${enriched.listingId}`,
          listingId: enriched.listingId,
        });
      }
      if (auth.currentUser) {
        void getAuthBearerHeaders()
          .then((headers) =>
            fetch('/api/inquiries/notify', {
              method: 'POST',
              headers: { 'Content-Type': 'application/json', ...headers },
              body: JSON.stringify({
                eventType: 'inspection',
                recipientUid: listing?.ownerId || '',
                fallbackEmail: listing?.partner.email || '',
                fallbackName: listing?.partner.name || 'Property Partner',
                listingId: enriched.listingId,
                listingTitle: enriched.listingTitle,
                city: enriched.city,
                reference: enriched.reference || enriched.id,
                actorName: enriched.visitorName,
                actorPhone: enriched.visitorPhone,
                actorEmail: enriched.visitorEmail || user.email,
                preferredDate: enriched.preferredDate,
                preferredTime: enriched.preferredTime,
                inspectionMode: modeLabel,
                note: enriched.notes,
                link: `/listing/${enriched.listingId}`,
              }),
            })
          )
          .catch(() => {});
      }
    },
    [listings, user.isAuthenticated, user.id, user.email, recordActivityEvent, dispatchNotificationHelper]
  );

  const updateInspectionStatus = useCallback(
    (inspectionId: string, status: 'Scheduled' | 'Completed' | 'Cancelled') => {
      setInspections((prev) =>
        prev.map((insp) => (insp.id === inspectionId ? { ...insp, status } : insp))
      );
      void updateInspectionStatusInFirestore(inspectionId, status);
      showToast(`Inspection marked as ${status}.`, 'info');
    },
    [showToast]
  );

  const addOffer = useCallback(
    (offer: OfferSubmission) => {
      const listing = listings.find((l) => l.id === offer.listingId);
      const currentUid = auth.currentUser?.uid || (user.isAuthenticated ? user.id : undefined);
      const hostUid = offer.hostId || listing?.ownerId || listing?.partner.id;
      const enrichedOffer: OfferSubmission = {
        ...offer,
        ownerId: offer.ownerId || currentUid,
        hostId: hostUid,
        buyerEmail: offer.buyerEmail || user.email || undefined,
      };
      setOffers((prev) => [enrichedOffer, ...prev]);
      void saveOfferToFirestore(enrichedOffer);
      recordActivityEvent({
        actorFirstName: (offer.buyerName || 'Buyer').split(' ')[0],
        actionLabel: 'submitted an acquisition offer on',
        assetTitle: offer.listingTitle,
        city: listing?.location.city || 'Ilorin',
        sector: listing?.sector || 'land',
        eventType: 'land_purchase',
      });
      const targetUid = listing?.ownerId || auth.currentUser?.uid || '';
      if (targetUid) {
        void dispatchNotificationHelper({
          recipientUid: targetUid,
          category: 'partner_enquiry',
          title: 'New Acquisition Offer Received',
          body: `${offer.buyerName} submitted an offer on "${offer.listingTitle}" (${offer.paymentTerms}).`,
          link: `/listing/${offer.listingId}`,
          listingId: offer.listingId,
        });
      }
      if (auth.currentUser) {
        void getAuthBearerHeaders()
          .then((headers) =>
            fetch('/api/inquiries/notify', {
              method: 'POST',
              headers: { 'Content-Type': 'application/json', ...headers },
              body: JSON.stringify({
                eventType: 'offer',
                recipientUid: listing?.ownerId || '',
                fallbackEmail: listing?.partner.email || '',
                fallbackName: listing?.partner.name || 'Asset Owner',
                listingId: offer.listingId,
                listingTitle: offer.listingTitle,
                city: listing?.location.city || '',
                actorName: offer.buyerName,
                actorPhone: offer.buyerPhone,
                actorEmail: enrichedOffer.buyerEmail || user.email,
                offeredAmount: offer.offeredAmount,
                paymentTerms: offer.paymentTerms,
                link: '/seller-portal',
              }),
            })
          )
          .catch(() => {});
      }
    },
    [listings, user.isAuthenticated, user.id, user.email, recordActivityEvent, dispatchNotificationHelper]
  );

  const respondToOffer = useCallback(
    (
      offerId: string,
      action: 'Accepted' | 'Countered' | 'Declined',
      counterAmount?: number,
      partnerNote?: string
    ) => {
      const targetOffer = offers.find((o) => o.id === offerId);
      setOffers((prev) =>
        prev.map((off) =>
          off.id === offerId
            ? {
                ...off,
                status: action,
                counterAmount: action === 'Countered' ? counterAmount : off.counterAmount,
                partnerNote: partnerNote ?? off.partnerNote,
              }
            : off
        )
      );
      void updateOfferStatusInFirestore(offerId, {
        status: action,
        counterAmount: action === 'Countered' ? counterAmount : undefined,
        partnerNote,
      });
      if (targetOffer) {
        if (targetOffer.ownerId && targetOffer.ownerId !== user.id) {
          void dispatchNotificationHelper({
            recipientUid: targetOffer.ownerId,
            category: 'partner_enquiry',
            title: `Offer ${action}: ${targetOffer.listingTitle}`,
            body: `Your offer on "${targetOffer.listingTitle}" was ${action.toLowerCase()}.`,
            link: `/listing/${targetOffer.listingId}`,
            listingId: targetOffer.listingId,
          });
        }
        if (auth.currentUser) {
          void getAuthBearerHeaders()
            .then((headers) =>
              fetch('/api/inquiries/notify', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json', ...headers },
                body: JSON.stringify({
                  eventType: 'offer_response',
                  recipientUid: targetOffer.ownerId || '',
                  fallbackEmail: targetOffer.buyerEmail || '',
                  fallbackName: targetOffer.buyerName,
                  listingId: targetOffer.listingId,
                  listingTitle: targetOffer.listingTitle,
                  message: action,
                  counterAmount,
                  note: partnerNote,
                  link: `/listing/${targetOffer.listingId}`,
                }),
              })
            )
            .catch(() => {});
        }
      }
      showToast(`Offer ${action.toLowerCase()} and buyer notified.`);
    },
    [offers, user.id, dispatchNotificationHelper, showToast]
  );

  const addReport = useCallback(
    (report: SuspiciousReport) => {
      setReports((prev) => [report, ...prev]);
      showToast('Listing report submitted to AYSMART Compliance Desk.', 'info');
    },
    [showToast]
  );

  const resolveReport = useCallback(
    (reportId: string, status: 'Resolved' | 'Dismissed', suspendListing = false) => {
      const target = reports.find((r) => r.id === reportId);
      setReports((prev) =>
        prev.map((r) => (r.id === reportId ? { ...r, status } : r))
      );
      if (suspendListing && target) {
        updateListingVerification(
          target.listingId,
          'unverified',
          'Suspended by AYSMART Compliance Desk pending re-inspection.'
        );
      }
      showToast(
        suspendListing
          ? 'Dispute resolved & listing badge revoked pending audit.'
          : `Report marked as ${status}.`,
        'info'
      );
    },
    [reports, updateListingVerification, showToast]
  );

  const saveCategorySelectionToProfile = useCallback(
    async (categories: SectorType[], preferredRole: PartnerRole) => {
      setUser((prev) => ({
        ...prev,
        partnerCategories: categories,
        preferredPortalRole: preferredRole,
      }));
      if (auth.currentUser) {
        await updateUserPartnerOnboardingInFirestore(auth.currentUser.uid, {
          partnerCategories: categories,
          preferredPortalRole: preferredRole,
        }).catch(() => {});
      }
    },
    []
  );

  const savePartnerOnboarding = useCallback(
    async (
      profileData: Omit<PartnerProfile, 'id' | 'joinedAt'> & {
        preferredPortalRole?: PartnerRole;
      }
    ) => {
      const fbUser = auth.currentUser;
      const newId = fbUser ? `prt-${fbUser.uid}` : `prt-${Date.now()}`;
      const preferredRole: PartnerRole =
        profileData.preferredPortalRole ||
        (profileData.sectors.includes('shortlets') ? 'Shortlet Host' : activeRole);

      const newProfile: PartnerProfile = {
        ...profileData,
        id: newId,
        joinedAt: new Date().toISOString().slice(0, 10),
      };
      setPartners((prev) => mergeByIdPreferIncoming([newProfile], prev));
      setActivePartnerId(newId);

      if (fbUser) {
        const nextVerification: AccountKycVerificationStatus =
          user.role === 'ADMIN' || user.verificationStatus === 'VERIFIED'
            ? 'VERIFIED'
            : 'PENDING_KYC';

        await updateUserPartnerOnboardingInFirestore(fbUser.uid, {
          phone: profileData.phone,
          partnerCategories: profileData.sectors,
          preferredPortalRole: preferredRole,
          onboardingCompleted: true,
          verificationStatus: nextVerification,
          businessName: profileData.businessName,
          cacNumber: profileData.cacNumber,
          bvn: profileData.bvn,
          bvnVerified: Boolean(profileData.bvnVerified),
          govIdType: profileData.govIdType,
          govIdFileName: profileData.govIdFileName,
          cacFileName: profileData.cacFileName,
          bankCode: profileData.bankCode,
          bankName: profileData.bankName,
          nubanAccount: profileData.nubanAccount,
          accountName: profileData.accountName,
          subscriptionTier: profileData.subscriptionTier,
          city: profileData.city,
          address: profileData.address,
          formattedAddress: profileData.formattedAddress,
          placeId: profileData.placeId,
          lat: profileData.lat,
          lng: profileData.lng,
        }).catch(() => {});

        setUser((prev) => ({
          ...prev,
          phone: profileData.phone,
          partnerCategories: profileData.sectors,
          preferredPortalRole: preferredRole,
          onboardingCompleted: true,
          verificationStatus: nextVerification,
          bvn: profileData.bvn || prev.bvn,
          bvnVerified: profileData.bvnVerified ?? prev.bvnVerified,
        }));
      }

      void savePartnerProfileToFirestore(newProfile).catch(() => {});

      recordActivityEvent({
        actorFirstName: (profileData.businessName || profileData.contactName || 'Partner').slice(0, 36),
        actionLabel: 'onboarded as verified partner in',
        assetTitle: profileData.address || `${profileData.sectors[0] || 'properties'} hub`,
        city: profileData.city,
        sector: profileData.sectors[0] || 'properties',
        eventType: 'partner_joined',
        targetPath: profileData.lat && profileData.lng
          ? `/search?view=map&lat=${profileData.lat}&lng=${profileData.lng}&q=${encodeURIComponent(profileData.address || profileData.city)}`
          : `/${profileData.sectors[0] || 'properties'}`,
      });

      const cacDoc: VerificationDocument = {
        id: `vdoc-cac-${Date.now()}`,
        listingId: 'kyc-onboarding',
        listingTitle: `${profileData.businessName} — Partner Identity & Settlement KYC`,
        partnerId: newId,
        partnerName: profileData.businessName,
        sector: profileData.sectors[0] || 'shortlets',
        documentType: profileData.cacFileName ? 'CAC Certificate' : 'Government ID',
        fileName: profileData.cacFileName || profileData.govIdFileName || `BVN_Verified_${profileData.bvn?.slice(-4) || 'KYC'}.pdf`,
        fileSizeLabel: profileData.cacFileName || profileData.govIdFileName ? '1.9 MB' : 'BVN Verified',
        referenceCode: profileData.bvn ? `BVN-***${profileData.bvn.slice(-4)}` : profileData.cacNumber,
        uploadedAt: new Date().toISOString().slice(0, 10),
        status: 'Pending Review',
      };
      setVerificationDocs((prev) => [cacDoc, ...prev]);
      void saveVerificationDocToFirestore(cacDoc).catch(() => {});
      showToast('Partner verification submitted! Admin will review your profile shortly.');
    },
    [activeRole, user.role, user.verificationStatus, showToast, recordActivityEvent]
  );

  const adminUpdateUserRecord = useCallback(
    async (
      uid: string,
      updates: {
        role?: SystemUserRole;
        verificationStatus?: AccountKycVerificationStatus;
        subscriptionStatus?: SubscriptionStatus;
        subscriptionTier?: PartnerSubscriptionTier;
        status?: 'ACTIVE' | 'SUSPENDED';
      }
    ) => {
      if (user.role !== 'ADMIN') {
        showToast('Only authorized admin accounts can update user governance records.', 'error');
        return;
      }
      const targetUser = allUsers.find((u) => u.uid === uid);
      setAllUsers((prev) =>
        prev.map((u) => (u.uid === uid ? { ...u, ...updates } : u))
      );
      if (uid === user.id) {
        setUser((prev) => ({ ...prev, ...updates }));
      }
      await adminUpdateUserInFirestore(uid, updates);

      if (updates.verificationStatus === 'VERIFIED' || updates.verificationStatus === 'REJECTED') {
        const isVerified = updates.verificationStatus === 'VERIFIED';
        const partnerId = `prt-${uid}`;
        setPartners((prev) =>
          prev.map((p) => {
            if (p.id !== partnerId) return p;
            const nextPartner: PartnerProfile = {
              ...p,
              kycStatus: isVerified ? 'Verified' : 'Unverified',
              subaccountStatus: isVerified ? 'Active' : 'Pending KYC',
            };
            void savePartnerProfileToFirestore(nextPartner).catch(() => {});
            return nextPartner;
          })
        );
        void dispatchNotificationHelper({
          recipientUid: uid,
          category: 'listing_update',
          title: isVerified ? 'Partner KYC Approved!' : 'KYC Submission Requires Update',
          body: isVerified
            ? 'Your Partner KYC has passed Admin verification. Your dashboard and asset upload tools are active.'
            : 'Please review your KYC documents and update your Partner Onboarding details.',
          link: isVerified ? '/partner-overview' : '/partner-onboarding',
        });
        if (auth.currentUser) {
          void getAuthBearerHeaders()
            .then((headers) =>
              fetch('/api/partners/kyc-notify', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json', ...headers },
                body: JSON.stringify({
                  recipientUid: uid,
                  fallbackEmail: targetUser?.email || '',
                  partnerName: targetUser?.fullName || targetUser?.businessName || 'Partner',
                  status: updates.verificationStatus,
                }),
              })
            )
            .catch(() => {});
        }
      }
      showToast('Account verification and access record updated.');
    },
    [allUsers, dispatchNotificationHelper, user.role, user.id, showToast]
  );

  const updatePartnerKycStatus = useCallback(
    (
      partnerId: string,
      kycStatus: PartnerProfile['kycStatus'],
      subaccountStatus: PartnerProfile['subaccountStatus']
    ) => {
      if (user.role !== 'ADMIN') {
        showToast('Only Admin accounts can approve Partner KYC.', 'error');
        return;
      }
      const matchedPartner = partners.find((p) => p.id === partnerId);
      setPartners((prev) =>
        prev.map((p) => {
          if (p.id !== partnerId) return p;
          const updated: PartnerProfile = {
            ...p,
            kycStatus,
            subaccountStatus,
            paystackSubaccountCode:
              subaccountStatus === 'Active' && !p.paystackSubaccountCode
                ? `ACCT_${p.bankCode}_${p.nubanAccount.slice(-4)}`
                : p.paystackSubaccountCode,
          };
          void savePartnerProfileToFirestore(updated).catch(() => {});
          return updated;
        })
      );

      if (partnerId.startsWith('prt-')) {
        const targetUid = partnerId.replace('prt-', '');
        const mappedStatus: AccountKycVerificationStatus =
          kycStatus === 'Verified'
            ? 'VERIFIED'
            : kycStatus === 'In Review'
              ? 'PENDING_KYC'
              : 'REJECTED';
        setAllUsers((prev) =>
          prev.map((u) => (u.uid === targetUid ? { ...u, verificationStatus: mappedStatus } : u))
        );
        void adminUpdateUserInFirestore(targetUid, {
          verificationStatus: mappedStatus,
        }).catch(() => {});

        if (mappedStatus === 'VERIFIED' || mappedStatus === 'REJECTED') {
          const isVerified = mappedStatus === 'VERIFIED';
          void dispatchNotificationHelper({
            recipientUid: targetUid,
            category: 'listing_update',
            title: isVerified ? 'Partner KYC Approved!' : 'KYC Submission Requires Update',
            body: isVerified
              ? 'Your Partner KYC passed verification. Open your dashboard to manage properties and bookings.'
              : 'Your KYC verification requires an update. Open Partner Onboarding to resubmit.',
            link: isVerified ? '/partner-overview' : '/partner-onboarding',
          });
          if (auth.currentUser) {
            void getAuthBearerHeaders()
              .then((headers) =>
                fetch('/api/partners/kyc-notify', {
                  method: 'POST',
                  headers: { 'Content-Type': 'application/json', ...headers },
                  body: JSON.stringify({
                    recipientUid: targetUid,
                    fallbackEmail: matchedPartner?.email || '',
                    partnerName: matchedPartner?.businessName || matchedPartner?.contactName || 'Partner',
                    status: mappedStatus,
                  }),
                })
              )
              .catch(() => {});
          }
        }
      }
      showToast(`Partner account status updated to ${kycStatus} (${subaccountStatus}).`, 'info');
    },
    [user.role, partners, dispatchNotificationHelper, showToast]
  );

  const updatePartnerSubscription = useCallback(
    (tier: PartnerSubscriptionTier, gateway: 'Paystack' | 'Flutterwave' = 'Paystack') => {
      const priceLabel = tier === 'BASIC' ? '₦2,000' : tier === 'STANDARD' ? '₦3,500' : '₦5,000';
      setPartners((prev) =>
        prev.map((p) => {
          if (p.id !== activePartner.id) return p;
          const updated = { ...p, subscriptionTier: tier };
          void savePartnerProfileToFirestore(updated).catch(() => {});
          return updated;
        })
      );
      if (auth.currentUser) {
        void updateUserPartnerOnboardingInFirestore(auth.currentUser.uid, {
          subscriptionTier: tier,
        }).catch(() => {});
      }
      showToast(`Selected ${tier} Partner Plan (${priceLabel}/month) via ${gateway}. Complete Paystack payment to activate.`);
    },
    [activePartner.id, showToast]
  );

  const initializePaystackSubscription = useCallback(
    async (tier: PartnerSubscriptionTier, callbackUrl?: string) => {
      const fbUser = auth.currentUser;
      if (!fbUser) {
        setAuthModalOpen(true);
        throw new Error('Sign in first to subscribe via Paystack.');
      }
      const headers = await getAuthBearerHeaders();
      const resp = await fetch('/api/paystack/subscription/initialize', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', ...headers },
        body: JSON.stringify({
          tier,
          callbackUrl:
            callbackUrl ||
            `${window.location.origin}/subscriptions?tier=${encodeURIComponent(tier)}`,
        }),
      });
      const data = await safeReadJson<{
        ok?: boolean;
        mode?: 'live' | 'test_api';
        authorizationUrl?: string;
        reference?: string;
        amountNaira?: number;
      }>(resp);
      const mode: 'live' | 'test_api' = data.mode === 'live' ? 'live' : 'test_api';
      if (!resp.ok || !data.reference || !data.authorizationUrl) {
        throw new Error(data.error || 'Could not start Paystack subscription checkout.');
      }
      return {
        authorizationUrl: String(data.authorizationUrl),
        reference: String(data.reference),
        amountNaira: Number(data.amountNaira || 0),
        mode,
      };
    },
    []
  );

  const verifyPaystackSubscription = useCallback(
    async (reference: string, tier?: PartnerSubscriptionTier) => {
      const fbUser = auth.currentUser;
      if (!fbUser) {
        setAuthModalOpen(true);
        throw new Error('Sign in first to verify Paystack payment.');
      }
      const headers = await getAuthBearerHeaders();
      const resp = await fetch('/api/paystack/subscription/verify', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', ...headers },
        body: JSON.stringify({
          reference: reference.trim(),
          tier,
        }),
      });
      const data = await safeReadJson<{
        ok?: boolean;
        mode?: 'live' | 'test_api';
        tier?: PartnerSubscriptionTier;
        reference?: string;
        expiresAt?: string;
        clientPersistenceFallback?: boolean;
      }>(resp);
      if (!resp.ok || !data.ok) {
        throw new Error(data.error || 'Unable to verify Paystack subscription payment.');
      }
      const resolvedTier = (data.tier as PartnerSubscriptionTier) || tier || 'STANDARD';
      const resolvedRef = String(data.reference || reference);
      const resolvedExpires = String(data.expiresAt || '');

      if (data.clientPersistenceFallback) {
        void updateUserPartnerOnboardingInFirestore(fbUser.uid, {
          subscriptionTier: resolvedTier,
          subscriptionStatus: 'ACTIVE',
          subscriptionReference: resolvedRef,
          subscriptionExpiresAt: resolvedExpires,
          subscriptionGateway: 'Paystack',
        }).catch(() => {});
      }

      setUser((prev) => ({
        ...prev,
        subscriptionTier: resolvedTier,
        subscriptionStatus: 'ACTIVE',
        subscriptionReference: resolvedRef,
        subscriptionExpiresAt: resolvedExpires,
      }));
      setPartners((prev) =>
        prev.map((p) =>
          p.id === activePartner.id ? { ...p, subscriptionTier: resolvedTier } : p
        )
      );
      showToast(
        `${resolvedTier} plan activated via Paystack! You can now list and upload photos.`
      );
      return {
        tier: resolvedTier,
        reference: resolvedRef,
        expiresAt: resolvedExpires,
        mode: data.mode,
      };
    },
    [activePartner.id, showToast]
  );

  const reviewVerificationDoc = useCallback(
    (docId: string, decision: 'Approved' | 'Rejected', reviewerNote: string) => {
      if (user.role !== 'ADMIN') {
        showToast('Only Admin accounts can verify documents.', 'error');
        return;
      }
      const docItem = verificationDocs.find((d) => d.id === docId);
      setVerificationDocs((prev) =>
        prev.map((d) => {
          if (d.id !== docId) return d;
          void updateVerificationDocStatusInFirestore(d, decision, reviewerNote).catch(() => {});
          return { ...d, status: decision, reviewerNote };
        })
      );

      if (docItem) {
        if (docItem.listingId !== 'kyc-onboarding') {
          updateListingVerification(
            docItem.listingId,
            decision === 'Approved' ? 'verified' : 'unverified',
            reviewerNote ||
              (decision === 'Approved'
                ? 'Verified by AYSMART Super Admin Command Center.'
                : 'Rejected during compliance review.')
          );
        }
        if (decision === 'Approved') {
          updatePartnerKycStatus(docItem.partnerId, 'Verified', 'Active');
        }
      }
      showToast(
        decision === 'Approved'
          ? 'Approved & published live to Consumer Marketplace!'
          : 'Document rejected with compliance feedback.',
        decision === 'Approved' ? 'success' : 'info'
      );
    },
    [verificationDocs, updateListingVerification, updatePartnerKycStatus, user.role, showToast]
  );

  const reviewImageSubmission = useCallback(
    (
      submissionId: string,
      decision: 'Approved' | 'Rejected',
      reviewerNote = '',
      publishListingLive = true
    ) => {
      if (user.role !== 'ADMIN') {
        showToast('Only Admin accounts can verify images.', 'error');
        return;
      }
      const targetSub = imageSubmissions.find((s) => s.id === submissionId);
      const finalNote =
        reviewerNote.trim() ||
        (decision === 'Approved'
          ? 'Media verified by AYSMART Admin and published live.'
          : 'Rejected during visual verification.');

      setImageSubmissions((prev) =>
        prev.map((s) => {
          if (s.id !== submissionId) return s;
          void updateImageSubmissionInFirestore(s, decision, finalNote).catch(() => {});
          return { ...s, status: decision, reviewerNote: finalNote };
        })
      );

      if (targetSub && decision === 'Approved') {
        setListings((prev) =>
          prev.map((l) => {
            if (l.id !== targetSub.listingId) return l;
            const nextImages = l.images.includes(targetSub.imageUrl)
              ? l.images
              : [targetSub.imageUrl, ...l.images];
            const nextVerificationStatus = publishListingLive
              ? 'verified'
              : l.verificationStatus;
            const updated: Listing = {
              ...l,
              images: nextImages,
              verificationStatus: nextVerificationStatus,
              status: verificationToWorkflowStatus(nextVerificationStatus),
              verificationNote: publishListingLive
                ? reviewerNote.trim() ||
                  'Photos & asset details verified by AYSMART Admin — Live on Marketplace.'
                : l.verificationNote,
            };
            void verifyListingInFirestore(
              updated,
              updated.verificationStatus,
              updated.verificationNote
            ).catch(() => {});
            return updated;
          })
        );
      }

      showToast(
        decision === 'Approved'
          ? 'Image verified & listing published live to Consumer Marketplace!'
          : 'Image rejected and blocked from going live.',
        decision === 'Approved' ? 'success' : 'info'
      );
    },
    [imageSubmissions, user.role, showToast]
  );

  const updateCommissionConfig = useCallback(
    (sector: SectorType, updates: Partial<SectorCommissionConfig>) => {
      setCommissionConfigs((prev) =>
        prev.map((cfg) => (cfg.sector === sector ? { ...cfg, ...updates } : cfg))
      );
    },
    []
  );

  const addStaffMember = useCallback(
    (member: Omit<StaffPermission, 'id' | 'lastActive'>) => {
      const newStaff: StaffPermission = {
        ...member,
        id: `stf-${Date.now()}`,
        lastActive: new Date().toISOString().slice(0, 10),
      };
      setStaffPermissions((prev) => [newStaff, ...prev]);
      showToast(`Assigned ${member.staffName} as ${member.role}.`);
    },
    [showToast]
  );

  const updateStaffPermission = useCallback(
    (staffId: string, updates: Partial<StaffPermission>) => {
      setStaffPermissions((prev) =>
        prev.map((stf) => (stf.id === staffId ? { ...stf, ...updates } : stf))
      );
    },
    []
  );

  const addLocationEntry = useCallback(
    (entry: Omit<LocationRegistryEntry, 'id'>) => {
      setLocationRegistry((prev) => [
        { ...entry, id: `loc-${Date.now()}` },
        ...prev,
      ]);
      showToast(`Added ${entry.city}, ${entry.state} to Nigerian location registry.`);
    },
    [showToast]
  );

  const addLandmarkToLocation = useCallback(
    (locationId: string, landmark: string, lga?: string) => {
      setLocationRegistry((prev) =>
        prev.map((loc) => {
          if (loc.id !== locationId) return loc;
          return {
            ...loc,
            universityLandmarks:
              landmark.trim() && !loc.universityLandmarks.includes(landmark.trim())
                ? [...loc.universityLandmarks, landmark.trim()]
                : loc.universityLandmarks,
            lgas:
              lga && lga.trim() && !loc.lgas.includes(lga.trim())
                ? [...loc.lgas, lga.trim()]
                : loc.lgas,
          };
        })
      );
      showToast('Location hub landmarks updated.');
    },
    [showToast]
  );

  const toggleLocationActive = useCallback((locationId: string) => {
    setLocationRegistry((prev) =>
      prev.map((loc) => (loc.id === locationId ? { ...loc, active: !loc.active } : loc))
    );
  }, []);

  const createLease = useCallback(
    async (leaseInput: Omit<TenancyLeaseRecord, 'id' | 'createdAt'>): Promise<TenancyLeaseRecord> => {
      const uid = auth.currentUser?.uid || user.id;
      const newLease: TenancyLeaseRecord = {
        ...leaseInput,
        id: `lease-${Date.now()}`,
        ownerId: leaseInput.ownerId || uid,
        landlordUid: leaseInput.landlordUid || uid,
        createdAt: new Date().toISOString().slice(0, 10),
      };
      setLeases((prev) => [newLease, ...prev]);
      await saveLeaseToFirestore(newLease);
      if (newLease.tenantUid && newLease.tenantUid !== uid) {
        void dispatchNotificationHelper({
          recipientUid: newLease.tenantUid,
          category: 'listing_update',
          title: `New Tenancy Lease Assigned`,
          body: `${newLease.landlordName} registered your lease for ${newLease.listingTitle}.`,
          link: '/tenant-portal',
          listingId: newLease.listingId,
        });
      }
      showToast(`Tenancy lease saved for ${newLease.tenantName}.`);
      return newLease;
    },
    [dispatchNotificationHelper, showToast, user.id]
  );

  const recordRentPayment = useCallback(
    (leaseId: string) => {
      const target = leases.find((l) => l.id === leaseId);
      setLeases((prev) =>
        prev.map((l) =>
          l.id === leaseId ? { ...l, paymentStatus: 'Paid', renewalStatus: 'Active' } : l
        )
      );
      void updateLeaseInFirestore(leaseId, {
        paymentStatus: 'Paid',
        renewalStatus: 'Active',
      }).catch(() => {});
      if (target) {
        recordActivityEvent({
          actorFirstName: (target.tenantName || 'Tenant').split(' ')[0],
          actionLabel: 'paid annual rent for',
          assetTitle: target.listingTitle,
          city: target.city,
          sector: 'properties',
          eventType: 'property_rental',
        });
        if (target.landlordUid && target.landlordUid !== user.id) {
          void dispatchNotificationHelper({
            recipientUid: target.landlordUid,
            category: 'booking_confirmation',
            title: `Annual Rent Settled (${target.listingTitle})`,
            body: `${target.tenantName} recorded annual rent escrow settlement.`,
            link: '/landlord-portal',
            listingId: target.listingId,
          });
        }
      }
      showToast('Annual rent & service charge payment recorded.');
    },
    [dispatchNotificationHelper, leases, recordActivityEvent, showToast, user.id]
  );

  const requestLeaseRenewal = useCallback(
    (leaseId: string) => {
      const target = leases.find((l) => l.id === leaseId);
      setLeases((prev) =>
        prev.map((l) =>
          l.id === leaseId ? { ...l, renewalStatus: 'Renewal Requested' } : l
        )
      );
      void updateLeaseInFirestore(leaseId, {
        renewalStatus: 'Renewal Requested',
      }).catch(() => {});
      if (target?.landlordUid && target.landlordUid !== user.id) {
        void dispatchNotificationHelper({
          recipientUid: target.landlordUid,
          category: 'listing_update',
          title: `Lease Renewal Requested`,
          body: `${target.tenantName} requested a lease renewal for ${target.listingTitle}.`,
          link: '/landlord-portal',
          listingId: target.listingId,
        });
      }
      showToast('Lease renewal request dispatched to landlord / property manager.', 'info');
    },
    [dispatchNotificationHelper, leases, showToast, user.id]
  );

  const addMaintenanceTicket = useCallback(
    (ticket: Omit<MaintenanceTicket, 'id' | 'createdAt' | 'status'>) => {
      const uid = auth.currentUser?.uid || user.id;
      const listing = listings.find((l) => l.id === ticket.listingId);
      const next: MaintenanceTicket = {
        ...ticket,
        id: `tkt-${Date.now()}`,
        ownerId: ticket.ownerId || uid,
        hostId: ticket.hostId || listing?.ownerId,
        status: 'Open',
        createdAt: new Date().toISOString().slice(0, 10),
      };
      setMaintenanceTickets((prev) => [next, ...prev]);
      void saveMaintenanceTicketToFirestore(next).catch(() => {});
      if (next.hostId && next.hostId !== uid) {
        void dispatchNotificationHelper({
          recipientUid: next.hostId,
          category: 'listing_update',
          title: `New Maintenance Request (${next.priority})`,
          body: `${next.reportedBy} reported "${next.issueTitle}" at ${next.listingTitle}.`,
          link: '/landlord-portal',
          listingId: next.listingId,
        });
      }
      showToast('Maintenance request logged and routed to property management.');
    },
    [dispatchNotificationHelper, listings, showToast, user.id]
  );

  const updateMaintenanceTicketStatus = useCallback(
    (ticketId: string, status: MaintenanceTicket['status']) => {
      const target = maintenanceTickets.find((t) => t.id === ticketId);
      setMaintenanceTickets((prev) =>
        prev.map((t) => (t.id === ticketId ? { ...t, status } : t))
      );
      void updateMaintenanceTicketStatusInFirestore(ticketId, status).catch(() => {});
      if (target?.ownerId && target.ownerId !== user.id) {
        void dispatchNotificationHelper({
          recipientUid: target.ownerId,
          category: 'listing_update',
          title: `Maintenance Update: ${status}`,
          body: `"${target.issueTitle}" is now marked ${status}.`,
          link: '/tenant-portal',
          listingId: target.listingId,
        });
      }
      showToast(`Maintenance ticket updated to ${status}.`, 'info');
    },
    [dispatchNotificationHelper, maintenanceTickets, showToast, user.id]
  );

  const addAgentLead = useCallback(
    (lead: Omit<AgentPipelineLead, 'id' | 'createdAt'>) => {
      const uid = auth.currentUser?.uid || user.id;
      const listing = listings.find((l) => l.id === lead.listingId);
      const next: AgentPipelineLead = {
        ...lead,
        id: `agt-${Date.now()}`,
        ownerId: lead.ownerId || uid,
        hostId: lead.hostId || listing?.ownerId,
        createdAt: new Date().toISOString().slice(0, 10),
      };
      setAgentLeads((prev) => [next, ...prev]);
      void saveAgentLeadToFirestore(next).catch(() => {});
      showToast(`Added ${lead.clientName} to your active agent deal pipeline.`);
    },
    [listings, showToast, user.id]
  );

  const advanceAgentLeadStage = useCallback(
    (leadId: string, stage: AgentPipelineLead['stage']) => {
      setAgentLeads((prev) =>
        prev.map((lead) => (lead.id === leadId ? { ...lead, stage } : lead))
      );
      void updateAgentLeadInFirestore(leadId, { stage }).catch(() => {});
      showToast(`Client deal moved to ${stage}.`, 'info');
    },
    [showToast]
  );

  const requestSmartRide = useCallback(
    async (input: {
      city: CityName;
      pickupAddress: string;
      dropoffDestination: string;
      vehicleClass: SmartRideVehicleClass;
      pickupDate: string;
      pickupTime: string;
      passengerName?: string;
      passengerPhone?: string;
      notes?: string;
    }): Promise<SmartRideBooking> => {
      const fbUser = auth.currentUser;
      if (!fbUser || !user.isAuthenticated) {
        setAuthModalOpen(true);
        throw new Error('Sign in first to book a verified Smart Ride pickup.');
      }
      const fareByClass: Record<SmartRideVehicleClass, number> = {
        'Economy Sedan': 12000,
        'Executive SUV': 28000,
        'Airport Shuttle': 22000,
        'Campus Shuttle': 6500,
      };
      const reference = `SA-RIDE-${Date.now().toString().slice(-6)}`;
      const ride: SmartRideBooking = {
        id: `ride-${Date.now()}`,
        ownerId: fbUser.uid,
        reference,
        passengerName: (input.passengerName || user.fullName || user.name || 'SMART ASSETZ Guest').slice(0, 120),
        passengerPhone: (input.passengerPhone || user.phone || '+2348063844056').slice(0, 40),
        city: input.city,
        pickupAddress: input.pickupAddress.trim().slice(0, 240),
        dropoffDestination: input.dropoffDestination.trim().slice(0, 240),
        vehicleClass: input.vehicleClass,
        pickupDate: input.pickupDate,
        pickupTime: input.pickupTime,
        estimatedFareNaira: fareByClass[input.vehicleClass] ?? 12000,
        status: 'Requested',
        notes: input.notes?.trim() ? input.notes.trim().slice(0, 400) : undefined,
        createdAt: new Date().toISOString(),
      };
      setSmartRides((prev) => [ride, ...prev]);
      await saveSmartRideToFirestore(ride);
      void dispatchNotificationHelper({
        recipientUid: fbUser.uid,
        category: 'booking_confirmation',
        title: `Smart Ride Requested (${reference})`,
        body: `${ride.vehicleClass} pickup in ${ride.city} on ${ride.pickupDate} at ${ride.pickupTime}.`,
        link: '/account?tab=bookings',
      });
      showToast(`Smart Ride request ${reference} saved!`);
      return ride;
    },
    [dispatchNotificationHelper, showToast, user.fullName, user.isAuthenticated, user.name, user.phone]
  );

  const updateSmartRideStatus = useCallback(
    (rideId: string, status: SmartRideBooking['status']) => {
      setSmartRides((prev) =>
        prev.map((r) => (r.id === rideId ? { ...r, status } : r))
      );
      void updateSmartRideStatusInFirestore(rideId, status).catch(() => {});
      showToast(`Smart Ride status updated to ${status}.`, 'info');
    },
    [showToast]
  );

  // ======================== LIVE FIREBASE AUTH ACTIONS ========================
  const sendVerificationOtpAndLink = useCallback(async () => {
    const fbUser = auth.currentUser;
    if (!fbUser || !fbUser.email) {
      throw new Error('Sign in with an email account first.');
    }

    let channel = 'firebase_link_fallback';
    let cooldownSec = 60;
    let reason = '';
    let serverEmailDispatched = false;

    try {
      const headers = await getAuthBearerHeaders();
      const resp = await fetch('/api/auth/otp/send', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', ...headers },
        body: JSON.stringify({ email: fbUser.email }),
      });
      const data = await safeReadJson<{
        channel?: string;
        cooldownSec?: number;
        reason?: string;
        otpChallengeToken?: string;
      }>(resp);
      if (!resp.ok) {
        throw new Error(data.error || 'Could not dispatch verification email.');
      }
      if (data.otpChallengeToken) {
        otpChallengeTokenRef.current = data.otpChallengeToken;
      }
      channel = data.channel || 'firebase_link_fallback';
      cooldownSec = data.cooldownSec || 60;
      reason = data.reason || '';
      serverEmailDispatched = channel === 'email_otp';
    } catch (err) {
      if (err instanceof Error && err.message.includes('Please wait')) {
        throw err;
      }
    }

    let firebaseLinkSent = false;
    let firebaseLinkError = '';

    if (!fbUser.emailVerified && !serverEmailDispatched) {
      // Ensure auth token is fresh right after email/password registration
      await fbUser.getIdToken(true).catch(() => {});

      const actionUrl =
        typeof window !== 'undefined'
          ? `${window.location.origin}/auth/action`
          : 'https://app.aysmartinvestmentltd.com/auth/action';

      const trySendVerification = async () => {
        try {
          await sendEmailVerification(fbUser, {
            url: actionUrl,
            handleCodeInApp: false,
          });
          return true;
        } catch (firstErr) {
          const code =
            typeof firstErr === 'object' && firstErr !== null && 'code' in firstErr
              ? String((firstErr as { code?: unknown }).code)
              : '';
          if (code === 'auth/unauthorized-continue-uri' || code === 'auth/invalid-continue-uri') {
            try {
              await sendEmailVerification(fbUser, {
                url: 'https://app.aysmartinvestmentltd.com/auth/action',
                handleCodeInApp: false,
              });
              return true;
            } catch {
              await sendEmailVerification(fbUser);
              return true;
            }
          }
          throw firstErr;
        }
      };

      try {
        firebaseLinkSent = await trySendVerification();
      } catch (err) {
        const code =
          typeof err === 'object' && err !== null && 'code' in err
            ? String((err as { code?: unknown }).code)
            : '';
        if (code === 'auth/too-many-requests') {
          firebaseLinkError =
            'Verification email rate-limited. Wait 60 seconds and tap Resend Code, or check Spam/Promotions.';
        } else if (code === 'auth/unauthorized-domain') {
          firebaseLinkError = `Domain (${window.location.hostname}) must be allowlisted in Firebase Auth Authorized Domains before Firebase can send verification emails from this URL.`;
        } else if (code === 'auth/network-request-failed') {
          firebaseLinkError =
            'Network connection was interrupted while sending your verification email. Tap Resend Code to retry.';
        } else {
          firebaseLinkError =
            err instanceof Error
              ? err.message
              : 'Could not send verification email right now. Please tap Resend Code.';
        }
      }
    }

    const emailDispatched = serverEmailDispatched || firebaseLinkSent || Boolean(fbUser.emailVerified);
    if (!emailDispatched) {
      return {
        channel: 'link_failed',
        cooldownSec: 0,
        reason: firebaseLinkError || 'Verification link could not be sent. Tap Resend Code to try again.',
        emailDispatched: false,
      };
    }

    return {
      channel: serverEmailDispatched ? 'email_otp' : 'firebase_link_fallback',
      cooldownSec,
      reason: reason || 'Verification link dispatched to your email inbox.',
      emailDispatched: true,
    };
  }, []);

  const requestPasswordReset = useCallback(
    async (emailInput: string): Promise<{ channel: 'resend' | 'firebase_email' }> => {
      const cleanEmail = emailInput.trim().toLowerCase();
      if (!cleanEmail || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) {
        throw new Error('Enter a valid email address.');
      }

      try {
        const resp = await fetch('/api/auth/password-reset', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ email: cleanEmail }),
        });
        const data = await safeReadJson<{ ok?: boolean; channel?: string }>(resp);
        if (!resp.ok) {
          throw new Error(data.error || 'Unable to dispatch password reset email.');
        }
        if (data.channel === 'resend') {
          showToast('Password reset verification link sent. Check your email inbox.', 'info');
          return { channel: 'resend' };
        }
      } catch (err) {
        if (err instanceof Error && err.message.includes('Too many requests')) {
          throw err;
        }
      }

      const resetActionUrl =
        typeof window !== 'undefined'
          ? `${window.location.origin}/auth/action`
          : 'https://app.aysmartinvestmentltd.com/auth/action';

      try {
        await sendPasswordResetEmail(auth, cleanEmail, {
          url: resetActionUrl,
          handleCodeInApp: false,
        });
      } catch (err) {
        const code =
          typeof err === 'object' && err !== null && 'code' in err
            ? String((err as { code?: unknown }).code)
            : '';
        if (code === 'auth/unauthorized-continue-uri' || code === 'auth/invalid-continue-uri') {
          try {
            await sendPasswordResetEmail(auth, cleanEmail, {
              url: 'https://app.aysmartinvestmentltd.com/auth/action',
              handleCodeInApp: false,
            });
          } catch {
            await sendPasswordResetEmail(auth, cleanEmail);
          }
        } else {
          throw err;
        }
      }
      showToast('Password reset verification link sent. Check your email inbox.', 'info');
      return { channel: 'firebase_email' };
    },
    [showToast]
  );

  const registerWithEmailPassword = useCallback(
    async ({
      fullName,
      email,
      password,
      phone,
      intent,
      partnerCategories = [],
    }: {
      fullName: string;
      email: string;
      password: string;
      phone: string;
      intent: UserIntent;
      partnerCategories?: SectorType[];
    }) => {
      const task = (async () => {
        try {
          await setPersistence(auth, browserLocalPersistence);
        } catch {
          // Embedded mobile browser fallback keeps default in-memory/session persistence
        }
        const cleanEmail = email.trim().toLowerCase();
        const cleanName = fullName.trim();
        const cred = await createUserWithEmailAndPassword(auth, cleanEmail, password);
        if (cleanName) {
          await updateProfile(cred.user, { displayName: cleanName });
        }
        const preferredPortalRole = intentToPartnerRole(intent);
        const role = intentToSystemRole(intent);

        try {
          window.localStorage.setItem(USER_INTENT_STORAGE_KEY, intent);
        } catch {
          // ignore
        }

        const profile = await ensureUserProfileDoc({
          uid: cred.user.uid,
          email: cleanEmail,
          fullName: cleanName || cleanEmail.split('@')[0],
          phone: phone.trim(),
          role,
          partnerCategories,
          preferredPortalRole,
          authProvider: 'password',
          emailVerified: cred.user.emailVerified,
        });

        hydrateUserFromProfile(profile, cred.user, false);
        recordActivityEvent({
          actorFirstName: (cleanName.split(' ')[0] || 'Member').slice(0, 32),
          actionLabel: 'just joined SMART ASSETZ as',
          assetTitle: intent,
          city: 'Nigeria',
          sector: partnerCategories[0] || 'properties',
          eventType: 'user_signup',
          targetPath: partnerCategories.length > 0 ? '/onboarding' : '/search',
        });
        const otpRes = await sendVerificationOtpAndLink();
        return {
          otpChannel: otpRes.channel,
          reason: otpRes.reason,
          emailDispatched: otpRes.emailDispatched,
        };
      })();

      activeSignupPromiseRef.current = task;
      try {
        return await task;
      } finally {
        if (activeSignupPromiseRef.current === task) {
          activeSignupPromiseRef.current = null;
        }
      }
    },
    [hydrateUserFromProfile, sendVerificationOtpAndLink, recordActivityEvent]
  );

  const loginWithEmailPassword = useCallback(
    async (
      email: string,
      password: string,
      rememberMe = true
    ): Promise<{ requires2fa?: boolean }> => {
      try {
        await setPersistence(
          auth,
          rememberMe ? browserLocalPersistence : browserSessionPersistence
        );
      } catch {
        // Embedded mobile Safari iframe storage fallback
      }
      const cleanEmail = email.trim().toLowerCase();
      let cred;
      try {
        cred = await signInWithEmailAndPassword(auth, cleanEmail, password);
      } catch (err) {
        const code =
          typeof err === 'object' && err !== null && 'code' in err
            ? String((err as { code?: unknown }).code)
            : '';
        if (code === 'auth/network-request-failed') {
          await new Promise((resolve) => setTimeout(resolve, 350));
          cred = await signInWithEmailAndPassword(auth, cleanEmail, password);
        } else {
          throw err;
        }
      }
      const existingProfile = await fetchUserProfileDoc(cred.user.uid);
      const profile =
        existingProfile ||
        (await ensureUserProfileDoc({
          uid: cred.user.uid,
          email: cred.user.email || email.trim().toLowerCase(),
          fullName: cred.user.displayName || 'AYSMART Member',
          authProvider: 'password',
          emailVerified: cred.user.emailVerified,
        }));
      hydrateUserFromProfile(profile, cred.user, true);

      if (rememberMe) {
        const rememberedEntry = {
          uid: cred.user.uid,
          email: profile.email || cred.user.email || email.trim().toLowerCase(),
          fullName: profile.fullName || cred.user.displayName || 'AYSMART Member',
          avatarUrl: profile.avatarUrl,
          credentialId: profile.biometricCredentialId,
          biometricReady: Boolean(profile.biometricEnabled),
          savedAt: new Date().toISOString(),
        };
        saveRememberedAccount(rememberedEntry);
        setRememberedAccount(rememberedEntry);
      } else {
        clearRememberedAccount();
        setRememberedAccount(null);
      }

      if (profile.twoFactorEnabled) {
        setPending2fa(true);
        await sendVerificationOtpAndLink().catch(() => {});
        showToast('Two-Factor Verification enabled — enter the 6-digit code sent to your email.', 'info');
        return { requires2fa: true };
      }

      if (cred.user.emailVerified || profile.emailOtpVerified) {
        setAuthModalOpen(false);
        showToast(`Welcome back, ${profile.fullName}!`);
      } else {
        showToast('Verify your email / 6-digit code to unlock bookings and listings.', 'info');
      }
      return { requires2fa: false };
    },
    [hydrateUserFromProfile, sendVerificationOtpAndLink, showToast]
  );

  const syncGoogleAuthUser = useCallback(
    async (fbUser: User, accessToken: string | null, intent?: UserIntent) => {
      setWorkspaceToken(accessToken);
      const chosenIntent = intent || user.intent || 'Buyer/Tenant';
      try {
        window.localStorage.setItem(USER_INTENT_STORAGE_KEY, chosenIntent);
      } catch {
        // ignore
      }

      const existing = await fetchUserProfileDoc(fbUser.uid);
      const profile =
        existing ||
        (await ensureUserProfileDoc({
          uid: fbUser.uid,
          email: fbUser.email || '',
          fullName: fbUser.displayName || 'AYSMART Partner',
          role: intentToSystemRole(chosenIntent),
          preferredPortalRole: intentToPartnerRole(chosenIntent),
          authProvider: 'google',
          emailVerified: fbUser.emailVerified,
        }));

      hydrateUserFromProfile(profile, fbUser, true);
      if (!existing) {
        recordActivityEvent({
          actorFirstName: (profile.fullName.split(' ')[0] || 'Member').slice(0, 32),
          actionLabel: 'joined SMART ASSETZ as',
          assetTitle: chosenIntent,
          city: 'Nigeria',
          sector: 'properties',
          eventType: 'user_signup',
          targetPath: '/search',
        });
      }
      // Auto-settle any pending referral code immediately since Google accounts are verified
      void (async () => {
        try {
          const pending =
            typeof window !== 'undefined'
              ? window.localStorage.getItem('sa_pending_referral_code') || ''
              : '';
          if (pending) {
            const res = await applyReferralCodeClientFallback(
              fbUser.uid,
              profile.fullName || fbUser.displayName || 'Member',
              pending,
              referralConfig,
              true
            );
            window.localStorage.removeItem('sa_pending_referral_code');
            setPendingReferralCode('');
            if (res.credited) {
              showToast(res.message, 'success');
            }
          } else {
            await claimPendingReferralCoinsClient(
              fbUser.uid,
              profile.fullName || fbUser.displayName || 'Member'
            );
          }
        } catch {
          // non-blocking
        }
      })();
      const rememberedEntry = {
        uid: fbUser.uid,
        email: profile.email || fbUser.email || '',
        fullName: profile.fullName || fbUser.displayName || 'AYSMART Member',
        avatarUrl: profile.avatarUrl || fbUser.photoURL || undefined,
        credentialId: profile.biometricCredentialId,
        biometricReady: Boolean(profile.biometricEnabled),
        savedAt: new Date().toISOString(),
      };
      saveRememberedAccount(rememberedEntry);
      setRememberedAccount(rememberedEntry);
      setAuthModalOpen(false);
      showToast(`Signed in with Google as ${profile.fullName}.`);
    },
    [user.intent, hydrateUserFromProfile, showToast, recordActivityEvent, referralConfig]
  );

  const connectGoogleWorkspace = useCallback(
    async (intent?: UserIntent): Promise<string | null> => {
      try {
        await setPersistence(auth, browserLocalPersistence);
        const result = await signInWithPopup(auth, googleWorkspaceProvider);
        const credential = GoogleAuthProvider.credentialFromResult(result);
        const accessToken = credential?.accessToken ?? null;
        setCachedWorkspaceToken(accessToken);
        await syncGoogleAuthUser(result.user, accessToken, intent);
        return accessToken;
      } catch (err) {
        const raw = err instanceof Error ? err.message : '';
        const message = raw.toLowerCase().includes('access_denied')
          ? 'Optional Google Drive/Calendar sync requires Google OAuth verification. Standard Google Sign-In works normally.'
          : raw || 'Google Workspace connection was cancelled.';
        showToast(message, 'error');
        return null;
      }
    },
    [showToast, syncGoogleAuthUser]
  );

  const loginWithApple = useCallback(
    async (intent?: UserIntent) => {
      await setPersistence(auth, browserLocalPersistence);
      try {
        const result = await signInWithPopup(auth, appleProvider);
        const chosenIntent = intent || user.intent || 'Buyer/Tenant';
        const existing = await fetchUserProfileDoc(result.user.uid);
        const profile =
          existing ||
          (await ensureUserProfileDoc({
            uid: result.user.uid,
            email: result.user.email || '',
            fullName: result.user.displayName || 'Apple ID Member',
            role: intentToSystemRole(chosenIntent),
            preferredPortalRole: intentToPartnerRole(chosenIntent),
            authProvider: 'apple',
            emailVerified: true,
          }));
        hydrateUserFromProfile(profile, result.user, true);
        if (!existing) {
          recordActivityEvent({
            actorFirstName: (profile.fullName.split(' ')[0] || 'Member').slice(0, 32),
            actionLabel: 'joined SMART ASSETZ as',
            assetTitle: chosenIntent,
            city: 'Nigeria',
            sector: 'properties',
            eventType: 'user_signup',
            targetPath: '/search',
          });
        }
        void (async () => {
          try {
            const pending =
              typeof window !== 'undefined'
                ? window.localStorage.getItem('sa_pending_referral_code') || ''
                : '';
            if (pending) {
              const res = await applyReferralCodeClientFallback(
                result.user.uid,
                profile.fullName || result.user.displayName || 'Member',
                pending,
                referralConfig,
                true
              );
              window.localStorage.removeItem('sa_pending_referral_code');
              setPendingReferralCode('');
              if (res.credited) showToast(res.message, 'success');
            }
          } catch {
            // non-blocking
          }
        })();
        setAuthModalOpen(false);
        showToast(`Signed in with Apple as ${profile.fullName}.`);
      } catch (err) {
        const code =
          typeof err === 'object' && err !== null && 'code' in err
            ? String((err as { code?: unknown }).code)
            : '';
        if (
          code === 'auth/operation-not-allowed' ||
          code === 'auth/invalid-credential' ||
          code === 'auth/configuration-not-found'
        ) {
          throw new Error(
            'Sign in with Apple is currently being activated. Please sign up with Email & Password below.'
          );
        }
        throw err;
      }
    },
    [user.intent, hydrateUserFromProfile, showToast, recordActivityEvent, referralConfig]
  );

  const loginWithFacebook = useCallback(
    async (intent?: UserIntent) => {
      await setPersistence(auth, browserLocalPersistence);
      try {
        const result = await signInWithPopup(auth, facebookProvider);
        const chosenIntent = intent || user.intent || 'Buyer/Tenant';
        const existing = await fetchUserProfileDoc(result.user.uid);
        const profile =
          existing ||
          (await ensureUserProfileDoc({
            uid: result.user.uid,
            email: result.user.email || '',
            fullName: result.user.displayName || 'Facebook Member',
            role: intentToSystemRole(chosenIntent),
            preferredPortalRole: intentToPartnerRole(chosenIntent),
            authProvider: 'facebook',
            emailVerified: true,
          }));
        hydrateUserFromProfile(profile, result.user, true);
        if (!existing) {
          recordActivityEvent({
            actorFirstName: (profile.fullName.split(' ')[0] || 'Member').slice(0, 32),
            actionLabel: 'joined SMART ASSETZ as',
            assetTitle: chosenIntent,
            city: 'Nigeria',
            sector: 'properties',
            eventType: 'user_signup',
            targetPath: '/search',
          });
        }
        void (async () => {
          try {
            const pending =
              typeof window !== 'undefined'
                ? window.localStorage.getItem('sa_pending_referral_code') || ''
                : '';
            if (pending) {
              const res = await applyReferralCodeClientFallback(
                result.user.uid,
                profile.fullName || result.user.displayName || 'Member',
                pending,
                referralConfig,
                true
              );
              window.localStorage.removeItem('sa_pending_referral_code');
              setPendingReferralCode('');
              if (res.credited) showToast(res.message, 'success');
            }
          } catch {
            // non-blocking
          }
        })();
        setAuthModalOpen(false);
        showToast(`Signed in with Facebook as ${profile.fullName}.`);
      } catch (err) {
        const code =
          typeof err === 'object' && err !== null && 'code' in err
            ? String((err as { code?: unknown }).code)
            : '';
        if (
          code === 'auth/operation-not-allowed' ||
          code === 'auth/invalid-credential' ||
          code === 'auth/configuration-not-found'
        ) {
          throw new Error(
            'Facebook sign-in is being activated on this project. Sign up with Email & Password right below.'
          );
        }
        throw err;
      }
    },
    [user.intent, hydrateUserFromProfile, showToast, recordActivityEvent, referralConfig]
  );

  const verifyEmailOtpCode = useCallback(
    async (code: string) => {
      const fbUser = auth.currentUser;
      if (!fbUser) {
        throw new Error('Sign in first to verify your code.');
      }
      const headers = await getAuthBearerHeaders();
      const resp = await fetch('/api/auth/otp/verify', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', ...headers },
        body: JSON.stringify({
          code: code.trim(),
          otpChallengeToken: otpChallengeTokenRef.current || undefined,
        }),
      });
      const data = await safeReadJson(resp);
      if (!resp.ok) {
        throw new Error(data.error || 'Verification failed. Please check the 6-digit code.');
      }
      await fbUser.reload();
      await syncUserVerificationFlags(fbUser.uid, {
        emailVerified: true,
        emailOtpVerified: true,
      }).catch(() => {});
      setPending2fa(false);
      setUser((prev) => ({
        ...prev,
        emailOtpVerified: true,
        emailVerified: true,
      }));
      setAuthModalOpen(false);
      // Settle any pending Smart Coins referral reward now that email OTP is verified
      void (async () => {
        try {
          const pending =
            typeof window !== 'undefined'
              ? window.localStorage.getItem('sa_pending_referral_code') || ''
              : '';
          if (pending) {
            const res = await applyReferralCodeClientFallback(
              fbUser.uid,
              fbUser.displayName || 'Member',
              pending,
              referralConfig,
              true
            );
            window.localStorage.removeItem('sa_pending_referral_code');
            setPendingReferralCode('');
            if (res.credited) showToast(res.message, 'success');
            return;
          }
          const claimRes = await claimPendingReferralCoinsClient(
            fbUser.uid,
            fbUser.displayName || 'Member'
          );
          if (claimRes.credited && claimRes.bonusCoins) {
            showToast(`+${claimRes.bonusCoins.toLocaleString()} Smart Coins welcome bonus credited!`, 'success');
          }
        } catch {
          // non-blocking
        }
      })();
      navigate('/account?tab=profile');
      showToast('Email verified! Welcome to Smart Assetz.');
    },
    [navigate, showToast, referralConfig]
  );

  const refreshEmailVerificationStatus = useCallback(async (): Promise<boolean> => {
    const fbUser = auth.currentUser;
    if (!fbUser) return false;
    await fbUser.reload();
    if (fbUser.emailVerified) {
      await syncUserVerificationFlags(fbUser.uid, {
        emailVerified: true,
        emailOtpVerified: true,
      }).catch(() => {});
      setPending2fa(false);
      setUser((prev) => ({ ...prev, emailVerified: true, emailOtpVerified: true }));
      void (async () => {
        try {
          const pending =
            typeof window !== 'undefined'
              ? window.localStorage.getItem('sa_pending_referral_code') || ''
              : '';
          if (pending) {
            const res = await applyReferralCodeClientFallback(
              fbUser.uid,
              fbUser.displayName || 'Member',
              pending,
              referralConfig,
              true
            );
            window.localStorage.removeItem('sa_pending_referral_code');
            setPendingReferralCode('');
            if (res.credited) showToast(res.message, 'success');
            return;
          }
          const claimRes = await claimPendingReferralCoinsClient(
            fbUser.uid,
            fbUser.displayName || 'Member'
          );
          if (claimRes.credited && claimRes.bonusCoins) {
            showToast(`+${claimRes.bonusCoins.toLocaleString()} Smart Coins welcome bonus credited!`, 'success');
          }
        } catch {
          // non-blocking
        }
      })();
      navigate('/account?tab=profile');
      showToast('Email verification confirmed! Welcome to Smart Assetz.');
      return true;
    }
    return false;
  }, [navigate, showToast, referralConfig]);

  const changeAccountPassword = useCallback(
    async (currentPassword: string, newPassword: string) => {
      const fbUser = auth.currentUser;
      if (!fbUser || !fbUser.email) {
        throw new Error('You must be signed in with an email/password account.');
      }
      const cred = EmailAuthProvider.credential(fbUser.email, currentPassword);
      await reauthenticateWithCredential(fbUser, cred);
      await updatePassword(fbUser, newPassword);
      showToast('Password updated successfully.');
    },
    [showToast]
  );

  const updateUserAvatar = useCallback(
    async (avatarUrl: string) => {
      const fbUser = auth.currentUser;
      if (!fbUser) {
        showToast('Sign in to update your profile photo.', 'error');
        return;
      }
      await updateUserPartnerOnboardingInFirestore(fbUser.uid, { avatarUrl });
      setUser((prev) => ({ ...prev, avatarUrl }));
      if (rememberedAccount && rememberedAccount.uid === fbUser.uid) {
        const updated = {
          ...rememberedAccount,
          avatarUrl,
          savedAt: new Date().toISOString(),
        };
        saveRememberedAccount(updated);
        setRememberedAccount(updated);
      }
      showToast('Profile avatar updated!');
    },
    [rememberedAccount, showToast]
  );

  const toggleTwoFactor = useCallback(
    async (enabled: boolean) => {
      const fbUser = auth.currentUser;
      if (!fbUser) return;
      await updateUserPartnerOnboardingInFirestore(fbUser.uid, { twoFactorEnabled: enabled });
      setUser((prev) => ({ ...prev, twoFactorEnabled: enabled }));
      showToast(
        enabled
          ? 'Two-Factor Authentication (2FA) enabled for sign-ins.'
          : 'Two-Factor Authentication disabled.',
        'info'
      );
    },
    [showToast]
  );

  const enableBiometricUnlock = useCallback(async () => {
    const fbUser = auth.currentUser;
    if (!fbUser) {
      throw new Error('Sign in first to enable Face ID / Fingerprint unlock.');
    }
    const enrollResult = await enrollDeviceBiometric(
      fbUser.uid,
      user.email || fbUser.email || '',
      user.fullName || fbUser.displayName || 'AYSMART Member'
    );
    if (!enrollResult.ok || !enrollResult.credentialId) {
      throw new Error(enrollResult.message || 'Unable to register device biometrics.');
    }
    const credentialId = enrollResult.credentialId;
    await updateUserPartnerOnboardingInFirestore(fbUser.uid, {
      biometricEnabled: true,
      biometricCredentialId: credentialId,
    });
    const rememberedEntry = {
      uid: fbUser.uid,
      email: user.email || fbUser.email || '',
      fullName: user.fullName || fbUser.displayName || 'AYSMART Member',
      avatarUrl: user.avatarUrl,
      credentialId,
      biometricReady: true,
      savedAt: new Date().toISOString(),
    };
    saveRememberedAccount(rememberedEntry);
    setRememberedAccount(rememberedEntry);
    setUser((prev) => ({
      ...prev,
      biometricEnabled: true,
      biometricCredentialId: credentialId,
    }));
    showToast('Biometric Unlock (Face ID / Fingerprint / Device Passcode) enabled!');
  }, [user.email, user.fullName, user.avatarUrl, showToast]);

  const unlockWithBiometrics = useCallback(async (): Promise<boolean> => {
    const acc = getRememberedAccount();
    if (!acc) {
      throw new Error('No remembered account saved on this device yet.');
    }
    const check = await unlockWithDeviceBiometric(acc.credentialId);
    if (!check.verified) {
      throw new Error(check.message || 'Biometric unlock could not be verified.');
    }
    if (auth.currentUser) {
      const existingProfile = await fetchUserProfileDoc(auth.currentUser.uid);
      if (existingProfile) {
        hydrateUserFromProfile(existingProfile, auth.currentUser, true);
      }
      setAuthModalOpen(false);
      showToast(`Unlocked with device biometrics — Welcome back, ${acc.fullName}!`);
      return true;
    }
    return false;
  }, [hydrateUserFromProfile, showToast]);

  const clearRememberedDevice = useCallback(() => {
    clearRememberedAccount();
    setRememberedAccount(null);
    showToast('Removed remembered account from this device.', 'info');
  }, [showToast]);

  const validateBvn = useCallback(
    async (params: {
      bvn: string;
      nubanAccount?: string;
      bankCode?: string;
      firstName?: string;
      lastName?: string;
    }) => {
      const headers = await getAuthBearerHeaders();
      const resp = await fetch('/api/bvn/validate', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', ...headers },
        body: JSON.stringify(params),
      });
      const data = await safeReadJson<{ verified?: boolean; mode?: string; message?: string }>(resp);
      if (!resp.ok || !data.verified) {
        throw new Error(data.error || 'Could not validate BVN.');
      }
      if (auth.currentUser) {
        await updateUserPartnerOnboardingInFirestore(auth.currentUser.uid, {
          bvn: params.bvn,
          bvnVerified: true,
        }).catch(() => {});
      }
      setUser((prev) => ({ ...prev, bvn: params.bvn, bvnVerified: true }));
      return {
        verified: true,
        mode: String(data.mode || 'verified'),
        message: String(data.message || 'BVN validated successfully.'),
      };
    },
    []
  );

  const deleteUserAccount = useCallback(
    async (currentPassword?: string) => {
      const fbUser = auth.currentUser;
      if (!fbUser) {
        throw new Error('Sign in first to manage your account.');
      }

      // 1. Check active/upcoming bookings and unsettled payouts
      try {
        const headers = await getAuthBearerHeaders();
        const resp = await fetch('/api/users/me/delete-check', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', ...headers },
        });
        const data = await safeReadJson<{ allowed?: boolean; blockingReason?: string }>(resp);
        if (resp.ok && data.allowed === false) {
          throw new Error(data.blockingReason || 'Active booking or unsettled payout blocks account deletion.');
        }
      } catch (err) {
        if (err instanceof Error && (err.message.includes('booking') || err.message.includes('payout'))) {
          throw err;
        }
      }

      const clientCheck = await checkUserHasBlockingBookingsOrPayouts(fbUser.uid);
      if (!clientCheck.allowed) {
        throw new Error(clientCheck.reason || 'Active booking or unsettled payout blocks account deletion.');
      }

      // 2. Re-authenticate strictly before permanent deletion
      const providerId = fbUser.providerData[0]?.providerId || 'password';
      if (providerId === 'password') {
        if (!currentPassword || !fbUser.email) {
          throw new Error('Enter your current password to confirm permanent account deletion.');
        }
        const cred = EmailAuthProvider.credential(fbUser.email, currentPassword);
        await reauthenticateWithCredential(fbUser, cred);
      } else if (providerId.includes('google')) {
        await reauthenticateWithPopup(fbUser, googleProvider);
      } else if (providerId.includes('apple')) {
        await reauthenticateWithPopup(fbUser, appleProvider);
      }

      // 3. Tear down active user listeners before deleting profile & account
      workspaceCleanupRef.current?.();
      workspaceCleanupRef.current = null;
      await deleteUserProfileDocInFirestore(fbUser.uid);
      await deleteUser(fbUser);
      clearRememberedAccount();
      setRememberedAccount(null);
      setWorkspaceToken(null);
      setUser(DEFAULT_USER);
      navigate('/');
      showToast('Your account and profile data have been permanently deleted.', 'info');
    },
    [navigate, showToast]
  );

  const logoutUser = useCallback(async () => {
    workspaceCleanupRef.current?.();
    workspaceCleanupRef.current = null;
    try {
      await googleSignOut();
    } catch {
      await auth.signOut();
    }
    setWorkspaceToken(null);
    setPending2fa(false);
    setUser((prev) => ({ ...DEFAULT_USER, intent: prev.intent, isAuthenticated: false }));
    setBookings([]);
    setInspections([]);
    setOffers([]);
    setLeases([]);
    setMaintenanceTickets([]);
    setAgentLeads([]);
    setSmartRides([]);
    setNotificationsList([]);
    setNotificationInboxOpen(false);
    setWallet(null);
    setWalletTransactions([]);
    setReferrals([]);
    setWalletIamNote('');
    showToast('Signed out of your AY SMART INVESTMENT account.', 'info');
  }, [showToast]);

  const refreshWallet = useCallback(async () => {
    const fbUser = auth.currentUser;
    if (!fbUser) return;
    const headers = await getAuthBearerHeaders();
    const [walletResp, catalogResp] = await Promise.all([
      fetch('/api/wallet/me', { headers }),
      fetch('/api/vtu/catalog', { headers }),
    ]);
    if (walletResp.ok) {
      const data = await safeReadJson<{
        wallet?: WalletAccount;
        transactions?: WalletTransaction[];
        referrals?: ReferralRecord[];
        config?: ReferralConfig;
        referralCode?: string;
        iamNote?: string;
      }>(walletResp);
      if (data.wallet) setWallet(data.wallet);
      if (data.config) setReferralConfig(data.config);
      if (data.iamNote) setWalletIamNote(data.iamNote);
      if (Array.isArray(data.transactions)) setWalletTransactions(data.transactions);
      if (Array.isArray(data.referrals)) setReferrals(data.referrals);
    }
    if (catalogResp.ok) {
      setVtuCatalog((await catalogResp.json()) as VtuCatalogResponse);
    }
  }, []);

  const applyReferralCode = useCallback(
    async (rawCode: string): Promise<{ ok: boolean; credited?: boolean; message: string }> => {
      const fbUser = auth.currentUser;
      const code = rawCode.trim().toUpperCase().replace(/[^A-Z0-9_-]/g, '');
      if (!code || code.length < 4) {
        return { ok: false, message: 'Enter a valid referral code (e.g., SA-XXXXXX).' };
      }
      if (!fbUser) {
        try {
          window.localStorage.setItem('sa_pending_referral_code', code);
        } catch {
          // ignore
        }
        setPendingReferralCode(code);
        return {
          ok: true,
          message: `Code ${code} saved! Sign up to unlock +${referralConfig.refereeBonusCoins.toLocaleString()} Smart Coins.`,
        };
      }

      const isVerifiedNow = Boolean(
        fbUser.emailVerified || user.emailVerified || user.emailOtpVerified
      );

      // In Smart Coins mode, settle directly & atomically in Cloud Firestore
      if (referralConfig.rewardMode !== 'NGN_VTU') {
        try {
          const result = await applyReferralCodeClientFallback(
            fbUser.uid,
            user.name || fbUser.displayName || 'Member',
            code,
            referralConfig,
            isVerifiedNow
          );
          setReferrals((prev) => [result.record, ...prev.filter((r) => r.id !== result.record.id)]);
          try {
            window.localStorage.removeItem('sa_pending_referral_code');
          } catch {
            // ignore
          }
          setPendingReferralCode('');
          if (result.credited) {
            showToast(result.message, 'success');
          }
          return {
            ok: true,
            credited: result.credited,
            message: result.message,
          };
        } catch (err) {
          return {
            ok: false,
            message: err instanceof Error ? err.message : 'Could not apply referral code.',
          };
        }
      }

      const headers = await getAuthBearerHeaders();
      const resp = await fetch('/api/referrals/apply', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', ...headers },
        body: JSON.stringify({ code }),
      });
      const data = await safeReadJson<{
        ok?: boolean;
        credited?: boolean;
        message?: string;
        error?: string;
        referral?: ReferralRecord;
      }>(resp);

      if (resp.ok && data.ok) {
        try {
          window.localStorage.removeItem('sa_pending_referral_code');
        } catch {
          // ignore
        }
        setPendingReferralCode('');
        await refreshWallet();
        return {
          ok: true,
          credited: Boolean(data.credited),
          message: String(data.message || 'Referral code applied!'),
        };
      }

      if (resp.status === 503) {
        try {
          const result = await applyReferralCodeClientFallback(
            fbUser.uid,
            user.name || fbUser.displayName || 'Member',
            code,
            referralConfig,
            isVerifiedNow
          );
          setReferrals((prev) => [result.record, ...prev.filter((r) => r.id !== result.record.id)]);
          try {
            window.localStorage.removeItem('sa_pending_referral_code');
          } catch {
            // ignore
          }
          setPendingReferralCode('');
          return {
            ok: true,
            credited: result.credited,
            message: result.message,
          };
        } catch (err) {
          return {
            ok: false,
            message: err instanceof Error ? err.message : 'Could not apply referral code.',
          };
        }
      }

      return { ok: false, message: String(data.error || 'Could not apply referral code.') };
    },
    [refreshWallet, referralConfig, user.name, user.emailVerified, user.emailOtpVerified, showToast]
  );

  const claimPendingReferralRewards = useCallback(async () => {
    const fbUser = auth.currentUser;
    if (!fbUser) return { credited: false, reason: 'UNAUTHENTICATED' };

    if (referralConfig.rewardMode !== 'NGN_VTU') {
      try {
        const res = await claimPendingReferralCoinsClient(
          fbUser.uid,
          user.name || fbUser.displayName || 'Member'
        );
        if (res.credited && res.bonusCoins) {
          showToast(`+${res.bonusCoins.toLocaleString()} Smart Coins credited to your wallet!`);
        }
        return { credited: res.credited, reason: res.reason };
      } catch (err) {
        return {
          credited: false,
          reason: err instanceof Error ? err.message : 'COULD_NOT_CLAIM',
        };
      }
    }

    const headers = await getAuthBearerHeaders();
    const resp = await fetch('/api/referrals/claim-verified', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', ...headers },
    });
    const data = await safeReadJson<{ credited?: boolean; reason?: string; error?: string }>(resp);
    if (resp.ok && data.credited) {
      await refreshWallet();
      showToast('Referral reward credited to your wallet!');
    }
    return { credited: Boolean(data.credited), reason: data.reason || data.error };
  }, [refreshWallet, showToast, referralConfig.rewardMode, user.name]);

  const purchaseAirtimeOrData = useCallback(
    async (input: {
      serviceType: VtuServiceType;
      network: MobileNetworkCode;
      phoneNumber: string;
      amountNaira?: number;
      planCode?: string;
    }) => {
      const headers = await getAuthBearerHeaders();
      const resp = await fetch('/api/vtu/purchase', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', ...headers },
        body: JSON.stringify(input),
      });
      const data = await safeReadJson<{
        ok?: boolean;
        reference?: string;
        message?: string;
        error?: string;
        code?: string;
      }>(resp);
      await refreshWallet().catch(() => {});
      if (!resp.ok || !data.ok) {
        return {
          ok: false,
          code: data.code,
          message: String(data.error || 'Purchase could not be completed.'),
        };
      }
      showToast(String(data.message || 'Purchase completed!'));
      return {
        ok: true,
        reference: data.reference,
        message: String(data.message || 'Order delivered successfully!'),
      };
    },
    [refreshWallet, showToast]
  );

  const updateReferralConfig = useCallback(
    async (config: ReferralConfig) => {
      await saveReferralConfigInFirestore(config);
      try {
        const headers = await getAuthBearerHeaders();
        await fetch('/api/admin/referrals/config', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', ...headers },
          body: JSON.stringify(config),
        });
      } catch {
        // Firestore already updated directly
      }
      setReferralConfig(config);
      showToast('Smart Coins & Refer-and-Earn settings saved live to Firestore.');
    },
    [showToast]
  );

  const adminCreditReferral = useCallback(
    async (refereeUid: string) => {
      if (referralConfig.rewardMode !== 'NGN_VTU') {
        const result = await adminCreditReferralCoinsClient(refereeUid);
        if (result.credited) {
          showToast('Smart Coins referral reward credited atomically in Firestore.');
        }
        return result;
      }
      const headers = await getAuthBearerHeaders();
      const resp = await fetch('/api/admin/referrals/credit', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', ...headers },
        body: JSON.stringify({ refereeUid }),
      });
      if (!resp.ok) {
        const fallback = await adminCreditReferralCoinsClient(refereeUid);
        if (fallback.credited) {
          showToast('Smart Coins referral reward credited atomically.');
        }
        return fallback;
      }
      const data = await safeReadJson<{ credited?: boolean; reason?: string; error?: string }>(resp);
      if (data.credited) {
        showToast('Referral reward credited atomically.');
      }
      return { credited: Boolean(data.credited), reason: data.reason };
    },
    [showToast, referralConfig.rewardMode]
  );

  const adminAdjustUserCoins = useCallback(
    async (targetUid: string, deltaCoins: number, reason: string) => {
      if (user.role !== 'ADMIN') {
        throw new Error('Only Super Admin can adjust user Smart Coins.');
      }
      const res = await adminAdjustUserCoinsInFirestore(targetUid, deltaCoins, reason);
      showToast(
        `${deltaCoins > 0 ? '+' : ''}${Math.round(deltaCoins).toLocaleString()} Smart Coins updated (New balance: ${res.newCoinsBalance.toLocaleString()}).`
      );
      return res;
    },
    [user.role, showToast]
  );

  const deleteActivityEvent = useCallback(
    async (eventId: string) => {
      if (user.role !== 'ADMIN') {
        showToast('Only Super Admin can moderate live ticker events.', 'error');
        return;
      }
      await deleteActivityEventInFirestore(eventId);
      setActivityFeed((prev) => prev.filter((item) => item.id !== eventId));
      showToast('Removed event from the live scrolling banner.', 'info');
    },
    [user.role, showToast]
  );

  const publishAdminBroadcast = useCallback(
    async (message: string, targetPath = '/search', sector: SectorType = 'properties') => {
      if (user.role !== 'ADMIN') {
        showToast('Only Super Admin can publish official ticker broadcasts.', 'error');
        return;
      }
      const clean = message.trim();
      if (!clean) return;
      recordActivityEvent({
        actorFirstName: 'Smart Assetz',
        actionLabel: 'announced',
        assetTitle: clean.slice(0, 170),
        city: 'Nigeria',
        sector,
        eventType: 'admin_broadcast',
        targetPath: targetPath.trim() || '/search',
      });
      showToast('Official broadcast published live to the scrolling banner.');
    },
    [user.role, recordActivityEvent, showToast]
  );

  const openOnboardingTour = useCallback(() => {
    setOnboardingOpen(true);
  }, []);

  const closeOnboardingTour = useCallback(() => {
    try {
      window.localStorage.setItem(ONBOARDING_SEEN_KEY, '1');
    } catch {
      // ignore
    }
    setOnboardingOpen(false);
  }, []);

  const completeOnboardingTour = useCallback(
    (openSignupAfter = false) => {
      try {
        window.localStorage.setItem(ONBOARDING_SEEN_KEY, '1');
      } catch {
        // ignore
      }
      setOnboardingOpen(false);
      if (auth.currentUser && user.isAuthenticated) {
        recordActivityEvent({
          actorFirstName: (user.fullName.split(' ')[0] || 'Member').slice(0, 32),
          actionLabel: 'completed Smart Assetz onboarding',
          assetTitle: 'Ready to explore verified properties',
          city: 'Nigeria',
          sector: 'properties',
          eventType: 'onboarding_completed',
          targetPath: '/search',
        });
      }
      if (openSignupAfter && !user.isAuthenticated) {
        setAuthModalOpen(true);
      }
    },
    [user.isAuthenticated, user.fullName, recordActivityEvent]
  );

  const updateUserIntent = useCallback(
    (intent: UserIntent) => {
      if (user.isAuthenticated && !user.emailVerified && !user.emailOtpVerified) {
        showToast('Verify your email or 6-digit code first before selecting a role.', 'error');
        setAuthModalOpen(true);
        return;
      }

      const preferredPortalRole = intentToPartnerRole(intent);
      const mappedRole = intentToSystemRole(intent);
      const defaultCategories = intentToDefaultCategories(intent);

      setUser((prev) => {
        const nextRole: SystemUserRole = prev.role === 'ADMIN' ? 'ADMIN' : mappedRole;
        const nextCategories =
          defaultCategories.length > 0 ? defaultCategories : prev.partnerCategories;
        return {
          ...prev,
          intent,
          role: nextRole,
          preferredPortalRole,
          partnerCategories: nextCategories,
        };
      });
      setActiveRoleState(preferredPortalRole);
      try {
        window.localStorage.setItem(USER_INTENT_STORAGE_KEY, intent);
      } catch {
        // ignore
      }
      if (auth.currentUser) {
        const payload: {
          role?: SystemUserRole;
          preferredPortalRole: PartnerRole;
          partnerCategories?: SectorType[];
        } = {
          preferredPortalRole,
        };
        if (user.role !== 'ADMIN') {
          payload.role = mappedRole;
        }
        if (defaultCategories.length > 0) {
          payload.partnerCategories = defaultCategories;
        }
        void updateUserPartnerOnboardingInFirestore(auth.currentUser.uid, payload).catch((err) => {
          showToast(
            err instanceof Error ? err.message : 'Unable to persist role selection right now.',
            'error'
          );
        });
      }
      showToast(`Profile role updated to ${intent}. Complete KYC & plan below if hosting or listing.`, 'info');
    },
    [showToast, user.emailOtpVerified, user.emailVerified, user.isAuthenticated, user.role]
  );

  const updateNotifications = useCallback(
    (prefs: NotificationPreferences) => {
      setUser((prev) => ({ ...prev, notifications: prefs }));
      showToast('Notification preferences updated.');
    },
    [showToast]
  );

  const enablePushNotifications = useCallback(async () => {
    const fbUser = auth.currentUser;
    if (!fbUser) {
      setAuthModalOpen(true);
      showToast('Sign in first to enable push notifications on this device.', 'info');
      return;
    }
    const result = await registerWebPushNotifications(fbUser.uid);
    setPushStatus({
      supported: result.supported,
      permission: result.permission,
      vapidConfigured: result.vapidConfigured,
      enabled: result.enabled,
      token: result.token,
      reason: result.reason,
    });
    if (result.enabled) {
      setUser((prev) => ({
        ...prev,
        notifications: { ...prev.notifications, pushAlerts: true },
      }));
      showToast('Push notifications enabled for listing updates, bookings & enquiries!');
    } else if (result.reason) {
      showToast(result.reason, 'info');
    }
  }, [showToast]);

  const disablePushNotifications = useCallback(async () => {
    await unregisterWebPushNotifications();
    setPushStatus((prev) => ({
      ...prev,
      enabled: false,
      token: null,
      reason: 'Push notifications paused on this device.',
    }));
    setUser((prev) => ({
      ...prev,
      notifications: { ...prev.notifications, pushAlerts: false },
    }));
    showToast('Device push notifications paused.', 'info');
  }, [showToast]);

  const markNotificationRead = useCallback((id: string) => {
    setNotificationsList((prev) =>
      prev.map((item) => (item.id === id ? { ...item, read: true } : item))
    );
    void markNotificationReadInFirestore(id);
  }, []);

  const markAllNotificationsRead = useCallback(() => {
    setNotificationsList((prev) => {
      for (const item of prev) {
        if (!item.read) {
          void markNotificationReadInFirestore(item.id);
        }
      }
      return prev.map((item) => ({ ...item, read: true }));
    });
  }, []);

  const openNotificationInbox = useCallback(() => {
    if (!user.isAuthenticated) {
      showToast('Sign in to view your notification inbox.', 'info');
      setAuthModalOpen(true);
      return;
    }
    setNotificationInboxOpen(true);
  }, [showToast, user.isAuthenticated]);

  const closeNotificationInbox = useCallback(() => {
    setNotificationInboxOpen(false);
  }, []);

  const sendPartnerEnquiry = useCallback(
    async ({
      listing,
      senderName,
      senderPhone,
      message,
    }: {
      listing: Listing;
      senderName: string;
      senderPhone: string;
      message: string;
    }) => {
      if (!auth.currentUser) {
        setAuthModalOpen(true);
        throw new Error('Sign in first to message the property partner.');
      }
      const recipientUid = listing.ownerId || auth.currentUser.uid;
      await dispatchNotificationHelper({
        recipientUid,
        category: 'partner_enquiry',
        title: `Enquiry on ${listing.title}`,
        body: `From ${senderName} (${senderPhone}): ${message.trim().slice(0, 220)}`,
        link: `/listing/${listing.id}`,
        listingId: listing.id,
      });
      if (recipientUid !== auth.currentUser.uid) {
        await dispatchNotificationHelper({
          recipientUid: auth.currentUser.uid,
          category: 'partner_enquiry',
          title: `Enquiry Sent to ${listing.partner.company}`,
          body: `Your message regarding "${listing.title}" was delivered to ${listing.partner.name}.`,
          link: `/listing/${listing.id}`,
          listingId: listing.id,
        });
      }
      try {
        const headers = await getAuthBearerHeaders();
        await fetch('/api/inquiries/notify', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', ...headers },
          body: JSON.stringify({
            eventType: 'enquiry',
            recipientUid: listing.ownerId || '',
            fallbackEmail: listing.partner.email || '',
            fallbackName: listing.partner.name,
            listingId: listing.id,
            listingTitle: listing.title,
            city: listing.location.city,
            actorName: senderName,
            actorPhone: senderPhone,
            actorEmail: user.email,
            message: message.trim(),
            link: `/listing/${listing.id}`,
          }),
        });
      } catch {
        // Non-blocking fallback
      }
      showToast(`Enquiry & email alert delivered to ${listing.partner.company}!`);
    },
    [dispatchNotificationHelper, showToast, user.email]
  );

  const requestListingVerification = useCallback(
    async (listing: Listing) => {
      if (!auth.currentUser) {
        setAuthModalOpen(true);
        showToast('Sign in first to request registry & field verification.', 'info');
        return;
      }
      await dispatchNotificationHelper({
        recipientUid: auth.currentUser.uid,
        category: 'listing_update',
        title: `Verification Audit Requested: ${listing.title}`,
        body: 'SMART ASSETZ Registry & Field Team received your verification request.',
        link: `/listing/${listing.id}`,
        listingId: listing.id,
      });
      try {
        const headers = await getAuthBearerHeaders();
        await fetch('/api/inquiries/notify', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', ...headers },
          body: JSON.stringify({
            eventType: 'verification_request',
            listingId: listing.id,
            listingTitle: listing.title,
            city: listing.location.city,
            actorName: user.fullName || user.name || 'SMART ASSETZ Member',
            actorEmail: user.email,
            link: '/admin',
          }),
        });
      } catch {
        // Non-blocking
      }
      showToast('Verification Audit Request sent to SMART ASSETZ Registry Team.', 'info');
    },
    [dispatchNotificationHelper, showToast, user.email, user.fullName, user.name]
  );

  const unreadNotificationCount = useMemo(
    () => notificationsList.filter((item) => !item.read).length,
    [notificationsList]
  );

  const unreadChatCount = useMemo(() => {
    if (!user.isAuthenticated) return 0;
    return chatThreads.reduce((sum, t) => {
      if (t.buyerUid === user.id) return sum + (t.buyerUnreadCount || 0);
      if (t.partnerUid === user.id) return sum + (t.partnerUnreadCount || 0);
      return sum;
    }, 0);
  }, [chatThreads, user.id, user.isAuthenticated]);

  const markChatThreadRead = useCallback(
    (threadId: string) => {
      if (!user.isAuthenticated) return;
      setChatThreads((prev) =>
        prev.map((t) => {
          if (t.id !== threadId) return t;
          const isBuyer = t.buyerUid === user.id;
          const nextThread: ChatThread = isBuyer
            ? { ...t, buyerUnreadCount: 0 }
            : { ...t, partnerUnreadCount: 0 };
          void createOrUpdateChatThreadInFirestore(nextThread, false);
          return nextThread;
        })
      );
    },
    [user.id, user.isAuthenticated]
  );

  const openChatDrawer = useCallback(
    (threadId?: string) => {
      if (!user.isAuthenticated) {
        showToast('Sign in to open your SMART ASSETZ live chat inbox.', 'info');
        setAuthModalOpen(true);
        return;
      }
      if (threadId) {
        setActiveChatThreadId(threadId);
        markChatThreadRead(threadId);
      } else if (!activeChatThreadId && chatThreads.length > 0) {
        setActiveChatThreadId(chatThreads[0].id);
      }
      setChatDrawerOpen(true);
    },
    [activeChatThreadId, chatThreads, markChatThreadRead, showToast, user.isAuthenticated]
  );

  const closeChatDrawer = useCallback(() => setChatDrawerOpen(false), []);

  const selectChatThread = useCallback(
    (threadId: string) => {
      setActiveChatThreadId(threadId);
      markChatThreadRead(threadId);
    },
    [markChatThreadRead]
  );

  const openChatForListing = useCallback(
    async (listing: Listing): Promise<ChatThread | null> => {
      if (!user.isAuthenticated) {
        showToast('Sign in first to start a verified in-app chat with the partner.', 'info');
        setAuthModalOpen(true);
        return null;
      }
      const buyerUid = auth.currentUser?.uid || user.id;
      const partnerUid = listing.ownerId || listing.partner.id || 'prt-aysmart';
      const existing = chatThreads.find(
        (t) => t.listingId === listing.id && t.buyerUid === buyerUid
      );
      if (existing) {
        setActiveChatThreadId(existing.id);
        setChatDrawerOpen(true);
        markChatThreadRead(existing.id);
        return existing;
      }

      const nowIso = new Date().toISOString();
      const safeListingId = listing.id.replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 40);
      const safeBuyer = buyerUid.replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 32);
      const threadId = `chat_${safeListingId}_${safeBuyer}`;
      const newThread: ChatThread = {
        id: threadId,
        listingId: listing.id,
        listingTitle: listing.title,
        listingImage: listing.images[0],
        sector: listing.sector,
        city: listing.location.city,
        buyerUid,
        buyerName: user.fullName || user.name || 'SMART ASSETZ Buyer',
        partnerUid,
        partnerName: listing.partner.name,
        partnerCompany: listing.partner.company,
        lastMessageText: `Started verified chat regarding ${listing.title}`,
        lastMessageAt: nowIso,
        lastSenderUid: buyerUid,
        buyerUnreadCount: 0,
        partnerUnreadCount: 1,
        status: 'open',
        createdAt: nowIso,
      };

      const welcomeMsg: ChatMessage = {
        id: `msg_${Date.now()}_init`,
        threadId,
        senderUid: buyerUid,
        senderName: newThread.buyerName,
        senderRole: 'buyer',
        body: `Hello ${listing.partner.name}, I am interested in "${listing.title}" (${listing.location.neighbourhood}, ${listing.location.city}). Is it available for inspection or booking?`,
        kind: 'text',
        createdAt: nowIso,
      };

      setChatThreads((prev) => [newThread, ...prev]);
      setChatMessagesByThread((prev) => ({
        ...prev,
        [threadId]: [welcomeMsg],
      }));
      setActiveChatThreadId(threadId);
      setChatDrawerOpen(true);

      await createOrUpdateChatThreadInFirestore(newThread, true);
      await sendChatMessageInFirestore(welcomeMsg);
      if (partnerUid !== buyerUid) {
        await dispatchNotificationHelper({
          recipientUid: partnerUid,
          category: 'partner_enquiry',
          title: `New Chat on ${listing.title}`,
          body: `${newThread.buyerName} started a verified chat on ${listing.title}.`,
          link: `/listing/${listing.id}`,
          listingId: listing.id,
        });
        void getAuthBearerHeaders()
          .then((headers) =>
            fetch('/api/inquiries/notify', {
              method: 'POST',
              headers: { 'Content-Type': 'application/json', ...headers },
              body: JSON.stringify({
                eventType: 'chat_started',
                recipientUid: listing.ownerId || '',
                fallbackEmail: listing.partner.email || '',
                fallbackName: listing.partner.name,
                listingId: listing.id,
                listingTitle: listing.title,
                city: listing.location.city,
                actorName: newThread.buyerName,
                actorPhone: user.phone || 'Not provided',
                actorEmail: user.email,
                message: welcomeMsg.body,
                link: `/listing/${listing.id}`,
              }),
            })
          )
          .catch(() => {});
      }
      return newThread;
    },
    [chatThreads, dispatchNotificationHelper, markChatThreadRead, showToast, user.email, user.fullName, user.id, user.isAuthenticated, user.name, user.phone]
  );

  const sendChatMessage = useCallback(
    async (
      threadId: string,
      body: string,
      kind: ChatMessage['kind'] = 'text'
    ): Promise<void> => {
      const trimmed = body.trim();
      if (!trimmed || !user.isAuthenticated) return;
      const thread = chatThreads.find((t) => t.id === threadId);
      if (!thread) return;

      const senderUid = auth.currentUser?.uid || user.id;
      const isAdminSender = user.role === 'ADMIN';
      const isBuyerSender = thread.buyerUid === senderUid;
      const senderRole: ChatMessage['senderRole'] = isAdminSender
        ? 'admin'
        : isBuyerSender
          ? 'buyer'
          : 'partner';
      const nowIso = new Date().toISOString();

      const msg: ChatMessage = {
        id: `msg_${Date.now()}_${Math.floor(Math.random() * 900 + 100)}`,
        threadId,
        senderUid,
        senderName: user.fullName || user.name || 'Member',
        senderRole,
        body: trimmed.slice(0, 1500),
        kind,
        createdAt: nowIso,
      };

      const updatedThread: ChatThread = {
        ...thread,
        lastMessageText: trimmed.slice(0, 500),
        lastMessageAt: nowIso,
        lastSenderUid: senderUid,
        buyerUnreadCount: isBuyerSender ? 0 : (thread.buyerUnreadCount || 0) + 1,
        partnerUnreadCount: isBuyerSender ? (thread.partnerUnreadCount || 0) + 1 : 0,
      };

      setChatMessagesByThread((prev) => ({
        ...prev,
        [threadId]: [...(prev[threadId] || []), msg],
      }));
      setChatThreads((prev) =>
        [updatedThread, ...prev.filter((t) => t.id !== threadId)]
      );

      await sendChatMessageInFirestore(msg);
      await createOrUpdateChatThreadInFirestore(updatedThread, false);

      const recipientUid = isBuyerSender ? thread.partnerUid : thread.buyerUid;
      const linkedListing = listings.find((l) => l.id === thread.listingId);
      if (recipientUid && recipientUid !== senderUid) {
        await dispatchNotificationHelper({
          recipientUid,
          category: 'partner_enquiry',
          title: `Message from ${msg.senderName}`,
          body: trimmed.slice(0, 180),
          link: `/listing/${thread.listingId}`,
          listingId: thread.listingId,
        });
        void getAuthBearerHeaders()
          .then((headers) =>
            fetch('/api/inquiries/notify', {
              method: 'POST',
              headers: { 'Content-Type': 'application/json', ...headers },
              body: JSON.stringify({
                eventType: 'chat_message',
                recipientUid,
                fallbackEmail: isBuyerSender ? linkedListing?.partner.email || '' : '',
                fallbackName: isBuyerSender ? thread.partnerName : thread.buyerName,
                listingId: thread.listingId,
                listingTitle: thread.listingTitle,
                actorName: msg.senderName,
                actorPhone: user.phone || 'Not provided',
                actorEmail: user.email,
                message: trimmed.slice(0, 800),
                link: `/listing/${thread.listingId}`,
              }),
            })
          )
          .catch(() => {});
      }
    },
    [chatThreads, listings, dispatchNotificationHelper, user.email, user.fullName, user.id, user.isAuthenticated, user.name, user.phone, user.role]
  );

  const submitPromoBoost = useCallback(
    async (params: {
      listing: Listing;
      headline: string;
      badgeLabel: PromoBadgeLabel;
      durationDays: 3 | 7 | 14 | 30;
      budgetNaira: number;
    }): Promise<PromoBoostRequest | null> => {
      if (!user.isAuthenticated) {
        showToast('Sign in to request a live ribbon boost for your listing.', 'info');
        setAuthModalOpen(true);
        return null;
      }
      const ownerId = auth.currentUser?.uid || user.id;
      const nowIso = new Date().toISOString();
      const isAdminDirect = user.role === 'ADMIN';
      const expiresAt = isAdminDirect
        ? new Date(Date.now() + params.durationDays * 86400000).toISOString()
        : undefined;

      const req: PromoBoostRequest = {
        id: `boost_${Date.now()}_${Math.floor(Math.random() * 900 + 100)}`,
        ownerId,
        partnerName: activePartner?.businessName || user.fullName || user.name,
        listingId: params.listing.id,
        listingTitle: params.listing.title,
        sector: params.listing.sector,
        city: params.listing.location.city,
        headline: params.headline.trim().slice(0, 110),
        badgeLabel: params.badgeLabel,
        durationDays: params.durationDays,
        budgetNaira: Math.max(0, Math.round(params.budgetNaira)),
        status: isAdminDirect ? 'Approved & Live' : 'Pending Admin Approval',
        startsAt: isAdminDirect ? nowIso : undefined,
        expiresAt,
        createdAt: nowIso,
      };

      setPromoBoosts((prev) => [req, ...prev]);
      await savePromoBoostInFirestore(req);

      if (isAdminDirect) {
        const promoEv: ActivityFeedEvent = {
          id: `act_promo_${Date.now()}`,
          actorFirstName: req.badgeLabel,
          actionLabel: 'spotlight —',
          assetTitle: req.headline,
          city: req.city,
          sector: req.sector,
          eventType: 'promo_advert',
          targetPath: `/listing/${req.listingId}`,
          createdAt: nowIso,
        };
        setActivityFeed((prev) => [promoEv, ...prev].slice(0, 20));
        void publishActivityEventInFirestore(promoEv);
        showToast('Spotlight advert published directly to the Live Market Ribbon!');
      } else {
        showToast('Boost request submitted! Super Admin will review and publish it to the live ribbon.');
      }
      return req;
    },
    [activePartner?.businessName, showToast, user.fullName, user.id, user.isAuthenticated, user.name, user.role]
  );

  const reviewPromoBoost = useCallback(
    async (
      boostId: string,
      decision: 'Approved & Live' | 'Rejected',
      reviewerNote?: string
    ): Promise<void> => {
      const target = promoBoosts.find((b) => b.id === boostId);
      if (!target) return;

      const nowIso = new Date().toISOString();
      const updated: PromoBoostRequest = {
        ...target,
        status: decision,
        reviewerNote: reviewerNote?.trim() || (decision === 'Approved & Live' ? 'Approved for live ribbon rotation.' : 'Needs revision.'),
        startsAt: decision === 'Approved & Live' ? nowIso : target.startsAt,
        expiresAt:
          decision === 'Approved & Live'
            ? new Date(Date.now() + target.durationDays * 86400000).toISOString()
            : target.expiresAt,
      };

      setPromoBoosts((prev) => prev.map((b) => (b.id === boostId ? updated : b)));
      await reviewPromoBoostInFirestore(updated);

      if (decision === 'Approved & Live') {
        setListings((prev) =>
          prev.map((l) => (l.id === target.listingId ? { ...l, featured: true } : l))
        );
        const promoEv: ActivityFeedEvent = {
          id: `act_promo_${Date.now()}`,
          actorFirstName: target.badgeLabel,
          actionLabel: 'spotlight —',
          assetTitle: target.headline,
          city: target.city,
          sector: target.sector,
          eventType: 'promo_advert',
          targetPath: `/listing/${target.listingId}`,
          createdAt: nowIso,
        };
        setActivityFeed((prev) => [promoEv, ...prev].slice(0, 20));
        void publishActivityEventInFirestore(promoEv);
      }

      if (target.ownerId) {
        await dispatchNotificationHelper({
          recipientUid: target.ownerId,
          category: 'listing_update',
          title:
            decision === 'Approved & Live'
              ? `Ribbon Boost Approved: ${target.listingTitle}`
              : `Ribbon Boost Declined: ${target.listingTitle}`,
          body:
            updated.reviewerNote ||
            (decision === 'Approved & Live'
              ? 'Your promotional spotlight is now live on the SMART ASSETZ scrolling ribbon.'
              : 'Your boost request was declined by Super Admin.'),
          link: `/listing/${target.listingId}`,
          listingId: target.listingId,
        });
      }

      showToast(
        decision === 'Approved & Live'
          ? `Boost approved and live on the scrolling ribbon for ${target.durationDays} days!`
          : 'Boost request declined and partner notified.',
        decision === 'Approved & Live' ? 'success' : 'info'
      );
    },
    [dispatchNotificationHelper, promoBoosts, showToast]
  );

  const setCurrency = useCallback((next: SupportedCurrency) => {
    setCurrencyState(next);
    if (typeof window !== 'undefined') {
      try {
        window.localStorage.setItem('sa_currency_v1', next);
      } catch {
        // ignore storage quota overflow
      }
    }
  }, []);

  const refreshFxRates = useCallback(
    async (force = false) => {
      setFxRates((prev) => ({ ...prev, loading: true }));
      try {
        const res = await fetch(`/api/currency/rates${force ? '?refresh=1' : ''}`, {
          cache: 'no-store',
        });
        const data = await safeReadJson<{
          ok?: boolean;
          rates?: Partial<Record<SupportedCurrency, number>>;
          source?: CurrencyRatesState['source'];
          providerLabel?: string;
          keyConfigured?: boolean;
          updatedAt?: string;
          nextRefreshAt?: string;
        }>(res);
        if (res.ok && data?.ok && data.rates) {
          setFxRates({
            base: 'NGN',
            rates: {
              NGN: 1,
              USD:
                Number.isFinite(Number(data.rates.USD)) && Number(data.rates.USD) > 0
                  ? Number(data.rates.USD)
                  : DEFAULT_NGN_FX_RATES.USD,
              GBP:
                Number.isFinite(Number(data.rates.GBP)) && Number(data.rates.GBP) > 0
                  ? Number(data.rates.GBP)
                  : DEFAULT_NGN_FX_RATES.GBP,
              EUR:
                Number.isFinite(Number(data.rates.EUR)) && Number(data.rates.EUR) > 0
                  ? Number(data.rates.EUR)
                  : DEFAULT_NGN_FX_RATES.EUR,
            },
            source: data.source || 'open_er_api',
            providerLabel: data.providerLabel || 'Live Exchange Feed',
            keyConfigured: Boolean(data.keyConfigured),
            updatedAt: data.updatedAt || new Date().toISOString(),
            nextRefreshAt: data.nextRefreshAt,
            loading: false,
          });
          if (force) {
            showToast('Live NGN, USD, GBP & EUR exchange rates refreshed.', 'success');
          }
          return;
        }
      } catch {
        // Keep safe reference/previous rates when network is unreachable
      }
      setFxRates((prev) => ({ ...prev, loading: false }));
      if (force) {
        showToast('Using cached FX rates — live feed temporarily unavailable.', 'info');
      }
    },
    [showToast]
  );

  useEffect(() => {
    void refreshFxRates(false);
  }, [refreshFxRates]);

  const formatPrice = useCallback(
    (amountNaira: number, compact = false) =>
      formatConvertedFromNaira(amountNaira, currency, fxRates.rates, compact),
    [currency, fxRates.rates]
  );

  const openCalculator = useCallback((initialNaira?: number | null) => {
    if (typeof initialNaira === 'number' && Number.isFinite(initialNaira) && initialNaira > 0) {
      setCalculatorSeedNaira(Math.round(initialNaira));
    } else {
      setCalculatorSeedNaira(null);
    }
    setCalculatorOpen(true);
  }, []);

  const closeCalculator = useCallback(() => {
    setCalculatorOpen(false);
  }, []);

  return (
    <MarketplaceContext.Provider
      value={{
        currentPath,
        navigate,
        theme,
        toggleTheme,
        activeRole,
        setActiveRole,
        isCreateListingOpen,
        openCreateListingModal,
        closeCreateListingModal,
        createListingDefaultSector,
        listings,
        createListing,
        updateListing,
        deleteListing,
        clearDemoListings,
        updateListingVerification,
        addLandDocument,
        updateLandDetails,
        updatePropertyAvailability,
        updatePropertyFees,
        adjustHostelRooms,
        updateHostelSessionNote,
        toggleShortletBlockedDate,
        updateShortletPricing,
        updateHotelRoomCategory,
        updateHotelProfile,
        savedIds,
        toggleSave,
        compareIds,
        toggleCompare,
        clearCompare,
        isCompareOpen,
        setCompareOpen,
        activityFeed,
        bookings,
        addBooking,
        createShortletBooking,
        initializeBookingPaystack,
        verifyBookingPaystack,
        cancelBooking,
        confirmKeyHandover,
        updateBookingStayStatus,
        approveHostelReservation,
        inspections,
        addInspection,
        updateInspectionStatus,
        wallet,
        walletTransactions,
        referrals,
        referralConfig,
        vtuCatalog,
        pendingReferralCode,
        walletIamNote,
        refreshWallet,
        applyReferralCode,
        claimPendingReferralRewards,
        purchaseAirtimeOrData,
        updateReferralConfig,
        adminCreditReferral,
        adminAdjustUserCoins,
        deleteActivityEvent,
        publishAdminBroadcast,
        isOnboardingOpen,
        openOnboardingTour,
        closeOnboardingTour,
        completeOnboardingTour,
        offers,
        addOffer,
        respondToOffer,
        reports,
        addReport,
        resolveReport,
        partners,
        activePartner,
        allUsers,
        savePartnerOnboarding,
        saveCategorySelectionToProfile,
        adminUpdateUserRecord,
        updatePartnerKycStatus,
        updatePartnerSubscription,
        initializePaystackSubscription,
        verifyPaystackSubscription,
        verificationDocs,
        reviewVerificationDoc,
        imageSubmissions,
        submitListingImages,
        reviewImageSubmission,
        commissionConfigs,
        updateCommissionConfig,
        staffPermissions,
        addStaffMember,
        updateStaffPermission,
        locationRegistry,
        addLocationEntry,
        addLandmarkToLocation,
        toggleLocationActive,
        leases,
        createLease,
        recordRentPayment,
        requestLeaseRenewal,
        maintenanceTickets,
        addMaintenanceTicket,
        updateMaintenanceTicketStatus,
        agentLeads,
        addAgentLead,
        advanceAgentLeadStage,
        smartRides,
        requestSmartRide,
        updateSmartRideStatus,
        user,
        authReady,
        workspaceToken,
        pending2fa,
        rememberedAccount,
        registerWithEmailPassword,
        loginWithEmailPassword,
        loginWithApple,
        loginWithFacebook,
        connectGoogleWorkspace,
        syncGoogleAuthUser,
        sendVerificationOtpAndLink,
        verifyEmailOtpCode,
        refreshEmailVerificationStatus,
        requestPasswordReset,
        changeAccountPassword,
        deleteUserAccount,
        updateUserAvatar,
        toggleTwoFactor,
        enableBiometricUnlock,
        unlockWithBiometrics,
        clearRememberedDevice,
        validateBvn,
        logoutUser,
        updateUserIntent,
        updateNotifications,
        notificationsList,
        unreadNotificationCount,
        pushStatus,
        enablePushNotifications,
        disablePushNotifications,
        markNotificationRead,
        markAllNotificationsRead,
        liveEmailConfigured,
        isNotificationInboxOpen,
        openNotificationInbox,
        closeNotificationInbox,
        sendPartnerEnquiry,
        requestListingVerification,
        chatThreads,
        activeChatThreadId,
        isChatDrawerOpen,
        chatMessagesByThread,
        unreadChatCount,
        openChatDrawer,
        closeChatDrawer,
        selectChatThread,
        openChatForListing,
        sendChatMessage,
        markChatThreadRead,
        promoBoosts,
        submitPromoBoost,
        reviewPromoBoost,
        isAuthModalOpen,
        openAuthModal: () => setAuthModalOpen(true),
        closeAuthModal: () => setAuthModalOpen(false),
        toast,
        showToast,
        clearToast,
      heroSearchPreset,
      setHeroSearchPreset,
      currency,
      setCurrency,
      fxRates,
      refreshFxRates,
      formatPrice,
      isCalculatorOpen,
      calculatorSeedNaira,
      openCalculator,
      closeCalculator,
    }}
  >
      {children}
    </MarketplaceContext.Provider>
  );
};

export function useMarketplace() {
  const ctx = useContext(MarketplaceContext);
  if (!ctx) throw new Error('useMarketplace must be used within MarketplaceProvider');
  return ctx;
}
