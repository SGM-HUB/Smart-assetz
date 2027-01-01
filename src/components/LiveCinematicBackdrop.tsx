import React, { useEffect, useMemo, useState } from 'react';

export interface CinematicScene {
  id: string;
  src: string;
  alt: string;
  badge: string;
  location: string;
}

export const CINEMATIC_REEL: CinematicScene[] = [
  {
    id: 'estate-homes',
    src: '/src/assets/images/hero_nigerian_estate_1795215988462.jpg',
    alt: 'Contemporary glass luxury villa and landscaped driveway',
    badge: 'Luxury Estates & Homes',
    location: 'Abuja · Lagos · Ilorin',
  },
  {
    id: 'hotels-stays',
    src: '/src/assets/images/sector_hotel_suite_1795215988574.jpg',
    alt: 'Executive hotel poolside courtyard and illuminated suites at dusk',
    badge: 'Hotels & Stays',
    location: 'Executive Suites & Resorts',
  },
  {
    id: 'acres-land',
    src: '/src/assets/images/sector_land_parcel_1795215987100.jpg',
    alt: 'Aerial view of surveyed acres of dry table land with paved access roads',
    badge: 'Acres of Surveyed Land',
    location: 'C of O · Governor Consent',
  },
  {
    id: 'automotive-fleet',
    src: '/src/assets/images/automotive_smart_fleet_1798673411755.jpg',
    alt: 'Luxury black executive SUV and modern electric sedan on palm-lined avenue',
    badge: 'Automotive & Smart Ride',
    location: 'Chauffeur Site Inspections',
  },
  {
    id: 'shortlet-living',
    src: '/src/assets/images/sector_shortlet_interior_1795215987390.jpg',
    alt: 'Sunlit serviced shortlet apartment living space overlooking city skyline',
    badge: 'Serviced Shortlets',
    location: '24/7 Power · Verified Hosts',
  },
  {
    id: 'duplex-residences',
    src: '/src/assets/images/sector_property_duplex_1795215988814.jpg',
    alt: 'Modern detached duplex residence with glass balconies',
    badge: 'Inspected Residences',
    location: 'Lekki · Bodija · Maitama',
  },
  {
    id: 'campus-hostels',
    src: '/src/assets/images/sector_student_hostel_1795215988334.jpg',
    alt: 'Modern solar-powered student hostel residence near university campus',
    badge: 'Campus Student Hostels',
    location: 'KWASU · Unilorin · UI',
  },
];

function getPreferredSceneIndex(routePath?: string): number {
  if (!routePath) return 0;
  const clean = routePath.split('?')[0].toLowerCase();
  if (clean.startsWith('/land')) return 2;
  if (clean.startsWith('/hotel')) return 1;
  if (clean.startsWith('/shortlet')) return 4;
  if (clean.startsWith('/propert') || clean.startsWith('/landlord')) return 5;
  if (clean.startsWith('/hostel') || clean.startsWith('/student')) return 6;
  if (clean.startsWith('/onboarding') || clean.startsWith('/partner')) return 3;
  return 0;
}

interface LiveCinematicBackdropProps {
  /** Current app route so the opening scene matches the user's destination before continuing the reel */
  routePath?: string;
  /** 'app' adapts cleanly to Light & Dark mode; 'immersive' uses deep cinema contrast like the App Tour */
  variant?: 'app' | 'immersive';
  /** Milliseconds between scene crossfades */
  intervalMs?: number;
  /** Optional class override for positioning (fixed for app shells, absolute for modals) */
  positionClass?: string;
  /** Optional callback to report the active scene for floating scene labels */
  onSceneChange?: (scene: CinematicScene, index: number) => void;
}

export const LiveCinematicBackdrop: React.FC<LiveCinematicBackdropProps> = ({
  routePath,
  variant = 'app',
  intervalMs = 4200,
  positionClass = 'fixed inset-0 z-0',
  onSceneChange,
}) => {
  const preferredStart = useMemo(() => getPreferredSceneIndex(routePath), [routePath]);
  const [sceneIndex, setSceneIndex] = useState<number>(preferredStart);

  useEffect(() => {
    setSceneIndex(preferredStart);
  }, [preferredStart]);

  useEffect(() => {
    const timer = window.setInterval(() => {
      setSceneIndex((prev) => (prev + 1) % CINEMATIC_REEL.length);
    }, intervalMs);
    return () => window.clearInterval(timer);
  }, [intervalMs]);

  useEffect(() => {
    if (onSceneChange) {
      onSceneChange(CINEMATIC_REEL[sceneIndex], sceneIndex);
    }
  }, [sceneIndex, onSceneChange]);

  return (
    <div
      className={`pointer-events-none overflow-hidden select-none ${positionClass}`}
      aria-hidden="true"
    >
      {/* Crossfading Full-Bleed Real Estate, Hotel, Land, Automotive & Shortlet Photography Reel */}
      {CINEMATIC_REEL.map((scene, idx) => {
        const isActive = idx === sceneIndex;
        const motionClass = idx % 2 === 0 ? 'sa-kenburns' : 'sa-kenburns-alt';
        return (
          <img
            key={scene.id}
            src={scene.src}
            alt={scene.alt}
            referrerPolicy="no-referrer"
            className={`absolute inset-0 h-full w-full object-cover transition-opacity duration-1000 ease-in-out ${
              isActive ? `opacity-100 ${motionClass}` : 'opacity-0'
            }`}
          />
        );
      })}

      {/* Optical Frosted Veil: keeps photography vivid through glass while guaranteeing sharp legibility */}
      {variant === 'immersive' ? (
        <div className="absolute inset-0 bg-gradient-to-b from-[#090214]/65 via-[#090214]/40 to-[#090214]/82" />
      ) : (
        <>
          {/* Light Mode Luminous Pearl-Lavender Glass Veil */}
          <div className="absolute inset-0 bg-gradient-to-b from-white/58 via-[#F4EFFB]/44 to-white/66 transition-opacity duration-300 dark:opacity-0" />
          {/* Dark Mode Deep Obsidian-Purple Cinema Veil (matches App Tour) */}
          <div className="absolute inset-0 bg-gradient-to-b from-[#090214]/64 via-[#090214]/44 to-[#090214]/80 opacity-0 transition-opacity duration-300 dark:opacity-100" />
          {/* Subtle Ambient Prism Light Accents */}
          <div className="absolute -top-24 left-[8%] h-80 w-80 rounded-full bg-[#7C3AED]/18 blur-[110px] dark:bg-[#7C3AED]/26" />
          <div className="absolute bottom-[-8%] right-[6%] h-80 w-80 rounded-full bg-[#F5A800]/16 blur-[115px] dark:bg-[#F5A800]/14" />
        </>
      )}
    </div>
  );
};
