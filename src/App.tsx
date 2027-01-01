import React, { useEffect, useState } from 'react';
import { APIProvider } from '@vis.gl/react-google-maps';
import { AlertCircle, AlertTriangle, CheckCircle2, Info, Lock, ShieldCheck, Sparkles, X } from 'lucide-react';
import { isPartnerAccountRole, MarketplaceProvider, useMarketplace } from './context/MarketplaceContext';
import { AppErrorBoundary } from './components/AppErrorBoundary';
import { PartnerSidebar } from './components/PartnerSidebar';
import { PartnerHeader } from './components/PartnerHeader';
import { CreateListingModal } from './components/CreateListingModal';
import { TopBar } from './components/TopBar';
import { MobileBottomDock } from './components/MobileBottomDock';
import { AuthModal } from './components/AuthModal';
import { ChatInboxDrawer } from './components/ChatInboxDrawer';
import { CompareDrawer } from './components/CompareDrawer';
import { CurrencyCalculatorModal } from './components/CurrencyCalculatorModal';
import { NotificationInboxModal } from './components/NotificationInboxModal';
import { Footer } from './components/Footer';
import { SplashScreen } from './components/SplashScreen';
import { OnboardingShowcase } from './components/OnboardingShowcase';
import { OfflineIndicator } from './components/OfflineIndicator';
import { LiveCinematicBackdrop } from './components/LiveCinematicBackdrop';
import { LegalPage } from './pages/LegalPages';
import { BrandKitAndPlayStorePage } from './pages/BrandKitAndPlayStorePage';
import { CompanyAndRoadmapPage } from './pages/CompanyAndRoadmapPage';
import { RootLandingPage } from './pages/RootLandingPage';
import { AuthActionPage } from './pages/AuthActionPage';
import {
  canAccessWebAdminPortal,
  isAdminWebDomain,
  isRootCompanyDomain,
} from './utils/appRuntime';
import {
  dispatchMapsLoadFailed,
  dispatchQuotaExceeded,
  GMP_QUOTA_DOCS_URL,
  GMP_QUOTA_EVENT,
  GOOGLE_MAPS_API_KEY,
  HAS_GOOGLE_MAPS_KEY,
  isMapsQuotaError,
} from './utils/mapsQuota';

// Partner & Admin Workspace Pages (static imports prevent mobile/Safari module chunk failures)
import { PartnerOverviewPage } from './pages/PartnerOverviewPage';
import { PartnerOnboardingPage } from './pages/PartnerOnboardingPage';
import { PartnerSubscriptionsPage } from './pages/PartnerSubscriptionsPage';
import { LandManagerPage } from './pages/LandManagerPage';
import { PropertyManagerPage } from './pages/PropertyManagerPage';
import { HostelManagerPage } from './pages/HostelManagerPage';
import { ShortletHostPage } from './pages/ShortletHostPage';
import { HotelAdminPage } from './pages/HotelAdminPage';
import { SuperAdminPage } from './pages/SuperAdminPage';
import {
  AgentPortalPage,
  LandlordPortalPage,
  SellerPortalPage,
  StudentPortalPage,
  TenantPortalPage,
} from './pages/StakeholderPortalsPage';

// Consumer Marketplace Pages
import { HomePage } from './pages/HomePage';
import { LandPortal } from './pages/LandPortal';
import { PropertiesPortal } from './pages/PropertiesPortal';
import { HostelsPortal, HotelsPortal, ShortletsPortal } from './pages/HospitalityPortals';
import { ListingDetailPage } from './pages/ListingDetailPage';
import { LocationLandingPage } from './pages/LocationLandingPage';
import { AccountHubPage } from './pages/AccountHubPage';
import { SearchResultsPage } from './pages/SearchResultsPage';
import { WalletAndRewardsPanel } from './components/WalletAndRewardsPanel';

const ToastBanner: React.FC = () => {
  const { toast, clearToast } = useMarketplace();
  if (!toast) return null;

  const Icon =
    toast.tone === 'error'
      ? AlertCircle
      : toast.tone === 'info'
      ? Info
      : CheckCircle2;

  return (
    <div
      role="status"
      aria-live="polite"
      className="fixed top-20 sm:top-24 right-4 z-50 flex max-w-sm items-start gap-2.5 rounded-2xl border border-white/60 bg-white/80 p-3.5 shadow-2xl backdrop-blur-2xl dark:border-white/20 dark:bg-[#140529]/82"
    >
      <Icon
        className={`mt-0.5 h-4 w-4 shrink-0 ${
          toast.tone === 'error'
            ? 'text-red-600'
            : toast.tone === 'info'
            ? 'text-violet-700 dark:text-violet-400'
            : 'text-[#059669]'
        }`}
      />
      <p className="text-xs font-medium text-slate-800 dark:text-slate-100">{toast.message}</p>
      <button
        type="button"
        onClick={clearToast}
        aria-label="Dismiss notification"
        className="ml-auto rounded-lg p-0.5 text-slate-400 hover:text-slate-700 dark:hover:text-white"
      >
        <X className="h-3.5 w-3.5" />
      </button>
    </div>
  );
};

const MapsQuotaBanner: React.FC<{ visible: boolean; onDismiss: () => void }> = ({
  visible,
  onDismiss,
}) => {
  if (!visible) return null;
  return (
    <div
      role="alert"
      className="fixed top-0 right-0 left-0 z-50 flex items-center justify-center gap-3 border-b border-amber-200 bg-amber-50 px-4 py-2 text-center text-xs md:text-sm text-amber-900 shadow-sm"
    >
      <div className="flex items-center gap-2">
        <AlertTriangle className="h-4 w-4 shrink-0 text-amber-700" />
        <span>
          Google Maps Platform quota reached. If you are the app owner, visit{' '}
          <a
            href={GMP_QUOTA_DOCS_URL}
            target="_blank"
            rel="noopener noreferrer"
            className="font-semibold text-amber-950 underline hover:text-amber-800"
          >
            Google Maps billing portal
          </a>{' '}
          for instructions to update your account.
        </span>
      </div>
      <button
        type="button"
        onClick={onDismiss}
        aria-label="Dismiss Maps quota notice"
        className="rounded-md p-1 text-amber-800 hover:bg-amber-100"
      >
        <X className="h-3.5 w-3.5" />
      </button>
    </div>
  );
};

const CONSUMER_PATHS = [
  '/',
  '/marketplace',
  '/auth/action',
  '/land',
  '/properties',
  '/hostels',
  '/shortlets',
  '/hotels',
  '/search',
  '/account',
  '/wallet',
  '/privacy',
  '/terms',
  '/delete-account',
  '/brand-kit',
  '/about',
  '/company',
];

function isCompanyWebsiteRoute(cleanPath: string): boolean {
  return isRootCompanyDomain() && cleanPath === '/';
}

const PARTNER_SUITE_PATHS = [
  '/partner-overview',
  '/subscriptions',
  '/land-manager',
  '/property-manager',
  '/hostel-manager',
  '/shortlet-host',
  '/hotel-admin',
  '/landlord-portal',
  '/agent-portal',
  '/seller-portal',
];

function isConsumerRoute(cleanPath: string, isConsumerUser: boolean): boolean {
  if (
    CONSUMER_PATHS.includes(cleanPath) ||
    cleanPath.startsWith('/listing/') ||
    cleanPath.startsWith('/locations/')
  ) {
    return true;
  }
  // Keep Tenant & Student portals inside Consumer Shell for consumers & guests
  if (isConsumerUser && (cleanPath === '/tenant-portal' || cleanPath === '/student-portal')) {
    return true;
  }
  return false;
}

const WorkspaceShell: React.FC = () => {
  const { currentPath, user, openAuthModal, navigate } = useMarketplace();
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const rawCleanPath = currentPath.split('?')[0].replace(/\/+$/, '') || '/';
  const adminDomainMode = isAdminWebDomain();
  const cleanPath = adminDomainMode && rawCleanPath === '/' ? '/admin' : rawCleanPath;
  const webAdminAllowed = canAccessWebAdminPortal();
  const isAdmin = user.isAuthenticated && user.role === 'ADMIN';
  const isPartner = user.isAuthenticated && (isPartnerAccountRole(user.role) || isAdmin);
  const isConsumerOnlyUser = !user.isAuthenticated || !isPartner;

  if (isCompanyWebsiteRoute(cleanPath)) {
    return <RootLandingPage />;
  }

  // Strictly block /admin inside installed Android TWA / standalone app mode
  if (cleanPath === '/admin' && !webAdminAllowed) {
    return (
      <div className="sa-glass-app relative min-h-screen overflow-x-clip pt-[calc(76px+env(safe-area-inset-top))] sm:pt-[calc(84px+env(safe-area-inset-top))] text-slate-900 transition-colors dark:text-slate-100">
        <LiveCinematicBackdrop routePath="/" variant="app" />
        <div className="relative z-10 flex min-h-[calc(100vh-84px)] flex-col">
          <TopBar />
          <main className="mx-auto max-w-xl flex-1 px-4 py-16 sm:px-6">
            <div className="sa-glass-panel rounded-3xl p-6 sm:p-8 text-center">
              <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-violet-50/90 text-[#5B21B6] dark:bg-violet-950/60 dark:text-violet-300">
                <Lock className="h-6 w-6" />
              </div>
              <h1 className="mt-4 font-display text-xl sm:text-2xl font-extrabold text-slate-900 dark:text-white">
                Admin Portal Is Web-Only
              </h1>
              <p className="mt-2 text-sm text-slate-600 dark:text-slate-300">
                For Google Play compliance and security, the SMART ASSETZ Admin Command Center runs exclusively on the web at{' '}
                <strong className="text-[#5B21B6] dark:text-[#FDE047]">admin.aysmartinvestmentltd.com</strong> or{' '}
                <strong className="text-[#5B21B6] dark:text-[#FDE047]">app.aysmartinvestmentltd.com/admin</strong>.
              </p>
              <div className="mt-6 flex justify-center">
                <button
                  type="button"
                  onClick={() => navigate('/')}
                  className="rounded-xl bg-[#5B21B6] px-5 py-2.5 text-xs font-semibold text-white hover:bg-[#7C3AED]"
                >
                  Return to SMART ASSETZ App
                </button>
              </div>
            </div>
          </main>
          <Footer />
          <MobileBottomDock />
        </div>
      </div>
    );
  }

  const inConsumerMode = isConsumerRoute(cleanPath, isConsumerOnlyUser);

  if (inConsumerMode) {
    let consumerView: React.ReactNode = <HomePage />;
    if (cleanPath === '/' || cleanPath === '/marketplace') consumerView = <HomePage />;
    else if (cleanPath === '/auth/action') consumerView = <AuthActionPage />;
    else if (cleanPath === '/land') consumerView = <LandPortal />;
    else if (cleanPath === '/properties') consumerView = <PropertiesPortal />;
    else if (cleanPath === '/hostels') consumerView = <HostelsPortal />;
    else if (cleanPath === '/shortlets') consumerView = <ShortletsPortal />;
    else if (cleanPath === '/hotels') consumerView = <HotelsPortal />;
    else if (cleanPath === '/search') consumerView = <SearchResultsPage />;
    else if (cleanPath === '/account') consumerView = <AccountHubPage />;
    else if (cleanPath === '/wallet') {
      consumerView = (
        <div className="mx-auto max-w-4xl px-4 py-6 sm:px-6 sm:py-8">
          <WalletAndRewardsPanel />
        </div>
      );
    }
    else if (cleanPath === '/privacy') consumerView = <LegalPage mode="privacy" />;
    else if (cleanPath === '/terms') consumerView = <LegalPage mode="terms" />;
    else if (cleanPath === '/delete-account') consumerView = <LegalPage mode="delete-account" />;
    else if (cleanPath === '/brand-kit') consumerView = <BrandKitAndPlayStorePage />;
    else if (cleanPath === '/about' || cleanPath === '/company') consumerView = <CompanyAndRoadmapPage />;
    else if (cleanPath === '/tenant-portal') consumerView = <TenantPortalPage />;
    else if (cleanPath === '/student-portal') consumerView = <StudentPortalPage />;
    else if (cleanPath.startsWith('/listing/')) {
      consumerView = <ListingDetailPage listingId={cleanPath.replace('/listing/', '')} />;
    } else if (cleanPath.startsWith('/locations/')) {
      consumerView = <LocationLandingPage slug={cleanPath.replace('/locations/', '')} />;
    }

    return (
      <div className="sa-glass-app relative min-h-screen overflow-x-clip pt-[calc(76px+env(safe-area-inset-top))] sm:pt-[calc(84px+env(safe-area-inset-top))] text-slate-900 transition-colors dark:text-slate-100">
        <LiveCinematicBackdrop routePath={cleanPath} variant="app" />
        <div className="relative z-10 flex min-h-[calc(100vh-84px)] flex-col">
          <TopBar />
          <main className="flex-1">{consumerView}</main>
          <Footer />
          <MobileBottomDock />
          <CompareDrawer />
        </div>
      </div>
    );
  }

  // Strictly protect Partner Suite & Admin URL boundaries
  if (cleanPath === '/admin' && !isAdmin) {
    return (
      <div className="sa-glass-app relative min-h-screen overflow-x-clip pt-[calc(76px+env(safe-area-inset-top))] sm:pt-[calc(84px+env(safe-area-inset-top))] text-slate-900 transition-colors dark:text-slate-100">
        <LiveCinematicBackdrop routePath={cleanPath} variant="app" />
        <div className="relative z-10 flex min-h-[calc(100vh-84px)] flex-col">
          <TopBar />
          <main className="mx-auto max-w-2xl flex-1 px-4 py-16 sm:px-6">
            <div className="sa-glass-panel rounded-3xl p-6 sm:p-8 text-center">
              <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-violet-50/90 text-[#5B21B6] dark:bg-violet-950/60 dark:text-violet-300">
                <Lock className="h-6 w-6" />
              </div>
              <h1 className="mt-4 font-display text-xl sm:text-2xl font-extrabold text-slate-900 dark:text-white">
                Admin Command Center Restricted
              </h1>
              <p className="mt-2 text-sm text-slate-600 dark:text-slate-300">
                This command portal is reserved strictly for authorized SMART ASSETZ Administrators.
              </p>
              <div className="mt-6 flex flex-wrap items-center justify-center gap-3">
                {!user.isAuthenticated && (
                  <button
                    type="button"
                    onClick={openAuthModal}
                    className="inline-flex items-center gap-2 rounded-xl bg-[#5B21B6] px-5 py-2.5 text-xs font-semibold text-white hover:bg-[#7C3AED]"
                  >
                    <ShieldCheck className="h-4 w-4" />
                    Sign In with Admin Account
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => navigate('/')}
                  className="rounded-xl border border-slate-300/80 bg-white/70 px-5 py-2.5 text-xs font-semibold text-slate-800 backdrop-blur-md hover:bg-white dark:border-white/20 dark:bg-white/10 dark:text-white dark:hover:bg-white/20"
                >
                  Return to Marketplace
                </button>
              </div>
            </div>
          </main>
          <Footer />
          <MobileBottomDock />
        </div>
      </div>
    );
  }

  if (PARTNER_SUITE_PATHS.includes(cleanPath) && !isPartner) {
    return (
      <div className="sa-glass-app relative min-h-screen overflow-x-clip pt-[calc(76px+env(safe-area-inset-top))] sm:pt-[calc(84px+env(safe-area-inset-top))] text-slate-900 transition-colors dark:text-slate-100">
        <LiveCinematicBackdrop routePath={cleanPath} variant="app" />
        <div className="relative z-10 flex min-h-[calc(100vh-84px)] flex-col">
          <TopBar />
          <main className="mx-auto max-w-2xl flex-1 px-4 py-16 sm:px-6">
            <div className="sa-glass-panel rounded-3xl p-6 sm:p-8 text-center">
              <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-violet-50/90 text-[#5B21B6] dark:bg-violet-950/60 dark:text-violet-300">
                <Sparkles className="h-6 w-6" />
              </div>
              <h1 className="mt-4 font-display text-xl sm:text-2xl font-extrabold text-slate-900 dark:text-white">
                Partner Suite Access Required
              </h1>
              <p className="mt-2 text-sm text-slate-600 dark:text-slate-300">
                Your account is registered as a consumer buyer/renter. To list land, properties, hostels, shortlets, or hotels, complete Partner Onboarding with BVN verification.
              </p>
              <div className="mt-6 flex flex-wrap items-center justify-center gap-3">
                <button
                  type="button"
                  onClick={() => navigate('/onboarding')}
                  className="inline-flex items-center gap-2 rounded-xl bg-[#5B21B6] px-5 py-2.5 text-xs font-semibold text-white hover:bg-[#7C3AED]"
                >
                  <ShieldCheck className="h-4 w-4" />
                  Apply for Partner Onboarding
                </button>
                <button
                  type="button"
                  onClick={() => navigate('/')}
                  className="rounded-xl border border-slate-300/80 bg-white/70 px-5 py-2.5 text-xs font-semibold text-slate-800 backdrop-blur-md hover:bg-white dark:border-white/20 dark:bg-white/10 dark:text-white dark:hover:bg-white/20"
                >
                  Back to Marketplace
                </button>
              </div>
            </div>
          </main>
          <Footer />
          <MobileBottomDock />
        </div>
      </div>
    );
  }

  let partnerView: React.ReactNode = <PartnerOverviewPage />;
  if (cleanPath === '/partner-overview') partnerView = <PartnerOverviewPage />;
  else if (cleanPath === '/onboarding') partnerView = <PartnerOnboardingPage />;
  else if (cleanPath === '/subscriptions') partnerView = <PartnerSubscriptionsPage />;
  else if (cleanPath === '/land-manager') partnerView = <LandManagerPage />;
  else if (cleanPath === '/property-manager') partnerView = <PropertyManagerPage />;
  else if (cleanPath === '/hostel-manager') partnerView = <HostelManagerPage />;
  else if (cleanPath === '/shortlet-host') partnerView = <ShortletHostPage />;
  else if (cleanPath === '/hotel-admin') partnerView = <HotelAdminPage />;
  else if (cleanPath === '/tenant-portal') partnerView = <TenantPortalPage />;
  else if (cleanPath === '/landlord-portal') partnerView = <LandlordPortalPage />;
  else if (cleanPath === '/agent-portal') partnerView = <AgentPortalPage />;
  else if (cleanPath === '/seller-portal') partnerView = <SellerPortalPage />;
  else if (cleanPath === '/student-portal') partnerView = <StudentPortalPage />;
  else if (cleanPath === '/admin' && isAdmin) partnerView = <SuperAdminPage />;

  return (
    <div className="sa-glass-app relative flex min-h-screen overflow-x-clip pt-[calc(4rem+env(safe-area-inset-top))] text-slate-900 transition-colors dark:text-slate-100">
      <LiveCinematicBackdrop routePath={cleanPath} variant="app" />
      <PartnerHeader onOpenMobileMenu={() => setMobileMenuOpen(true)} />
      <div className="relative z-10 flex min-w-0 flex-1">
        <PartnerSidebar
          collapsed={sidebarCollapsed}
          onToggleCollapse={() => setSidebarCollapsed((p) => !p)}
          mobileOpen={mobileMenuOpen}
          onCloseMobile={() => setMobileMenuOpen(false)}
        />

        <div className="flex min-w-0 flex-1 flex-col">
          <main className="flex-1 pb-12">{partnerView}</main>
        </div>
      </div>

      <CreateListingModal />
    </div>
  );
};

const GMP_LIBRARIES = ['places', 'marker', 'streetView'];

const handleMapsApiError = (error: unknown) => {
  if (isMapsQuotaError(error)) {
    dispatchQuotaExceeded();
    return;
  }
  dispatchMapsLoadFailed();
};

const MapsApiGate: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  if (!HAS_GOOGLE_MAPS_KEY) return <>{children}</>;
  return (
    <APIProvider
      apiKey={GOOGLE_MAPS_API_KEY}
      libraries={GMP_LIBRARIES}
      region="NG"
      language="en"
      onError={handleMapsApiError}
    >
      {children}
    </APIProvider>
  );
};

const AppOverlays: React.FC = () => {
  const { currentPath } = useMarketplace();
  const cleanPath = currentPath.split('?')[0].replace(/\/+$/, '') || '/';
  if (isCompanyWebsiteRoute(cleanPath) || isAdminWebDomain() || cleanPath === '/admin') {
    return null;
  }
  return (
    <>
      <SplashScreen />
      <OnboardingShowcase />
    </>
  );
};

export default function App() {
  const [quotaBannerVisible, setQuotaBannerVisible] = useState(false);

  useEffect(() => {
    const onQuotaExceeded = () => setQuotaBannerVisible(true);
    window.addEventListener(GMP_QUOTA_EVENT, onQuotaExceeded);
    return () => window.removeEventListener(GMP_QUOTA_EVENT, onQuotaExceeded);
  }, []);

  return (
    <AppErrorBoundary>
      <MapsQuotaBanner
        visible={quotaBannerVisible}
        onDismiss={() => setQuotaBannerVisible(false)}
      />
      <MapsApiGate>
        <MarketplaceProvider>
          <AppOverlays />
          <WorkspaceShell />
          <AuthModal />
          <ChatInboxDrawer />
          <CurrencyCalculatorModal />
          <NotificationInboxModal />
          <ToastBanner />
          <OfflineIndicator />
        </MarketplaceProvider>
      </MapsApiGate>
    </AppErrorBoundary>
  );
}
