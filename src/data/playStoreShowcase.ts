import { IMAGES } from './listings';

export interface PlayStoreScreenshotItem {
  id: string;
  title: string;
  shortLabel: string;
  caption: string;
  url: string;
  fileName: string;
}

export const PLAY_STORE_ICON_URL = '/playstore/playstore-icon-512x512.png';
export const PLAY_STORE_FEATURE_GRAPHIC_URL = '/playstore/feature-graphic-1024x500.png';

export const PLAY_STORE_SCREENSHOTS: PlayStoreScreenshotItem[] = [
  {
    id: 'shot-1',
    title: '1. Unified Super-App Home',
    shortLabel: 'Super Home',
    caption: 'Five verified property portals, currency switcher, and live trust checks.',
    url: '/playstore/screenshot-1-home.png',
    fileName: 'smart-assetz-playstore-01-home-1080x1920.png',
  },
  {
    id: 'shot-2',
    title: '2. Anti-Fraud Scorecard',
    shortLabel: 'Verification',
    caption: 'GPS pins, Street View proof, title documents, and verified partner badges.',
    url: '/playstore/screenshot-2-verification.png',
    fileName: 'smart-assetz-playstore-02-verification-1080x1920.png',
  },
  {
    id: 'shot-3',
    title: '3. Escrow & Inspection Calendar',
    shortLabel: 'Escrow Stays',
    caption: 'Book physical or virtual inspections and manage escrow-protected stays.',
    url: '/playstore/screenshot-3-booking.png',
    fileName: 'smart-assetz-playstore-03-booking-1080x1920.png',
  },
  {
    id: 'shot-4',
    title: '4. 360° Virtual Tours & FX',
    shortLabel: '360° Tours',
    caption: 'Interactive room views paired with live NGN, USD, GBP, and EUR pricing.',
    url: '/playstore/screenshot-4-tour.png',
    fileName: 'smart-assetz-playstore-04-tour-1080x1920.png',
  },
  {
    id: 'shot-5',
    title: '5. Partner Suite & Subscriptions',
    shortLabel: 'Partner Suite',
    caption: 'Partner role onboarding, identity verification, and monthly subscription plans.',
    url: '/playstore/screenshot-5-partner.png',
    fileName: 'smart-assetz-playstore-05-partner-1080x1920.png',
  },
];

export const VERIFIED_SECTOR_HIGHLIGHTS = [
  {
    id: 'land',
    title: 'Verified Land Allocations',
    description: 'Surveyed estates with C of O, Gazette, and physical GPS perimeter audits.',
    image: IMAGES.land,
    route: '/land',
  },
  {
    id: 'properties',
    title: 'Residential & Commercial Homes',
    description: 'Transparent rentals and outright home purchases with verified ownership.',
    image: IMAGES.property,
    route: '/properties',
  },
  {
    id: 'hostels',
    title: 'Campus Student Hostels',
    description: 'Safe lodges around top Nigerian universities with live room availability.',
    image: IMAGES.hostel,
    route: '/hostels',
  },
  {
    id: 'shortlets',
    title: 'Serviced Shortlets',
    description: 'Multi-photo audited apartments with refundable caution deposit protection.',
    image: IMAGES.shortlet,
    route: '/shortlets',
  },
  {
    id: 'hotels',
    title: 'Hotels & Executive Suites',
    description: 'Direct partner hotel reservations for business and corporate travel.',
    image: IMAGES.hotel,
    route: '/hotels',
  },
];
