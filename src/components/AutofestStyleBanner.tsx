import React from 'react';
import { ArrowRight, BadgeCheck, Mail, Phone } from 'lucide-react';
import { motion } from 'motion/react';
import { useMarketplace } from '../context/MarketplaceContext';
import { PartnerRole } from '../types/marketplace';
import { APP_ICON_CIRCLE_SRC, BrandLogo } from './BrandLogo';
import { useCompanyConfig } from '../config/company';

interface AutofestStyleBannerProps {
  compact?: boolean;
  showPortalShortcuts?: boolean;
  onExploreClick?: () => void;
  exploreLabel?: string;
}

const PORTAL_SHORTCUTS: { label: string; role: PartnerRole; path: string }[] = [
  { label: 'Tenants', role: 'Tenants', path: '/tenant-portal' },
  { label: 'Landlord / Landlady', role: 'Landlord / Landlady', path: '/landlord-portal' },
  { label: 'Agent', role: 'Agent', path: '/agent-portal' },
  { label: 'Seller', role: 'Seller', path: '/seller-portal' },
  { label: 'Students', role: 'Students', path: '/student-portal' },
];

export const AutofestStyleBanner: React.FC<AutofestStyleBannerProps> = ({
  compact = false,
  showPortalShortcuts = true,
  onExploreClick,
  exploreLabel = 'Explore Consumer Marketplace',
}) => {
  const { navigate, setActiveRole } = useMarketplace();
  const company = useCompanyConfig();

  const handleShortcut = (role: PartnerRole, path: string) => {
    setActiveRole(role, false);
    navigate(path);
  };

  return (
    <section
      aria-label="SMART ASSETZ Corporate Banner"
      className={`relative overflow-hidden rounded-2xl border border-violet-200/90 bg-gradient-to-br from-[#F7F3FF] via-white to-[#F2EBFE] shadow-xs dark:border-violet-900/60 dark:from-[#1B0B36] dark:via-slate-900 dark:to-[#241046] ${
        compact ? 'px-4 py-4 sm:px-7 sm:py-5' : 'px-4 py-5 sm:px-8 sm:py-7'
      }`}
    >
      <div className="flex flex-col items-start justify-between gap-4 md:flex-row md:items-center">
        {/* Left Zone: Brand Wordmark + Contact Block + Optional Stakeholder Portal Shortcuts */}
        <div className="min-w-0 flex-1 space-y-2.5">
          <div className="pt-0.5">
            <BrandLogo size="lg" />
          </div>

          <div className="space-y-1 text-xs font-medium text-slate-900 sm:text-[13px] dark:text-slate-200">
            <a
              href={company.phoneHref}
              className="flex w-fit items-center gap-2 font-mono tabular-nums transition-colors hover:text-[#5B21B6] dark:hover:text-violet-300"
            >
              <Phone className="h-3.5 w-3.5 shrink-0 text-[#5B21B6] dark:text-violet-400" />
              <span>{company.phoneDisplay}</span>
            </a>
            <a
              href={`mailto:${company.supportEmail}`}
              className="flex w-fit items-center gap-2 break-all transition-colors hover:text-[#5B21B6] dark:hover:text-violet-300"
            >
              <Mail className="h-3.5 w-3.5 shrink-0 text-[#5B21B6] dark:text-violet-400" />
              <span>{company.supportEmail}</span>
            </a>
            {company.secondaryEmail && (
              <a
                href={`mailto:${company.secondaryEmail}`}
                className="flex w-fit items-center gap-2 break-all text-[11px] sm:text-xs text-slate-700 transition-colors hover:text-[#5B21B6] dark:text-slate-300 dark:hover:text-violet-300"
              >
                <Mail className="h-3 w-3 shrink-0 text-[#5B21B6] dark:text-violet-400" />
                <span>{company.secondaryEmail}</span>
              </a>
            )}
          </div>

          {/* Direct Portals Bar (Partner Workspace only) or Consumer Action */}
          <div className="flex flex-wrap items-center gap-1.5 pt-0.5">
            {showPortalShortcuts &&
              PORTAL_SHORTCUTS.map((item) => (
                <button
                  key={item.path}
                  type="button"
                  onClick={() => handleShortcut(item.role, item.path)}
                  className="h-8 rounded-lg border border-slate-900/15 bg-white/90 px-2.5 text-[11px] font-semibold text-slate-900 transition-colors hover:border-[#5B21B6] hover:bg-[#5B21B6] hover:text-white dark:border-slate-700 dark:bg-slate-800/90 dark:text-slate-100 dark:hover:border-violet-400 dark:hover:bg-violet-600 whitespace-nowrap shrink-0"
                >
                  {item.label}
                </button>
              ))}

            <button
              type="button"
              onClick={onExploreClick || (() => navigate('/'))}
              className="inline-flex h-9 items-center gap-1.5 rounded-xl bg-[#5B21B6] px-3.5 text-xs font-semibold text-white transition-colors hover:bg-[#7C3AED] whitespace-nowrap shrink-0"
            >
              <span>{exploreLabel}</span>
              <ArrowRight className="h-3.5 w-3.5" />
            </button>
          </div>
        </div>

        {/* Right Zone: Animated Arced Emblem + Synchronized Verified Badge */}
        <div className="flex shrink-0 items-center justify-center self-center md:self-auto">
          <div className="relative flex h-24 w-24 items-center justify-center sm:h-32 sm:w-32">
            {/* Soft synchronized emerald verification halo */}
            <motion.div
              aria-hidden="true"
              animate={{ scale: [0.96, 1.04, 0.96], opacity: [0.35, 0.7, 0.35] }}
              transition={{ duration: 3.2, repeat: Infinity, ease: 'easeInOut' }}
              className="absolute inset-2 rounded-full border border-emerald-400/50 bg-emerald-400/5 dark:border-emerald-500/40"
            />

            {/* Orbiting arced SMART ASSETZ ring + inline orbital verified node */}
            <motion.svg
              viewBox="0 0 200 200"
              className="h-full w-full"
              aria-hidden="true"
              animate={{ rotate: 360 }}
              transition={{ duration: 24, repeat: Infinity, ease: 'linear' }}
            >
              <defs>
                <path
                  id="smart-assetz-seal-ring"
                  d="M 100, 100 m -74, 0 a 74,74 0 1,1 148,0 a 74,74 0 1,1 -148,0"
                />
              </defs>

              <text
                fill="currentColor"
                className="fill-slate-950 font-display text-[13.5px] font-extrabold tracking-[0.2em] uppercase dark:fill-white"
              >
                <textPath href="#smart-assetz-seal-ring" startOffset="4%">
                  SMART ASSETZ · NIGERIA · VERIFIED ·
                </textPath>
              </text>

              {/* Emerald Verified node anchored on the orbital arc */}
              <g transform="translate(26, 100)">
                <circle r="9" fill="#059669" />
                <path
                  d="M -3.8 0.3 L -1.1 3 L 4 -2.5"
                  fill="none"
                  stroke="#FFFFFF"
                  strokeWidth="2.2"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />
              </g>
            </motion.svg>

            {/* Stationary official AY-SMART circular badge */}
            <img
              src={APP_ICON_CIRCLE_SRC}
              alt="AY-SMART Official Circular Logo"
              className="absolute h-[58%] w-[58%] rounded-full object-contain shadow-md ring-2 ring-[#F5A800]/60"
            />

            {/* Synchronized pulsing Verified Badge seal */}
            <motion.div
              animate={{ y: [0, -2, 0], scale: [1, 1.05, 1] }}
              transition={{ duration: 2.6, repeat: Infinity, ease: 'easeInOut' }}
              className="absolute -bottom-0.5 right-0 flex items-center gap-1 rounded-md border border-emerald-200 bg-[#059669] px-1.5 py-0.5 text-[9px] font-extrabold tracking-wide text-white shadow-sm dark:border-emerald-700"
            >
              <BadgeCheck className="h-3 w-3 shrink-0 text-white" />
              <span>VERIFIED</span>
            </motion.div>
          </div>
        </div>
      </div>
    </section>
  );
};
