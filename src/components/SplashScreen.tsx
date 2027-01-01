import React, { useEffect, useState } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { ArrowRight, CarFront, ShieldCheck } from 'lucide-react';
import { APP_EMBLEM_DARK_BG_SRC, APP_WORDMARK_LIGHT_SRC } from './BrandLogo';
import { LiveCinematicBackdrop } from './LiveCinematicBackdrop';

const FIRST_LAUNCH_BANNER_KEY = 'smart_assetz_first_launch_banner_seen_v1';
const SMART_RIDE_BANNER_SRC = '/assets/aistudio/A500F4A4-FF84-4A8E-884D-6A0D29538C34_e064ba1a.jpeg';

type LaunchPhase = 'banner' | 'splash' | 'done';

export const SplashScreen: React.FC = () => {
  const [phase, setPhase] = useState<LaunchPhase>(() => {
    if (typeof window === 'undefined') return 'splash';
    try {
      const seen = window.localStorage.getItem(FIRST_LAUNCH_BANNER_KEY);
      return seen === 'true' ? 'splash' : 'banner';
    } catch {
      return 'splash';
    }
  });

  // Mark the Smart Ride launch banner as seen as soon as first launch shows it
  useEffect(() => {
    if (phase === 'banner' && typeof window !== 'undefined') {
      try {
        window.localStorage.setItem(FIRST_LAUNCH_BANNER_KEY, 'true');
      } catch {
        // ignore storage errors
      }
      const bannerTimer = window.setTimeout(() => {
        setPhase('splash');
      }, 2500);
      return () => window.clearTimeout(bannerTimer);
    }
    if (phase === 'splash') {
      const splashTimer = window.setTimeout(() => {
        setPhase('done');
      }, 1150);
      return () => window.clearTimeout(splashTimer);
    }
    return undefined;
  }, [phase]);

  return (
    <AnimatePresence mode="wait">
      {phase === 'banner' && (
        <motion.div
          key="smart-ride-first-launch-banner"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0, transition: { duration: 0.35, ease: 'easeOut' } }}
          className="fixed inset-0 z-[110] flex flex-col items-center justify-between bg-[#090418] text-white"
          aria-label="AY SMART INVESTMENT LTD Smart Ride First Launch Welcome"
        >
          {/* Full-bleed crisp Smart Assetz · Smart Ride Banner Backdrop */}
          <div className="relative flex w-full flex-1 items-center justify-center overflow-hidden">
            <img
              src={SMART_RIDE_BANNER_SRC}
              alt="AY SMART INVESTMENT LTD — Smart Assetz · Smart Ride"
              className="h-full w-full object-cover object-center sm:object-contain"
            />
            <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-[#090418] via-transparent to-[#090418]/75" />

            {/* Top Welcome Badge */}
            <div className="absolute top-5 left-4 right-4 flex items-center justify-between gap-2 sm:top-7 sm:left-8 sm:right-8">
              <span className="inline-flex items-center gap-1.5 rounded-full border border-white/20 bg-black/55 px-3 py-1.5 text-[11px] font-bold tracking-wider text-amber-300 backdrop-blur-md">
                <CarFront className="h-3.5 w-3.5 text-emerald-400" />
                <span>FIRST LAUNCH · SMART RIDE</span>
              </span>
              <button
                type="button"
                onClick={() => setPhase('splash')}
                className="inline-flex min-h-[40px] items-center gap-1.5 rounded-full border border-white/25 bg-black/60 px-4 text-xs font-bold text-white backdrop-blur-md transition hover:bg-[#5B21B6]"
              >
                <span>Skip</span>
                <ArrowRight className="h-3.5 w-3.5" />
              </button>
            </div>
          </div>

          {/* Bottom Bar + Progress */}
          <div className="w-full max-w-2xl px-5 pt-3 pb-7 sm:pb-9 text-center">
            <div className="flex flex-wrap items-center justify-center gap-2 text-xs font-medium text-violet-100/90">
              <ShieldCheck className="h-4 w-4 text-emerald-400 shrink-0" />
              <span>Real Estate, Verified Stays &amp; Executive Smart Ride Inspection Shuttles</span>
            </div>

            <div className="mx-auto mt-3.5 h-1.5 w-52 overflow-hidden rounded-full bg-white/15">
              <motion.div
                initial={{ width: '0%' }}
                animate={{ width: '100%' }}
                transition={{ duration: 2.35, ease: 'linear' }}
                className="h-full rounded-full bg-gradient-to-r from-[#5B21B6] via-amber-400 to-[#059669]"
              />
            </div>

            <div className="mt-4">
              <button
                type="button"
                onClick={() => setPhase('splash')}
                className="inline-flex min-h-[44px] items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-[#5B21B6] to-[#059669] px-6 text-xs font-bold text-white shadow-lg transition hover:brightness-110"
              >
                <span>Enter SMART ASSETZ</span>
                <ArrowRight className="h-4 w-4" />
              </button>
            </div>
          </div>
        </motion.div>
      )}

      {phase === 'splash' && (
        <motion.div
          key="aysmart-splash"
          initial={{ opacity: 0.95 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0, transition: { duration: 0.35, ease: 'easeOut' } }}
          className="fixed inset-0 z-[100] flex flex-col items-center justify-center overflow-hidden bg-[#090214] px-6 text-center"
          aria-label="SMART ASSETZ loading screen"
        >
          <LiveCinematicBackdrop variant="immersive" positionClass="absolute inset-0 z-0" intervalMs={2400} />

          <div className="relative z-10 flex flex-col items-center rounded-[32px] border border-white/28 bg-white/12 px-8 py-9 shadow-[0_28px_80px_rgba(0,0,0,0.6)] backdrop-blur-2xl ring-1 ring-inset ring-white/20">
            <motion.div
              animate={{
                scale: [1, 1.07, 1],
                opacity: [0.92, 1, 0.92],
              }}
              transition={{
                duration: 1.4,
                repeat: Infinity,
                ease: 'easeInOut',
              }}
              className="flex flex-col items-center gap-4"
            >
              <div className="relative flex h-28 w-28 sm:h-32 sm:w-32 items-center justify-center rounded-3xl bg-[#3E0A6E]/75 p-3 shadow-2xl shadow-black/50 ring-1 ring-[#F5A800]/60 backdrop-blur-xl">
                <img
                  src={APP_EMBLEM_DARK_BG_SRC}
                  alt="AY-SMART original emblem"
                  className="h-full w-full object-contain"
                />
              </div>

              <div className="flex flex-col items-center gap-2">
                <img
                  src={APP_WORDMARK_LIGHT_SRC}
                  alt="AY SMART original wordmark"
                  className="h-7 sm:h-8 w-auto object-contain"
                />
                <div className="font-display text-sm sm:text-base font-extrabold tracking-[0.22em] text-[#FDE047]">
                  SMART ASSETZ
                </div>
              </div>
            </motion.div>

            <p className="mt-5 text-[11px] font-semibold uppercase tracking-[0.22em] text-[#FDE047]">
              Driving Dreams · Building Futures
            </p>
            <p className="mt-1.5 text-xs font-medium text-white/85">
              Verified Land · Homes · Hostels · Shortlets · Hotels · Smart Ride
            </p>
          </div>
        </motion.div>
      )}
    </AnimatePresence>
  );
};
