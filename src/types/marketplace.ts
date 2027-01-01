export type SectorType = 'land' | 'properties' | 'hostels' | 'shortlets' | 'hotels';

export type SupportedCurrency = 'NGN' | 'USD' | 'GBP' | 'EUR';

export type FxRateSource = 'exchangerate_api' | 'open_er_api' | 'reference_fallback';

export interface CurrencyRatesState {
  base: 'NGN';
  rates: Record<SupportedCurrency, number>;
  source: FxRateSource;
  providerLabel: string;
  keyConfigured: boolean;
  updatedAt: string;
  nextRefreshAt?: string;
  loading?: boolean;
}

export type VerificationStatus = 'verified' | 'pending' | 'unverified';

export type ListingCategoryCode = 'LAND' | 'PROPERTY' | 'HOSTEL' | 'SHORTLET' | 'HOTEL';

export type ListingWorkflowStatus = 'PENDING_REVIEW' | 'APPROVED' | 'REJECTED';

export type SystemUserRole =
  | 'ADMIN'
  | 'PARTNER'
  | 'TENANT'
  | 'LANDLORD'
  | 'AGENT'
  | 'SELLER'
  | 'STUDENT'
  | 'TRAVELLER';

export type AccountKycVerificationStatus =
  | 'UNVERIFIED'
  | 'PENDING_KYC'
  | 'VERIFIED'
  | 'REJECTED';

export type SubscriptionStatus = 'NONE' | 'ACTIVE' | 'EXPIRED';

export type CityName = 'Ilorin' | 'Ibadan' | 'Osogbo' | 'Lagos' | 'Abuja';

export type TitleDocument =
  | 'C of O'
  | 'Survey Plan'
  | 'Deed of Assignment'
  | 'Gazette'
  | 'Governor Consent';

export type LandCategory =
  | 'Residential'
  | 'Commercial'
  | 'Agricultural'
  | 'Industrial'
  | 'Estate Plots'
  | 'Mass Land'
  | 'Waterfront';

export type PropertyTransactionMode = 'buy' | 'annual_rent' | 'monthly_rent' | 'commercial';

export type PropertyAvailabilityStatus = 'Available' | 'Under Offer' | 'Rented' | 'Sold';

export type FurnishingStatus = 'Unfurnished' | 'Semi-Furnished' | 'Fully Furnished';

export type InstitutionName =
  | 'KWASU Malete'
  | 'University of Ilorin'
  | 'University of Ibadan'
  | 'Osun State University'
  | 'UNILAG'
  | 'University of Abuja';

export type HostelRoomCategory =
  | 'Single Self-Con'
  | 'Room & Parlour'
  | 'Shared'
  | 'Hostel Building';

export type GenderPolicy = 'Female-Only' | 'Male-Only' | 'Mixed';

export type ShortletType = 'Studio' | '1-Bed' | '2-Bed' | 'Penthouse' | 'Villa';

export type UserIntent =
  | 'Buyer/Tenant'
  | 'Student'
  | 'Traveller'
  | 'Landlord / Landlady'
  | 'Agent'
  | 'Seller'
  | 'Shortlet Host'
  | 'Hotel Admin';

export type PartnerRole =
  | 'Land Manager'
  | 'Property Manager'
  | 'Hostel Manager'
  | 'Shortlet Host'
  | 'Hotel Admin'
  | 'Tenants'
  | 'Landlord / Landlady'
  | 'Agent'
  | 'Seller'
  | 'Students'
  | 'AYSMART Super Admin';

export interface Location {
  state: string;
  city: CityName;
  neighbourhood: string;
  address: string;
  formattedAddress?: string;
  placeId?: string;
  landmark?: string;
  coordinates: {
    lat: number;
    lng: number;
    mapX: number; // 0-100 percentage for interactive SVG/canvas map view
    mapY: number; // 0-100 percentage
  };
}

export interface LandDetails {
  category: LandCategory;
  sizeSqm: number;
  plotsCount: number;
  pricePerPlot: number;
  titleDocuments: TitleDocument[];
  negotiable: boolean;
  topography: 'Dry Land' | 'Table Land' | 'Waterfront Cleared';
  infrastructure: string[];
  roadAccess: string;
}

export interface PropertyDetails {
  transactionMode: PropertyTransactionMode;
  availabilityStatus?: PropertyAvailabilityStatus;
  propertyType: string;
  bedrooms: number;
  bathrooms: number;
  toilets: number;
  kitchens: number;
  parkingSpaces: number;
  sizeSqm: number;
  furnishing: FurnishingStatus;
  cautionFeePct: number;
  agencyFeePct: number;
  legalFeePct: number;
  amenities: string[];
}

export interface HostelDetails {
  institution: InstitutionName;
  distanceKm: number;
  roomCategory: HostelRoomCategory;
  genderPolicy: GenderPolicy;
  availableRooms: number;
  totalRooms: number;
  utilities: string[];
  academicSessionNote: string;
  caretakerOnSite: boolean;
}

export interface ShortletDetails {
  apartmentType: ShortletType;
  maxGuests: number;
  bedrooms: number;
  bathrooms: number;
  dailyRate: number;
  weekendRate: number;
  seasonalMultiplierPct?: number;
  cautionDeposit: number;
  blockedDates: string[]; // ISO YYYY-MM-DD
  houseRules: string[];
  cancellationPolicy: string;
  amenities: string[];
}

export interface HotelRoomCategory {
  id: string;
  name: 'Standard' | 'Deluxe' | 'Executive Suite';
  nightlyRate: number;
  roomsRemaining: number;
  maxGuests: number;
  bedType: string;
  breakfastIncluded: boolean;
}

export interface HotelDetails {
  starRating: 3 | 4 | 5;
  facilities: string[];
  checkInTime: string;
  checkOutTime: string;
  roomCategories: HotelRoomCategory[];
}

export interface ListingPartner {
  id: string;
  name: string;
  company: string;
  phone: string;
  whatsapp: string;
  email?: string;
  verifiedPartner: boolean;
  responseRate: string;
}

export interface BookedDateRange {
  bookingId: string;
  checkIn: string; // ISO YYYY-MM-DD
  checkOut: string; // ISO YYYY-MM-DD
  guestUid: string;
}

export interface VirtualTourHotspot {
  id: string;
  yaw: number; // -180 to 180 degrees
  pitch: number; // -45 to 45 degrees
  kind: 'navigation' | 'feature' | 'verification';
  label: string;
  detail?: string;
  targetSceneId?: string;
}

export interface VirtualTourScene {
  id: string;
  title: string;
  roomTag: string;
  description: string;
  imageUrl: string;
  dimensionsLabel?: string;
  defaultYaw: number;
  defaultPitch?: number;
  hotspots: VirtualTourHotspot[];
}

export interface Listing {
  id: string;
  ownerId?: string;
  title: string;
  sector: SectorType;
  category?: ListingCategoryCode;
  status?: ListingWorkflowStatus;
  price: number;
  priceUnit: string;
  nightlyRate?: number;
  cautionDeposit?: number;
  maxGuests?: number;
  amenities?: string[];
  bookedDateRanges?: BookedDateRange[];
  description: string;
  location: Location;
  verificationStatus: VerificationStatus;
  verificationNote?: string;
  images: string[];
  videoTourTitle?: string;
  virtualTourScenes?: VirtualTourScene[];
  featured?: boolean;
  createdAt: string;
  partner: ListingPartner;
  landDetails?: LandDetails;
  propertyDetails?: PropertyDetails;
  hostelDetails?: HostelDetails;
  shortletDetails?: ShortletDetails;
  hotelDetails?: HotelDetails;
}

export type StayDurationUnit = 'night' | 'week' | 'month' | 'year';

export interface Booking {
  id: string;
  ownerId?: string;
  guestUid?: string;
  guestEmail?: string;
  hostId?: string;
  reference: string;
  listingId: string;
  listingTitle: string;
  sector: SectorType;
  category?: ListingCategoryCode;
  city: CityName;
  guestName?: string;
  guestPhone?: string;
  checkIn?: string;
  checkOut?: string;
  durationUnit?: StayDurationUnit;
  durationCount?: number;
  guests?: number;
  roomSummary?: string;
  totalAmount: number;
  cautionDeposit?: number;
  paymentProvider: 'Paystack' | 'Flutterwave' | 'Bank Transfer';
  paymentReference?: string;
  paymentVerified?: boolean;
  paymentChannel?: string;
  payoutStatus?: 'ESCROW_HELD' | 'SETTLED' | 'REFUNDED';
  status: 'Confirmed' | 'Pending Inspection' | 'Cancelled';
  stayStatus?: 'Upcoming' | 'Checked In' | 'Checked Out' | 'Cancelled';
  approvalStatus?: 'Pending Approval' | 'Approved' | 'Declined';
  keyHandedOver?: boolean;
  keyHandedOverAt?: string;
  stayCountdownStartedAt?: string;
  stayEndsAt?: string;
  createdAt: string;
  calendarEventId?: string;
  docId?: string;
}

export interface ActivityFeedEvent {
  id: string;
  actorFirstName: string;
  actionLabel: string;
  assetTitle: string;
  city: CityName | string;
  sector: SectorType;
  eventType:
    | 'land_purchase'
    | 'property_rental'
    | 'shortlet_booking'
    | 'hotel_booking'
    | 'hostel_booking'
    | 'check_in'
    | 'check_out'
    | 'user_signup'
    | 'onboarding_completed'
    | 'partner_joined'
    | 'referral_coins_earned'
    | 'admin_broadcast'
    | 'promo_advert';
  targetPath?: string;
  createdAt: string;
}

export type InspectionMode = 'physical' | 'virtual';

export type VirtualInspectionPlatform = 'Google Meet' | 'WhatsApp Video' | 'Zoom';

export interface InspectionRequest {
  id: string;
  ownerId?: string;
  hostId?: string;
  reference?: string;
  listingId: string;
  listingTitle: string;
  sector: SectorType;
  city: CityName;
  listingAddress?: string;
  inspectionMode?: InspectionMode;
  virtualPlatform?: VirtualInspectionPlatform;
  meetingLink?: string;
  preferredDate: string;
  preferredTime: string;
  visitorName: string;
  visitorPhone: string;
  visitorEmail?: string;
  notes: string;
  status: 'Scheduled' | 'Completed' | 'Cancelled';
  calendarEventId?: string;
  createdAt: string;
}

export interface OfferSubmission {
  id: string;
  ownerId?: string;
  hostId?: string;
  listingId: string;
  listingTitle: string;
  offeredAmount: number;
  askingAmount: number;
  counterAmount?: number;
  paymentTerms: 'Outright Payment' | '3-Month Installment' | '6-Month Milestone';
  buyerName: string;
  buyerPhone: string;
  buyerEmail?: string;
  status: 'Submitted' | 'Under Review' | 'Accepted' | 'Countered' | 'Declined';
  partnerNote?: string;
  createdAt: string;
  docUrl?: string;
}

export interface SuspiciousReport {
  id: string;
  listingId: string;
  listingTitle: string;
  reason: string;
  reporterEmail: string;
  createdAt: string;
  status: 'Open' | 'Resolved' | 'Dismissed';
}

export type NotificationCategory = 'listing_update' | 'booking_confirmation' | 'partner_enquiry';

export interface AppNotificationItem {
  id: string;
  recipientUid: string;
  ownerId: string;
  category: NotificationCategory;
  title: string;
  body: string;
  link?: string;
  listingId?: string;
  bookingId?: string;
  read: boolean;
  createdAt: string;
}

export interface ChatThread {
  id: string;
  listingId: string;
  listingTitle: string;
  listingImage?: string;
  sector: SectorType;
  city: CityName | string;
  buyerUid: string;
  buyerName: string;
  partnerUid: string;
  partnerName: string;
  partnerCompany: string;
  lastMessageText: string;
  lastMessageAt: string;
  lastSenderUid: string;
  buyerUnreadCount: number;
  partnerUnreadCount: number;
  status: 'open' | 'archived';
  createdAt: string;
}

export interface ChatMessage {
  id: string;
  threadId: string;
  senderUid: string;
  senderName: string;
  senderRole: 'buyer' | 'partner' | 'admin';
  body: string;
  kind: 'text' | 'inspection_ping' | 'offer_note';
  createdAt: string;
}

export type PromoBadgeLabel = 'FEATURED AD' | 'HOT DEAL' | 'VERIFIED LAUNCH' | 'PRICE DROP';

export type PromoBoostStatus =
  | 'Pending Admin Approval'
  | 'Approved & Live'
  | 'Rejected'
  | 'Expired';

export interface PromoBoostRequest {
  id: string;
  ownerId: string;
  partnerName: string;
  listingId: string;
  listingTitle: string;
  sector: SectorType;
  city: CityName | string;
  headline: string;
  badgeLabel: PromoBadgeLabel;
  durationDays: 3 | 7 | 14 | 30;
  budgetNaira: number;
  status: PromoBoostStatus;
  reviewerNote?: string;
  startsAt?: string;
  expiresAt?: string;
  createdAt: string;
}

export interface NotificationPreferences {
  emailAlerts: boolean;
  smsAlerts: boolean;
  whatsappAlerts: boolean;
  priceDropAlerts: boolean;
  inspectionReminders: boolean;
  pushAlerts?: boolean;
}

export interface UserProfileDoc {
  uid: string;
  email: string;
  fullName: string;
  phone: string;
  role: SystemUserRole;
  partnerCategories: SectorType[];
  preferredPortalRole: PartnerRole;
  onboardingCompleted: boolean;
  verificationStatus: AccountKycVerificationStatus;
  emailVerified: boolean;
  emailOtpVerified: boolean;
  authProvider: 'password' | 'google' | 'apple' | 'facebook';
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
  subscriptionTier?: PartnerSubscriptionTier;
  subscriptionStatus?: SubscriptionStatus;
  subscriptionReference?: string;
  subscriptionExpiresAt?: string;
  subscriptionGateway?: 'Paystack' | 'Flutterwave';
  city?: CityName;
  address?: string;
  formattedAddress?: string;
  placeId?: string;
  lat?: number;
  lng?: number;
  status?: 'ACTIVE' | 'SUSPENDED';
  createdAt: string;
}

export interface UserAccount {
  id: string;
  name: string;
  fullName: string;
  email: string;
  phone: string;
  avatarUrl?: string;
  intent: UserIntent;
  role: SystemUserRole;
  partnerCategories: SectorType[];
  preferredPortalRole?: PartnerRole;
  onboardingCompleted: boolean;
  verificationStatus: AccountKycVerificationStatus;
  subscriptionTier?: PartnerSubscriptionTier;
  subscriptionStatus: SubscriptionStatus;
  subscriptionReference?: string;
  subscriptionExpiresAt?: string;
  emailVerified: boolean;
  emailOtpVerified: boolean;
  twoFactorEnabled?: boolean;
  biometricEnabled?: boolean;
  biometricCredentialId?: string;
  bvn?: string;
  bvnVerified?: boolean;
  authMethod: 'google' | 'password' | 'apple' | 'facebook';
  isAuthenticated: boolean;
  notifications: NotificationPreferences;
}

export type PartnerSubscriptionTier = 'BASIC' | 'STANDARD' | 'PREMIUM';

export interface SubscriptionPackageConfig {
  tier: PartnerSubscriptionTier;
  name: string;
  monthlyPriceNaira: number;
  tagline: string;
  listingQuotaLabel: string;
  verificationSla: string;
  featuredBoostsPerMonth: number;
  features: string[];
}

export type ImageCategoryTag =
  | 'Exterior / Facade'
  | 'Interior / Room'
  | 'Land Boundary & Survey'
  | 'Amenities & Utilities'
  | 'Document Snapshot';

export interface ListingImageSubmission {
  id: string;
  listingId: string;
  listingTitle: string;
  sector: SectorType;
  partnerId: string;
  partnerName: string;
  imageUrl: string;
  fileName: string;
  categoryTag: ImageCategoryTag;
  caption: string;
  uploadedAt: string;
  status: 'Pending Admin Verification' | 'Approved' | 'Rejected';
  reviewerNote?: string;
}

export interface PartnerProfile {
  id: string;
  businessName: string;
  contactName: string;
  email: string;
  phone: string;
  cacNumber: string;
  bvn?: string;
  bvnVerified?: boolean;
  govIdType: 'NIN Slip' | 'International Passport' | 'Drivers License' | 'Voters Card';
  govIdFileName: string;
  cacFileName?: string;
  bankCode: string;
  bankName: string;
  nubanAccount: string;
  accountName: string;
  subaccountStatus: 'Active' | 'Pending KYC' | 'Suspended';
  paystackSubaccountCode?: string;
  flutterwaveSubaccountId?: string;
  kycStatus: 'Verified' | 'In Review' | 'Unverified';
  subscriptionTier: PartnerSubscriptionTier;
  sectors: SectorType[];
  city: CityName;
  address?: string;
  formattedAddress?: string;
  placeId?: string;
  lat?: number;
  lng?: number;
  joinedAt: string;
}

export interface VerificationDocument {
  id: string;
  listingId: string;
  listingTitle: string;
  partnerId: string;
  partnerName: string;
  sector: SectorType;
  documentType: TitleDocument | 'CAC Certificate' | 'Government ID' | 'Hotel NTDC License';
  fileName: string;
  fileSizeLabel: string;
  referenceCode: string;
  uploadedAt: string;
  status: 'Pending Review' | 'Approved' | 'Rejected';
  reviewerNote?: string;
}

export interface SectorCommissionConfig {
  sector: SectorType;
  label: string;
  commissionPct: number;
  flatServiceFeeNaira: number;
  depositBookingPct: number;
  featuredAdRateNaira: number;
  subscriptionTier: PartnerSubscriptionTier;
  gatewayRouting: 'Paystack Split' | 'Flutterwave Subaccount' | 'Dual Gateway';
}

export interface StaffPermission {
  id: string;
  staffName: string;
  email: string;
  role: PartnerRole;
  assignedSectors: SectorType[];
  canApproveVerification: boolean;
  canEditCommissions: boolean;
  canManageUsers: boolean;
  canManageLocations: boolean;
  status: 'Active' | 'Suspended';
  lastActive: string;
}

export interface LocationRegistryEntry {
  id: string;
  state: string;
  city: string;
  lgas: string[];
  universityLandmarks: string[];
  active: boolean;
}

export interface TenancyLeaseRecord {
  id: string;
  ownerId?: string;
  landlordUid?: string;
  tenantUid?: string;
  listingId: string;
  listingTitle: string;
  city: CityName;
  neighbourhood: string;
  tenantName: string;
  tenantPhone: string;
  landlordName: string;
  annualRent: number;
  cautionDeposit: number;
  serviceCharge: number;
  nextDueDate: string;
  leaseEndDate: string;
  paymentStatus: 'Paid' | 'Due Soon' | 'Overdue';
  renewalStatus: 'Active' | 'Renewal Requested' | 'Notice Given';
  createdAt?: string;
}

export interface MaintenanceTicket {
  id: string;
  ownerId?: string;
  hostId?: string;
  listingId: string;
  listingTitle: string;
  reportedBy: string;
  category: 'Plumbing' | 'Electrical & Solar' | 'Security & Gate' | 'Structural' | 'Water Supply';
  issueTitle: string;
  priority: 'Routine' | 'Urgent';
  status: 'Open' | 'In Progress' | 'Resolved';
  estimatedCostNaira: number;
  createdAt: string;
}

export interface AgentPipelineLead {
  id: string;
  ownerId?: string;
  hostId?: string;
  clientName: string;
  clientPhone: string;
  listingId: string;
  listingTitle: string;
  sector: SectorType;
  city: CityName;
  dealType: 'Land Acquisition' | 'Property Sale' | 'Annual Lease' | 'Hostel Bulk';
  dealValue: number;
  commissionPct: number;
  stage: 'Inspection Scheduled' | 'Offer / Negotiation' | 'Escrow / Closing' | 'Settled';
  createdAt: string;
}

export type SmartRideVehicleClass =
  | 'Economy Sedan'
  | 'Executive SUV'
  | 'Airport Shuttle'
  | 'Campus Shuttle';

export interface SmartRideBooking {
  id: string;
  ownerId?: string;
  reference: string;
  passengerName: string;
  passengerPhone: string;
  city: CityName;
  pickupAddress: string;
  dropoffDestination: string;
  vehicleClass: SmartRideVehicleClass;
  pickupDate: string;
  pickupTime: string;
  estimatedFareNaira: number;
  status: 'Requested' | 'Driver Assigned' | 'Completed' | 'Cancelled';
  notes?: string;
  createdAt: string;
}

export interface LocationLandingPageData {
  slug: string;
  title: string;
  subtitle: string;
  city: CityName;
  sector?: SectorType;
  institution?: InstitutionName;
  heroSummary: string;
  stats: {
    activeListingsLabel: string;
    medianPriceLabel: string;
    verifiedShareLabel: string;
    averageYieldOrCommute: string;
  };
  highlights: string[];
}

export interface MarketplaceFilters {
  sector?: SectorType;
  city?: CityName | 'All';
  neighbourhood?: string;
  minPrice?: number;
  maxPrice?: number;
  verifiedOnly?: boolean;
  // Land specific
  landCategory?: LandCategory | 'All';
  titleDocuments?: TitleDocument[];
  minSqm?: number;
  negotiableOnly?: boolean;
  // Property specific
  transactionMode?: PropertyTransactionMode | 'All';
  minBedrooms?: number;
  furnishing?: FurnishingStatus | 'All';
  // Hostel specific
  institution?: InstitutionName | 'All';
  maxDistanceKm?: number;
  roomCategory?: HostelRoomCategory | 'All';
  genderPolicy?: GenderPolicy | 'All';
  // Shortlet specific
  apartmentType?: ShortletType | 'All';
  guests?: number;
  checkIn?: string;
  checkOut?: string;
  // Hotel specific
  minStarRating?: number;
  requiredFacility?: string;
}

export type MobileNetworkCode = 'MTN' | 'AIRTEL' | 'GLO' | '9MOBILE';
export type VtuServiceType = 'airtime' | 'data';

export type WalletTransactionType =
  | 'referral_reward'
  | 'welcome_bonus'
  | 'coin_referral_reward'
  | 'coin_welcome_bonus'
  | 'coin_admin_adjustment'
  | 'airtime_purchase'
  | 'data_purchase'
  | 'refund'
  | 'admin_adjustment';

export type WalletTransactionStatus = 'PENDING' | 'COMPLETED' | 'FAILED' | 'REVERSED';

export type ReferralStatus = 'PENDING_VERIFICATION' | 'QUALIFIED' | 'CREDITED' | 'REJECTED';

export type ReferralTriggerEvent = 'EMAIL_VERIFIED' | 'FIRST_VERIFIED_BOOKING';

export type RewardProgramMode = 'COINS' | 'NGN_VTU';

export interface WalletAccount {
  uid: string;
  referralCode: string;
  coinsBalance: number;
  pendingCoins: number;
  totalCoinsEarned: number;
  totalCoinsSpent: number;
  balanceNaira: number;
  pendingRewardsNaira: number;
  totalEarnedNaira: number;
  totalSpentNaira: number;
  currency: 'NGN' | 'COINS';
  createdAt?: string;
  updatedAt?: string;
}

export interface WalletTransaction {
  id: string;
  ownerId: string;
  type: WalletTransactionType;
  direction: 'credit' | 'debit';
  currencyUnit?: 'COINS' | 'NGN';
  coinsAmount?: number;
  coinsBalanceAfter?: number;
  amountNaira: number;
  balanceAfterNaira: number;
  status: WalletTransactionStatus;
  reference: string;
  title: string;
  description: string;
  network?: MobileNetworkCode;
  phoneNumber?: string;
  planCode?: string;
  referralId?: string;
  providerResponse?: string;
  createdAt: string;
  updatedAt?: string;
}

export interface ReferralRecord {
  id: string;
  referrerUid: string;
  refereeUid: string;
  refereeFirstName: string;
  referralCode: string;
  status: ReferralStatus;
  rewardMode?: RewardProgramMode;
  referrerRewardCoins?: number;
  refereeBonusCoins?: number;
  referrerRewardNaira: number;
  refereeBonusNaira: number;
  triggerEvent: ReferralTriggerEvent;
  creditedAt?: string;
  createdAt: string;
  updatedAt?: string;
}

export interface ReferralConfig {
  rewardMode: RewardProgramMode;
  referrerRewardCoins: number;
  refereeBonusCoins: number;
  coinToNairaRate: number;
  referrerRewardNaira: number;
  refereeBonusNaira: number;
  triggerEvent: ReferralTriggerEvent;
  programEnabled: boolean;
  minAirtimeNaira: number;
  maxAirtimeNaira: number;
  updatedAt?: string;
}

export interface VtuDataPlan {
  code: string;
  network: MobileNetworkCode;
  name: string;
  dataVolume: string;
  validity: string;
  priceNaira: number;
  tier: 'SME' | 'Corporate' | 'Direct';
  providerVariationCode: string;
}

export interface VtuCatalogResponse {
  providerConfigured: boolean;
  providerName: string;
  mode: 'live' | 'sandbox' | 'unconfigured';
  networks: Array<{
    code: MobileNetworkCode;
    label: string;
    serviceIdAirtime: string;
    serviceIdData: string;
  }>;
  airtimePresetsNaira: number[];
  minAirtimeNaira: number;
  maxAirtimeNaira: number;
  dataPlans: VtuDataPlan[];
}

