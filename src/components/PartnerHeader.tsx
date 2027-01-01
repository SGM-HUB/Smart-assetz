import React from 'react';
import { ArrowUpRight, Calculator, Menu, MessageSquare, Moon, Plus, Sun } from 'lucide-react';
import { useMarketplace } from '../context/MarketplaceContext';
import { PartnerRole } from '../types/marketplace';
import { AuthAccountButton } from './AuthAccountButton';
import { BrandLogo } from './BrandLogo';
import { CurrencySwitcher } from './CurrencySwitcher';
import { PWAInstallButton } from './PWAInstallButton';
import { canAccessWebAdminPortal } from '../utils/appRuntime';

interface PartnerHeaderProps {
  onOpenMobileMenu: () => void;
}

const ROLE_OPTIONS: PartnerRole[] = [
  'AYSMART Super Admin',
  'Tenants',
  'Landlord / Landlady',
  'Agent',
  'Seller',
  'Students',
  'Land Manager',
  'Property Manager',
  'Hostel Manager',
  'Shortlet Host',
  'Hotel Admin',
];

const TOP_NAV_LINKS: { label: string; path: string; role?: PartnerRole }[] = [
  { label: 'Overview', path: '/partner-overview' },
  { label: 'Tenants', path: '/tenant-portal', role: 'Tenants' },
  { label: 'Landlord', path: '/landlord-portal', role: 'Landlord / Landlady' },
  { label: 'Agent', path: '/agent-portal', role: 'Agent' },
  { label: 'Seller', path: '/seller-portal', role: 'Seller' },
  { label: 'Students', path: '/student-portal', role: 'Students' },
];

export const PartnerHeader: React.FC<PartnerHeaderProps> = ({ onOpenMobileMenu }) => {
  const {
    currentPath,
    navigate,
    activeRole,
    setActiveRole,
    theme,
    toggleTheme,
    openCreateListingModal,
    openAuthModal,
    unreadChatCount,
    openChatDrawer,
    openCalculator,
    user,
  } = useMarketplace();

  const cleanPath = currentPath.split('?')[0].replace(/\/+$/, '') || '/';
  const visibleRoles =
    canAccessWebAdminPortal() && user.isAuthenticated && user.role === 'ADMIN'
      ? ROLE_OPTIONS
      : ROLE_OPTIONS.filter((r) => r !== 'AYSMART Super Admin');

  return (
    <header className="fixed top-0 right-0 left-0 z-40 h-[calc(4rem+env(safe-area-inset-top))] border-b border-white/55 bg-white/64 pt-[env(safe-area-inset-top)] shadow-xs backdrop-blur-2xl dark:border-white/14 dark:bg-[#0D031C]/60">
      <div className="flex h-16 items-center justify-between gap-3 px-3 sm:px-5 lg:px-6">
        {/* Zone 1: Mobile Drawer Button + Single-line SMART ASSETZ Brand Logo */}
        <div className="flex min-w-0 items-center gap-2.5 sm:gap-3 shrink-0">
          <button
            type="button"
            onClick={onOpenMobileMenu}
            aria-label="Open partner portal navigation"
            className="flex h-10 w-10 items-center justify-center rounded-xl border border-slate-200 text-slate-700 hover:bg-slate-100 lg:hidden dark:border-slate-800 dark:text-slate-200 dark:hover:bg-slate-800 shrink-0"
          >
            <Menu className="h-4 w-4" />
          </button>

          <button
            type="button"
            onClick={() => navigate('/partner-overview')}
            className="flex items-center rounded-xl px-1 py-1 text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#5B21B6] whitespace-nowrap shrink-0"
          >
            <BrandLogo size="sm" />
          </button>
        </div>

        {/* Zone 2: Clean Single-Line Portal Navigation Links (Desktop) */}
        <nav aria-label="Primary Portals" className="hidden xl:flex items-center gap-5">
          {TOP_NAV_LINKS.map((item) => {
            const active = cleanPath === item.path;
            return (
              <button
                key={item.path}
                type="button"
                onClick={() => {
                  if (item.role) {
                    setActiveRole(item.role, false);
                  }
                  navigate(item.path);
                }}
                className={`border-b-2 py-1 text-xs font-semibold transition-colors whitespace-nowrap shrink-0 ${
                  active
                    ? 'border-[#5B21B6] text-[#5B21B6] dark:border-violet-400 dark:text-violet-400'
                    : 'border-transparent text-slate-600 hover:text-slate-900 dark:text-slate-300 dark:hover:text-white'
                }`}
              >
                {item.label}
              </button>
            );
          })}
        </nav>

        {/* Zone 3: Role Switcher, Marketplace Link, Theme, Account & Primary Action */}
        <div className="flex items-center gap-1.5 sm:gap-2.5 shrink-0">
          <div className="flex items-center">
            <label htmlFor="role-portal-switcher" className="sr-only">
              Role & Portal Switcher
            </label>
            <select
              id="role-portal-switcher"
              value={activeRole}
              onChange={(e) => setActiveRole(e.target.value as PartnerRole, true)}
              className="h-9 sm:h-10 max-w-[126px] sm:max-w-[175px] rounded-xl border border-slate-200 bg-slate-50 px-2 sm:px-3 text-[11px] sm:text-xs font-semibold text-slate-800 focus:border-[#5B21B6] focus:outline-none dark:border-slate-800 dark:bg-slate-900 dark:text-slate-100"
            >
              {visibleRoles.map((role) => (
                <option key={role} value={role}>
                  {role}
                </option>
              ))}
            </select>
          </div>

          <button
            type="button"
            onClick={() => navigate('/marketplace')}
            className="hidden md:inline-flex h-10 items-center gap-1.5 rounded-xl border border-slate-200 px-3 text-xs font-semibold text-slate-700 transition-colors hover:border-[#5B21B6] hover:text-[#5B21B6] dark:border-slate-800 dark:text-slate-200 dark:hover:border-violet-400 dark:hover:text-violet-300 whitespace-nowrap shrink-0"
          >
            <span>Marketplace</span>
            <ArrowUpRight className="h-3.5 w-3.5" />
          </button>

          <div className="hidden md:flex items-center gap-1.5 shrink-0">
            <CurrencySwitcher compact />
            <button
              type="button"
              onClick={() => openCalculator()}
              aria-label="Open currency converter and mortgage calculator"
              title="Currency & Cost Calculator"
              className="flex h-10 w-10 items-center justify-center rounded-xl border border-slate-200 text-slate-700 transition-colors hover:border-[#5B21B6] hover:text-[#5B21B6] dark:border-slate-800 dark:text-slate-200 dark:hover:bg-slate-800 shrink-0"
            >
              <Calculator className="h-4 w-4" />
            </button>
          </div>

          <PWAInstallButton compact />

          <button
            type="button"
            onClick={() => openChatDrawer()}
            aria-label="Open Live Chat Inbox"
            className="relative flex h-9 w-9 sm:h-10 sm:w-10 items-center justify-center rounded-xl border border-slate-200 text-slate-700 transition-colors hover:bg-slate-100 dark:border-slate-800 dark:text-slate-200 dark:hover:bg-slate-800 shrink-0"
          >
            <MessageSquare className="h-4 w-4" />
            {unreadChatCount > 0 && (
              <span className="absolute -top-1 -right-1 flex h-4 min-w-[16px] items-center justify-center rounded-full bg-[#059669] px-1 font-mono text-[10px] font-bold text-white tabular-nums">
                {unreadChatCount > 9 ? '9+' : unreadChatCount}
              </span>
            )}
          </button>

          <button
            type="button"
            onClick={toggleTheme}
            aria-label={theme === 'dark' ? 'Switch to Light mode' : 'Switch to Dark mode'}
            className="flex h-9 w-9 sm:h-10 sm:w-10 items-center justify-center rounded-xl border border-slate-200 text-slate-700 transition-colors hover:bg-slate-100 dark:border-slate-800 dark:text-slate-200 dark:hover:bg-slate-800 shrink-0"
          >
            {theme === 'dark' ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
          </button>

          <button
            type="button"
            onClick={() => openCreateListingModal()}
            className="hidden sm:inline-flex h-10 items-center gap-1.5 rounded-xl bg-[#5B21B6] px-3.5 text-xs font-semibold text-white transition-colors hover:bg-[#7C3AED] whitespace-nowrap shrink-0"
          >
            <Plus className="h-3.5 w-3.5" />
            <span>New Listing</span>
          </button>

          <AuthAccountButton size="md" onAuthenticatedClick={openAuthModal} />
        </div>
      </div>
    </header>
  );
};
