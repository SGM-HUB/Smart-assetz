import React from 'react';
import {
  ArrowUpRight,
  BookOpen,
  Briefcase,
  Building2,
  ChevronLeft,
  ChevronRight,
  CreditCard,
  GraduationCap,
  Home,
  Hotel,
  KeyRound,
  Landmark,
  LayoutDashboard,
  Plus,
  ShieldCheck,
  Tag,
  UserCheck,
  Users,
  X,
} from 'lucide-react';
import { useMarketplace } from '../context/MarketplaceContext';
import { PartnerRole } from '../types/marketplace';
import { BrandLogo } from './BrandLogo';
import { canAccessWebAdminPortal } from '../utils/appRuntime';

interface PartnerSidebarProps {
  collapsed: boolean;
  onToggleCollapse: () => void;
  mobileOpen: boolean;
  onCloseMobile: () => void;
}

interface SidebarNavItem {
  label: string;
  path: string;
  icon: React.ComponentType<{ className?: string }>;
  roleMatch?: PartnerRole;
}

const WORKSPACE_ITEMS: SidebarNavItem[] = [
  { label: 'Overview Dashboard', path: '/partner-overview', icon: LayoutDashboard },
  { label: 'Onboarding & KYC', path: '/onboarding', icon: UserCheck },
  { label: 'Subscription Packages', path: '/subscriptions', icon: CreditCard },
];

const STAKEHOLDER_ITEMS: SidebarNavItem[] = [
  { label: 'Tenants Portal', path: '/tenant-portal', icon: Users, roleMatch: 'Tenants' },
  {
    label: 'Landlord / Landlady',
    path: '/landlord-portal',
    icon: Home,
    roleMatch: 'Landlord / Landlady',
  },
  { label: 'Agent Portal', path: '/agent-portal', icon: Briefcase, roleMatch: 'Agent' },
  { label: 'Seller Portal', path: '/seller-portal', icon: Tag, roleMatch: 'Seller' },
  { label: 'Students Portal', path: '/student-portal', icon: BookOpen, roleMatch: 'Students' },
];

const SECTOR_ITEMS: SidebarNavItem[] = [
  { label: 'Land Suite', path: '/land-manager', icon: Landmark, roleMatch: 'Land Manager' },
  {
    label: 'Property Suite',
    path: '/property-manager',
    icon: Building2,
    roleMatch: 'Property Manager',
  },
  {
    label: 'Hostel Suite',
    path: '/hostel-manager',
    icon: GraduationCap,
    roleMatch: 'Hostel Manager',
  },
  {
    label: 'Shortlet Suite',
    path: '/shortlet-host',
    icon: KeyRound,
    roleMatch: 'Shortlet Host',
  },
  { label: 'Hotel Suite', path: '/hotel-admin', icon: Hotel, roleMatch: 'Hotel Admin' },
];

const GOVERNANCE_ITEMS: SidebarNavItem[] = [
  {
    label: 'AYSMART Super Admin',
    path: '/admin',
    icon: ShieldCheck,
    roleMatch: 'AYSMART Super Admin',
  },
];

export const PartnerSidebar: React.FC<PartnerSidebarProps> = ({
  collapsed,
  onToggleCollapse,
  mobileOpen,
  onCloseMobile,
}) => {
  const {
    currentPath,
    navigate,
    activePartner,
    verificationDocs,
    imageSubmissions,
    setActiveRole,
    openCreateListingModal,
    user,
  } = useMarketplace();
  const cleanPath = currentPath.split('?')[0].replace(/\/+$/, '') || '/';
  const pendingDocsCount =
    verificationDocs.filter((d) => d.status === 'Pending Review').length +
    imageSubmissions.filter((i) => i.status === 'Pending Admin Verification').length;

  const handleNav = (item: SidebarNavItem) => {
    if (item.roleMatch) {
      setActiveRole(item.roleMatch, false);
    }
    navigate(item.path);
    onCloseMobile();
  };

  const renderGroup = (title: string, items: SidebarNavItem[]) => (
    <div className="space-y-1">
      {!collapsed && (
        <div className="px-3 pb-1 text-[11px] font-semibold tracking-wide text-slate-400 dark:text-slate-500">
          {title}
        </div>
      )}
      {items.map((item) => {
        const Icon = item.icon;
        const active = cleanPath === item.path;
        return (
          <button
            key={item.path}
            type="button"
            onClick={() => handleNav(item)}
            title={collapsed ? item.label : undefined}
            className={`flex w-full items-center gap-3 rounded-xl px-3 py-2 text-sm font-medium transition-colors whitespace-nowrap shrink-0 ${
              active
                ? 'bg-[#5B21B6] text-white'
                : 'text-slate-700 hover:bg-slate-100 hover:text-slate-900 dark:text-slate-300 dark:hover:bg-slate-800/80 dark:hover:text-white'
            } ${collapsed ? 'justify-center px-2' : ''}`}
          >
            <Icon className="h-4 w-4 shrink-0" />
            {!collapsed && <span className="truncate">{item.label}</span>}
            {!collapsed && item.path === '/admin' && pendingDocsCount > 0 && (
              <span
                className={`ml-auto font-mono text-[11px] font-semibold tabular-nums ${
                  active ? 'text-violet-200' : 'text-amber-600 dark:text-amber-400'
                }`}
              >
                {pendingDocsCount}
              </span>
            )}
          </button>
        );
      })}
    </div>
  );

  const sidebarContent = (
    <div className="flex h-full flex-col justify-between overflow-y-auto border-r border-white/55 bg-white/64 backdrop-blur-2xl dark:border-white/14 dark:bg-[#0D031C]/62">
      <div>
        {/* Mobile Drawer Header (desktop uses fixed PartnerHeader) */}
        <div className="flex h-16 items-center justify-between border-b border-slate-200 px-4 lg:hidden dark:border-slate-800">
          <button
            type="button"
            onClick={() => {
              navigate('/partner-overview');
              onCloseMobile();
            }}
            className="flex items-center text-left focus:outline-none"
          >
            <BrandLogo size="sm" subtitle="partners.aysmartinvestment.com" />
          </button>

          <button
            type="button"
            onClick={onCloseMobile}
            aria-label="Close navigation menu"
            className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-100 dark:text-slate-400 dark:hover:bg-slate-800"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Navigation Links */}
        <nav aria-label="Partner & Stakeholder Portals" className="space-y-5 px-3 py-5">
          {renderGroup('Workspace', WORKSPACE_ITEMS)}
          {renderGroup('Stakeholder Portals', STAKEHOLDER_ITEMS)}
          {renderGroup('Sector Suites', SECTOR_ITEMS)}
          {canAccessWebAdminPortal() &&
            user.isAuthenticated &&
            user.role === 'ADMIN' &&
            renderGroup('Command Center', GOVERNANCE_ITEMS)}

          {/* Mobile quick actions inside drawer */}
          {!collapsed && (
            <div className="space-y-2 border-t border-slate-100 pt-4 lg:hidden dark:border-slate-800">
              <button
                type="button"
                onClick={() => {
                  onCloseMobile();
                  openCreateListingModal();
                }}
                className="flex min-h-[44px] w-full items-center justify-center gap-2 rounded-xl bg-[#5B21B6] px-3 text-xs font-semibold text-white"
              >
                <Plus className="h-4 w-4" />
                <span>Create New Listing</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  onCloseMobile();
                  navigate('/');
                }}
                className="flex min-h-[44px] w-full items-center justify-center gap-2 rounded-xl border border-slate-200 px-3 text-xs font-semibold text-slate-700 dark:border-slate-700 dark:text-slate-200"
              >
                <span>Consumer Marketplace</span>
                <ArrowUpRight className="h-3.5 w-3.5" />
              </button>
            </div>
          )}
        </nav>
      </div>

      {/* Bottom Partner Identity & Collapse Toggle */}
      <div className="border-t border-slate-200 p-3 dark:border-slate-800">
        {!collapsed && (
          <div className="mb-3 rounded-xl border border-slate-200 bg-slate-50 p-3 dark:border-slate-800 dark:bg-slate-900">
            <div className="truncate text-xs font-bold text-slate-900 dark:text-white">
              {activePartner.businessName}
            </div>
            <div className="mt-1 flex items-center gap-1.5 text-[11px] text-slate-600 dark:text-slate-400">
              {activePartner.kycStatus === 'Verified' && (
                <ShieldCheck className="h-3.5 w-3.5 shrink-0 text-[#059669]" />
              )}
              <span className="truncate">
                {activePartner.kycStatus} · {activePartner.subscriptionTier}
              </span>
            </div>
          </div>
        )}

        <button
          type="button"
          onClick={onToggleCollapse}
          aria-label={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
          className="hidden lg:flex w-full items-center justify-center gap-2 rounded-xl border border-slate-200 py-2 text-xs font-semibold text-slate-600 transition-colors hover:bg-slate-100 hover:text-slate-900 dark:border-slate-800 dark:text-slate-300 dark:hover:bg-slate-800"
        >
          {collapsed ? (
            <ChevronRight className="h-4 w-4" />
          ) : (
            <>
              <ChevronLeft className="h-4 w-4" />
              <span>Collapse Sidebar</span>
            </>
          )}
        </button>
      </div>
    </div>
  );

  return (
    <>
      {/* Desktop Fixed-Clearance Sticky Sidebar */}
      <aside
        className={`hidden lg:block shrink-0 transition-[width] duration-200 ${
          collapsed ? 'w-[72px]' : 'w-[260px]'
        }`}
      >
        <div className="sticky top-16 h-[calc(100vh-4rem)]">{sidebarContent}</div>
      </aside>

      {/* Mobile Slide-Over Drawer */}
      {mobileOpen && (
        <div className="fixed inset-0 z-50 flex lg:hidden">
          <div
            className="fixed inset-0 bg-slate-950/60 backdrop-blur-xs"
            onClick={onCloseMobile}
            aria-hidden="true"
          />
          <aside className="relative z-10 h-full w-72 max-w-[85vw]">{sidebarContent}</aside>
        </div>
      )}
    </>
  );
};
