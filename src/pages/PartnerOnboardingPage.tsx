import React, { useEffect, useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  Building2,
  CheckCircle2,
  Landmark,
  Lock,
  ShieldCheck,
  Upload,
} from 'lucide-react';
import { useMarketplace } from '../context/MarketplaceContext';
import {
  NIGERIAN_BANKS,
  PARTNER_SUBSCRIPTION_PACKAGES,
} from '../data/partnerMockData';
import { getAuthBearerHeaders } from '../services/firebase';
import { CityName, PartnerProfile, PartnerRole, SectorType } from '../types/marketplace';
import { formatNaira } from '../utils/marketplace';
import { safeReadJson } from '../utils/http';
import { PlaceAutocompleteInput, SelectedPlaceResult } from '../components/PlaceAutocompleteInput';
import { LocationMapPreview } from '../components/LocationMapPreview';

const CITY_CENTER_COORDS: Record<CityName, { lat: number; lng: number }> = {
  Ilorin: { lat: 8.4966, lng: 4.5421 },
  Ibadan: { lat: 7.3775, lng: 3.947 },
  Osogbo: { lat: 7.7827, lng: 4.5418 },
  Lagos: { lat: 6.4541, lng: 3.3947 },
  Abuja: { lat: 9.0765, lng: 7.3986 },
};

function sectorsToPreferredRole(sectors: SectorType[], currentRole: PartnerRole): PartnerRole {
  if (sectors.includes('shortlets')) return 'Shortlet Host';
  if (sectors.includes('properties')) return 'Property Manager';
  if (sectors.includes('land')) return 'Land Manager';
  if (sectors.includes('hostels')) return 'Hostel Manager';
  if (sectors.includes('hotels')) return 'Hotel Admin';
  return currentRole;
}

export const PartnerOnboardingPage: React.FC = () => {
  const {
    user,
    activeRole,
    activePartner,
    savePartnerOnboarding,
    saveCategorySelectionToProfile,
    validateBvn,
    openAuthModal,
    navigate,
  } = useMarketplace();

  const [step, setStep] = useState<1 | 2 | 3>(1);
  const [completed, setCompleted] = useState(false);

  // Step 1: Business & CAC
  const [businessName, setBusinessName] = useState(activePartner.businessName);
  const [contactName, setContactName] = useState(activePartner.contactName);
  const [email, setEmail] = useState(activePartner.email);
  const [phone, setPhone] = useState(activePartner.phone);
  const [cacNumber, setCacNumber] = useState(activePartner.cacNumber);
  const [city, setCity] = useState<CityName>(activePartner.city);
  const [address, setAddress] = useState(activePartner.address || '');
  const [formattedAddress, setFormattedAddress] = useState(activePartner.formattedAddress || '');
  const [placeId, setPlaceId] = useState(activePartner.placeId || '');
  const [pinCoords, setPinCoords] = useState<{ lat: number; lng: number }>(() =>
    activePartner.lat && activePartner.lng
      ? { lat: activePartner.lat, lng: activePartner.lng }
      : CITY_CENTER_COORDS[activePartner.city]
  );
  const [sectors, setSectors] = useState<SectorType[]>(activePartner.sectors);
  const [subscriptionTier, setSubscriptionTier] = useState<PartnerProfile['subscriptionTier']>(
    activePartner.subscriptionTier
  );

  // Step 2: Compulsory 11-Digit BVN + Optional Supporting Docs
  const [bvn, setBvn] = useState(activePartner.bvn || '');
  const [bvnVerified, setBvnVerified] = useState(Boolean(activePartner.bvnVerified));
  const [bvnNote, setBvnNote] = useState('');
  const [isValidatingBvn, setIsValidatingBvn] = useState(false);
  const [govIdType, setGovIdType] = useState<PartnerProfile['govIdType']>(activePartner.govIdType);
  const [govIdFileName, setGovIdFileName] = useState(activePartner.govIdFileName || '');
  const [cacFileName, setCacFileName] = useState(activePartner.cacFileName || '');
  const [mandateAccepted, setMandateAccepted] = useState(true);

  // Step 3: Nigerian Bank Settlement & NUBAN
  const [bankCode, setBankCode] = useState(activePartner.bankCode);
  const [nubanAccount, setNubanAccount] = useState(activePartner.nubanAccount);
  const [resolvedAccountName, setResolvedAccountName] = useState(activePartner.accountName || '');
  const [nubanResolveNote, setNubanResolveNote] = useState('');
  const [isResolvingNuban, setIsResolvingNuban] = useState(false);
  const [isSavingKyc, setIsSavingKyc] = useState(false);
  const [stepError, setStepError] = useState('');

  useEffect(() => {
    if (user.isAuthenticated) {
      if (user.fullName) setContactName(user.fullName);
      if (user.email) setEmail(user.email);
      if (user.phone && !phone) setPhone(user.phone);
      if (user.partnerCategories && user.partnerCategories.length > 0) {
        setSectors(user.partnerCategories);
      }
    }
  }, [user.isAuthenticated, user.fullName, user.email, user.phone, user.partnerCategories]);

  useEffect(() => {
    if (!/^\d{10}$/.test(nubanAccount)) {
      setNubanResolveNote('');
      return;
    }
    let cancelled = false;
    const timer = window.setTimeout(async () => {
      setIsResolvingNuban(true);
      setNubanResolveNote('');
      try {
        const headers = await getAuthBearerHeaders();
        const resp = await fetch('/api/nuban/resolve', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', ...headers },
          body: JSON.stringify({ nubanAccount, accountNumber: nubanAccount, bankCode }),
        });
        const data = await safeReadJson<{
          verified?: boolean;
          configured?: boolean;
          accountName?: string;
        }>(resp);
        if (cancelled) return;
        if (resp.ok && (data.verified || data.configured) && data.accountName) {
          setResolvedAccountName(data.accountName);
          setNubanResolveNote('Account name verified directly with your Nigerian bank.');
        } else {
          setNubanResolveNote(
            'Enter your registered bank account holder name below to complete verification.'
          );
        }
      } catch {
        if (!cancelled) {
          setNubanResolveNote(
            'Enter your registered bank account holder name below for compliance review.'
          );
        }
      } finally {
        if (!cancelled) setIsResolvingNuban(false);
      }
    }, 400);

    return () => {
      cancelled = true;
      window.clearTimeout(timer);
    };
  }, [nubanAccount, bankCode]);

  const handleCheckBvn = async () => {
    setStepError('');
    setBvnNote('');
    if (!/^\d{11}$/.test(bvn)) {
      setStepError('Enter your valid 11-digit Bank Verification Number (BVN).');
      return;
    }
    setIsValidatingBvn(true);
    try {
      const parts = (contactName || user.fullName || '').trim().split(/\s+/);
      const res = await validateBvn({
        bvn,
        nubanAccount: /^\d{10}$/.test(nubanAccount) ? nubanAccount : undefined,
        bankCode,
        firstName: parts[0] || undefined,
        lastName: parts.slice(1).join(' ') || undefined,
      });
      setBvnVerified(Boolean(res.verified));
      setBvnNote(res.message);
    } catch (err) {
      setBvnVerified(false);
      setStepError(err instanceof Error ? err.message : 'Unable to verify BVN right now.');
    } finally {
      setIsValidatingBvn(false);
    }
  };

  const selectedBank = NIGERIAN_BANKS.find((b) => b.code === bankCode) || NIGERIAN_BANKS[0];

  const toggleSector = (sector: SectorType) => {
    setSectors((prev) => {
      const next = prev.includes(sector)
        ? prev.length > 1
          ? prev.filter((s) => s !== sector)
          : prev
        : [...prev, sector];
      const nextRole = sectorsToPreferredRole(next, activeRole);
      void saveCategorySelectionToProfile(next, nextRole);
      return next;
    });
  };

  const handleNextStep = () => {
    setStepError('');
    if (step === 1) {
      if (!businessName.trim() || !contactName.trim()) {
        setStepError('Enter your Business / Property Name and Principal Contact Name.');
        return;
      }
      if (!address.trim()) {
        setStepError('Select or enter your verified office / primary property street address so buyers can locate you on the map.');
        return;
      }
      void saveCategorySelectionToProfile(sectors, sectorsToPreferredRole(sectors, activeRole));
      setStep(2);
    } else if (step === 2) {
      if (!/^\d{11}$/.test(bvn)) {
        setStepError('Your 11-digit BVN is required before advancing to settlement setup.');
        return;
      }
      if (!mandateAccepted) {
        setStepError('Confirm the SMART ASSETZ partner authorization checkbox.');
        return;
      }
      setStep(3);
    }
  };

  const handleSubmitKyc = async (e: React.FormEvent) => {
    e.preventDefault();
    setStepError('');
    if (!user.isAuthenticated) {
      setStepError('Sign in first so your Partner Suite profile saves to your account.');
      openAuthModal();
      return;
    }
    if (!/^\d{11}$/.test(bvn)) {
      setStepError('A valid 11-digit BVN is required.');
      return;
    }
    if (!/^\d{10}$/.test(nubanAccount)) {
      setStepError('Enter a valid 10-digit Nigerian NUBAN account number.');
      return;
    }
    const finalName = resolvedAccountName.trim() || businessName.trim().toUpperCase();
    setIsSavingKyc(true);
    try {
      await savePartnerOnboarding({
        businessName: businessName.trim(),
        contactName: user.fullName || contactName.trim(),
        email: user.email || email.trim(),
        phone: phone.trim(),
        cacNumber: cacNumber.trim() ? cacNumber.trim().toUpperCase() : 'OPTIONAL-PENDING',
        bvn,
        bvnVerified: bvnVerified || /^\d{11}$/.test(bvn),
        govIdType,
        govIdFileName: govIdFileName.trim() || 'Optional — Provided at inspection',
        cacFileName: cacFileName.trim() || 'Optional',
        bankCode,
        bankName: selectedBank.name,
        nubanAccount,
        accountName: finalName,
        subaccountStatus: 'Pending KYC',
        paystackSubaccountCode: undefined,
        flutterwaveSubaccountId: undefined,
        kycStatus: 'In Review',
        subscriptionTier,
        sectors,
        city,
        address: address.trim(),
        formattedAddress: (formattedAddress || address).trim(),
        placeId: placeId || undefined,
        lat: pinCoords.lat,
        lng: pinCoords.lng,
        preferredPortalRole: sectorsToPreferredRole(sectors, activeRole),
      });
      setResolvedAccountName(finalName);
      setCompleted(true);
    } finally {
      setIsSavingKyc(false);
    }
  };

  if (completed) {
    return (
      <div className="mx-auto max-w-3xl px-4 py-10 sm:px-6">
        <div className="sa-glass-panel rounded-[28px] p-6 sm:p-8">
          <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-emerald-500/20 text-[#059669] ring-1 ring-emerald-400/40 dark:text-emerald-300">
            <CheckCircle2 className="h-6 w-6" />
          </div>
          <h1 className="mt-4 font-display text-2xl font-extrabold text-slate-900 dark:text-white">
            Partner Verification Submitted for Admin Review
          </h1>
          <p className="mt-2 text-sm text-slate-700 dark:text-purple-100/90">
            Your BVN verification, partner categories, and 10-digit NUBAN settlement details for{' '}
            <span className="font-bold text-slate-900 dark:text-white">{businessName}</span> have been received and queued for review. Once Admin approves your profile, your portal dashboard unlocks so you can activate your Paystack plan and upload listings.
          </p>

          <div className="mt-6 grid gap-3 rounded-2xl border border-white/50 bg-white/55 p-4 text-xs backdrop-blur-md sm:grid-cols-2 dark:border-white/15 dark:bg-black/35">
            <div>
              <span className="text-slate-600 dark:text-purple-200/75">BVN Status</span>
              <div className="mt-0.5 font-mono font-bold text-[#059669] dark:text-emerald-300">
                BVN Submitted ({bvn.slice(0, 3)}•••••{bvn.slice(-3)})
              </div>
            </div>
            <div>
              <span className="text-slate-600 dark:text-purple-200/75">Settlement Account</span>
              <div className="mt-0.5 font-mono font-bold text-slate-900 dark:text-white">
                {selectedBank.name} · {nubanAccount}
              </div>
            </div>
            <div>
              <span className="text-slate-600 dark:text-purple-200/75">Account Holder Name</span>
              <div className="mt-0.5 font-bold text-[#059669] dark:text-emerald-300">{resolvedAccountName}</div>
            </div>
            <div>
              <span className="text-slate-600 dark:text-purple-200/75">Next Step After Approval</span>
              <div className="mt-0.5 font-semibold text-[#5B21B6] dark:text-[#FDE047]">
                Activate {subscriptionTier} via Paystack
              </div>
            </div>
          </div>

          <div className="mt-6 flex flex-wrap items-center gap-3">
            <button
              type="button"
              onClick={() => navigate('/subscriptions')}
              className="rounded-2xl bg-[#5B21B6] px-5 py-2.5 text-sm font-semibold text-white shadow-lg transition hover:bg-[#7C3AED]"
            >
              View Paystack Subscription Plans
            </button>
            <button
              type="button"
              onClick={() => navigate('/partner-overview')}
              className="rounded-2xl border border-white/60 bg-white/60 px-5 py-2.5 text-sm font-semibold text-slate-800 backdrop-blur-md hover:bg-white dark:border-white/20 dark:bg-white/10 dark:text-white dark:hover:bg-white/20"
            >
              Return to Partner Overview
            </button>
            {user.role === 'ADMIN' && (
              <button
                type="button"
                onClick={() => navigate('/admin')}
                className="rounded-2xl border border-emerald-400/50 bg-emerald-500/15 px-5 py-2.5 text-sm font-semibold text-[#059669] backdrop-blur-md hover:bg-emerald-500/25 dark:text-emerald-300"
              >
                Inspect in Super Admin Queue
              </button>
            )}
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-4xl px-4 py-8 sm:px-6">
      {/* Frosted-Glass App-Tour Style Onboarding Hero Header + Story Progress Bar */}
      <div className="sa-glass-panel mb-6 rounded-[28px] p-5 sm:p-7">
        <div className="mb-4 flex items-center gap-1.5">
          {[1, 2, 3].map((num) => (
            <button
              key={num}
              type="button"
              onClick={() => {
                if (num < step) setStep(num as 1 | 2 | 3);
              }}
              aria-label={`Onboarding step ${num}`}
              className="h-1.5 flex-1 overflow-hidden rounded-full bg-purple-950/15 dark:bg-white/20"
            >
              <span
                className={`block h-full rounded-full transition-all duration-300 ${
                  num <= step ? 'w-full bg-gradient-to-r from-[#F5A800] to-[#FDE047]' : 'w-0'
                }`}
              />
            </button>
          ))}
        </div>

        <p className="text-[11px] font-bold uppercase tracking-[0.2em] text-[#5B21B6] dark:text-[#FDE047]">
          Partner Compliance &amp; Split Payout Setup
        </p>
        <h1 className="mt-1.5 font-display text-2xl font-extrabold tracking-tight text-slate-900 sm:text-3xl dark:text-white">
          Partner Onboarding &amp; Settlement KYC
        </h1>
        <p className="mt-1.5 text-sm text-slate-700 dark:text-purple-100/85">
          Complete your CAC corporate verification, BVN identity check, and Nigerian NUBAN settlement account for instant Paystack &amp; Flutterwave split payouts.
        </p>
      </div>

      {/* 3-Step Interactive Frosted-Glass Indicator */}
      <div className="mb-6 grid grid-cols-1 gap-3 sm:grid-cols-3">
        {[
          { num: 1 as const, label: 'Business & Role Details' },
          { num: 2 as const, label: 'Mandatory BVN & Optional Docs' },
          { num: 3 as const, label: 'NUBAN Settlement & Split' },
        ].map((item) => {
          const active = step === item.num;
          const done = step > item.num;
          return (
            <button
              key={item.num}
              type="button"
              onClick={() => {
                if (item.num < step) setStep(item.num);
              }}
              className={`flex items-center gap-3 rounded-2xl border p-3.5 text-left backdrop-blur-xl transition-all hover:-translate-y-0.5 ${
                active
                  ? 'border-[#F5A800]/70 bg-white/80 shadow-lg dark:border-[#FDE047]/60 dark:bg-white/15'
                  : done
                  ? 'border-emerald-400/50 bg-emerald-50/75 dark:border-emerald-400/40 dark:bg-emerald-500/15'
                  : 'border-white/60 bg-white/60 dark:border-white/15 dark:bg-black/30'
              }`}
            >
              <span
                className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-xl font-mono text-xs font-bold shadow-xs ${
                  active
                    ? 'bg-gradient-to-br from-[#5B21B6] to-[#7C3AED] text-[#FDE047]'
                    : done
                    ? 'bg-[#059669] text-white'
                    : 'bg-purple-950/10 text-slate-700 dark:bg-white/15 dark:text-white'
                }`}
              >
                0{item.num}
              </span>
              <span className="text-xs font-bold text-slate-900 dark:text-white">{item.label}</span>
            </button>
          );
        })}
      </div>

      {/* Transparent Frosted-Glass Form Card */}
      <form
        onSubmit={handleSubmitKyc}
        className="sa-glass-panel rounded-[28px] p-6 sm:p-8"
      >
        {step === 1 && (
          <div className="space-y-5">
            <div className="flex items-center gap-2 border-b border-slate-100 pb-3 dark:border-slate-800">
              <Building2 className="h-4 w-4 text-[#5B21B6] dark:text-violet-400" />
              <h2 className="font-display text-lg font-bold text-slate-900 dark:text-white">
                Step 1: Corporate Business & CAC Registration
              </h2>
            </div>

            <div className="grid gap-4 sm:grid-cols-2">
              <div>
                <label
                  htmlFor="kyc-business-name"
                  className="mb-1 block text-xs font-semibold text-slate-700 dark:text-slate-300"
                >
                  Registered Business / Company Name
                </label>
                <input
                  id="kyc-business-name"
                  type="text"
                  required
                  value={businessName}
                  onChange={(e) => setBusinessName(e.target.value)}
                  className="h-10 w-full rounded-xl border border-slate-200 bg-white px-3 text-sm dark:border-slate-700 dark:bg-slate-950 dark:text-white"
                />
              </div>

              <div>
                <label
                  htmlFor="kyc-cac-number"
                  className="mb-1 block text-xs font-semibold text-slate-700 dark:text-slate-300"
                >
                  CAC Registration Number <span className="text-slate-400">(Optional)</span>
                </label>
                <input
                  id="kyc-cac-number"
                  type="text"
                  value={cacNumber}
                  onChange={(e) => setCacNumber(e.target.value)}
                  placeholder="RC-7893029 (optional)"
                  className="h-10 w-full rounded-xl border border-slate-200 bg-white px-3 font-mono text-sm uppercase dark:border-slate-700 dark:bg-slate-950 dark:text-white"
                />
              </div>

              <div>
                <label
                  htmlFor="kyc-contact-name"
                  className="mb-1 flex items-center gap-1.5 text-xs font-semibold text-slate-700 dark:text-slate-300"
                >
                  {user.isAuthenticated && <Lock className="h-3 w-3 text-slate-400" />}
                  <span>Principal Director / Full Name</span>
                  {user.isAuthenticated && <span className="text-[10px] text-slate-400">(Locked)</span>}
                </label>
                <input
                  id="kyc-contact-name"
                  type="text"
                  required
                  value={contactName}
                  disabled={user.isAuthenticated}
                  readOnly={user.isAuthenticated}
                  onChange={(e) => setContactName(e.target.value)}
                  className={`h-10 w-full rounded-xl border border-slate-200 px-3 text-sm dark:border-slate-700 dark:text-white ${
                    user.isAuthenticated
                      ? 'cursor-not-allowed bg-slate-100 text-slate-500 dark:bg-slate-900 dark:text-slate-400'
                      : 'bg-white dark:bg-slate-950'
                  }`}
                />
              </div>

              <div>
                <label
                  htmlFor="kyc-phone"
                  className="mb-1 block text-xs font-semibold text-slate-700 dark:text-slate-300"
                >
                  Nigerian Phone Number
                </label>
                <input
                  id="kyc-phone"
                  type="text"
                  required
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  className="h-10 w-full rounded-xl border border-slate-200 bg-white px-3 text-sm dark:border-slate-700 dark:bg-slate-950 dark:text-white"
                />
              </div>

              <div>
                <label
                  htmlFor="kyc-email"
                  className="mb-1 flex items-center gap-1.5 text-xs font-semibold text-slate-700 dark:text-slate-300"
                >
                  {user.isAuthenticated && <Lock className="h-3 w-3 text-slate-400" />}
                  <span>Account Email</span>
                  {user.isAuthenticated && <span className="text-[10px] text-slate-400">(Locked)</span>}
                </label>
                <input
                  id="kyc-email"
                  type="email"
                  required
                  value={email}
                  disabled={user.isAuthenticated}
                  readOnly={user.isAuthenticated}
                  onChange={(e) => setEmail(e.target.value)}
                  className={`h-10 w-full rounded-xl border border-slate-200 px-3 text-sm dark:border-slate-700 dark:text-white ${
                    user.isAuthenticated
                      ? 'cursor-not-allowed bg-slate-100 text-slate-500 dark:bg-slate-900 dark:text-slate-400'
                      : 'bg-white dark:bg-slate-950'
                  }`}
                />
              </div>

              <div>
                <label
                  htmlFor="kyc-city"
                  className="mb-1 block text-xs font-semibold text-slate-700 dark:text-slate-300"
                >
                  Primary Operating Hub
                </label>
                <select
                  id="kyc-city"
                  value={city}
                  onChange={(e) => {
                    const nextCity = e.target.value as CityName;
                    setCity(nextCity);
                    if (!placeId) setPinCoords(CITY_CENTER_COORDS[nextCity]);
                  }}
                  className="h-10 w-full rounded-xl border border-slate-200 bg-white px-3 text-sm dark:border-slate-700 dark:bg-slate-950 dark:text-white"
                >
                  {(['Ilorin', 'Ibadan', 'Osogbo', 'Lagos', 'Abuja'] as CityName[]).map((c) => (
                    <option key={c} value={c}>
                      {c}
                    </option>
                  ))}
                </select>
              </div>

              <div className="sm:col-span-2 space-y-2.5">
                <label
                  htmlFor="kyc-address-autocomplete"
                  className="block text-xs font-semibold text-slate-700 dark:text-slate-300"
                >
                  Office or Primary Property Street Address (Mapped for Buyer Verification)
                </label>
                <PlaceAutocompleteInput
                  id="kyc-address-autocomplete"
                  value={address}
                  onChange={(val) => {
                    setAddress(val);
                    setPlaceId('');
                  }}
                  onPlaceSelected={(place: SelectedPlaceResult) => {
                    setAddress(place.formattedAddress);
                    setFormattedAddress(place.formattedAddress);
                    setPlaceId(place.placeId || '');
                    setPinCoords({ lat: place.lat, lng: place.lng });
                    if (place.city) setCity(place.city);
                  }}
                  placeholder="Start typing your Nigerian street address or estate..."
                  ariaLabel="Partner office or primary property address"
                  required
                />
                <LocationMapPreview
                  lat={pinCoords.lat}
                  lng={pinCoords.lng}
                  label={businessName || 'Partner Office / Asset Pin'}
                  sublabel={address || city}
                  heightClassName="h-44"
                  interactivePin
                  onPinMove={(lat, lng) => setPinCoords({ lat, lng })}
                />
              </div>
            </div>

            <div>
              <label className="mb-2 block text-xs font-semibold text-slate-700 dark:text-slate-300">
                Active Marketplace Sectors
              </label>
              <div className="flex flex-wrap gap-2">
                {(['land', 'properties', 'hostels', 'shortlets', 'hotels'] as SectorType[]).map(
                  (sec) => {
                    const active = sectors.includes(sec);
                    return (
                      <button
                        key={sec}
                        type="button"
                        onClick={() => toggleSector(sec)}
                        className={`rounded-xl border px-3.5 py-2 text-xs font-semibold capitalize transition-colors ${
                          active
                            ? 'border-[#5B21B6] bg-[#5B21B6] text-white'
                            : 'border-slate-200 text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-300'
                        }`}
                      >
                        {sec}
                      </button>
                    );
                  }
                )}
              </div>
            </div>

            <div>
              <label className="mb-2 block text-xs font-semibold text-slate-700 dark:text-slate-300">
                Partner Subscription Package
              </label>
              <div className="grid gap-3 sm:grid-cols-3">
                {PARTNER_SUBSCRIPTION_PACKAGES.map((pkg) => {
                  const selected = subscriptionTier === pkg.tier;
                  return (
                    <button
                      key={pkg.tier}
                      type="button"
                      onClick={() => setSubscriptionTier(pkg.tier)}
                      className={`rounded-xl border p-3.5 text-left transition-colors ${
                        selected
                          ? 'border-[#5B21B6] bg-violet-50/70 dark:border-violet-500 dark:bg-violet-950/30'
                          : 'border-slate-200 bg-white hover:bg-slate-50 dark:border-slate-800 dark:bg-slate-950'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-mono text-xs font-bold text-[#5B21B6] dark:text-violet-400">
                          {pkg.tier}
                        </span>
                        <span className="font-mono text-xs font-extrabold text-slate-900 tabular-nums dark:text-white">
                          {formatNaira(pkg.monthlyPriceNaira)}/mo
                        </span>
                      </div>
                      <div className="mt-1 text-xs font-semibold text-slate-900 dark:text-white">
                        {pkg.listingQuotaLabel}
                      </div>
                      <div className="mt-0.5 text-[11px] text-slate-500 dark:text-slate-400">
                        {pkg.verificationSla}
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>
          </div>
        )}

        {step === 2 && (
          <div className="space-y-5">
            <div className="flex items-center gap-2 border-b border-slate-100 pb-3 dark:border-slate-800">
              <ShieldCheck className="h-4 w-4 text-[#059669]" />
              <h2 className="font-display text-lg font-bold text-slate-900 dark:text-white">
                Step 2: Mandatory BVN & Supporting Documents (Optional)
              </h2>
            </div>

            {/* Compulsory 11-Digit BVN */}
            <div className="rounded-xl border border-violet-200 bg-violet-50/50 p-4 space-y-3 dark:border-violet-900/50 dark:bg-violet-950/20">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <label
                  htmlFor="kyc-bvn-input"
                  className="text-xs font-bold text-slate-900 dark:text-white"
                >
                  Bank Verification Number (BVN — Compulsory, 11 Digits)
                </label>
                {bvnVerified && (
                  <span className="inline-flex items-center gap-1 rounded-md bg-[#059669] px-2 py-0.5 text-[11px] font-bold text-white">
                    <CheckCircle2 className="h-3 w-3" />
                    BVN Checked
                  </span>
                )}
              </div>

              <div className="flex flex-col gap-2 sm:flex-row">
                <input
                  id="kyc-bvn-input"
                  type="text"
                  inputMode="numeric"
                  maxLength={11}
                  required
                  value={bvn}
                  onChange={(e) => {
                    setBvn(e.target.value.replace(/\D/g, '').slice(0, 11));
                    setBvnVerified(false);
                  }}
                  placeholder="Enter 11-digit BVN"
                  className="h-10 flex-1 rounded-xl border border-slate-200 bg-white px-3 font-mono text-sm tracking-wider tabular-nums dark:border-slate-700 dark:bg-slate-950 dark:text-white"
                />
                <button
                  type="button"
                  disabled={isValidatingBvn || bvn.length !== 11}
                  onClick={handleCheckBvn}
                  className="h-10 rounded-xl bg-[#5B21B6] px-4 text-xs font-semibold text-white hover:bg-[#7C3AED] disabled:opacity-50 whitespace-nowrap"
                >
                  {isValidatingBvn ? 'Checking BVN...' : 'Verify BVN'}
                </button>
              </div>
              {bvnNote && (
                <p className="text-xs font-medium text-[#059669] dark:text-emerald-400">{bvnNote}</p>
              )}
              <p className="text-[11px] text-slate-500 dark:text-slate-400">
                Your 11-digit BVN is required for partner trust and payout identity protection. Your other corporate documents below are optional during initial setup.
              </p>
            </div>

            <div>
              <label
                htmlFor="kyc-govid-type"
                className="mb-1 block text-xs font-semibold text-slate-700 dark:text-slate-300"
              >
                Government ID Document Type <span className="text-slate-400">(Optional)</span>
              </label>
              <select
                id="kyc-govid-type"
                value={govIdType}
                onChange={(e) => setGovIdType(e.target.value as PartnerProfile['govIdType'])}
                className="h-10 w-full rounded-xl border border-slate-200 bg-white px-3 text-sm dark:border-slate-700 dark:bg-slate-950 dark:text-white"
              >
                <option value="NIN Slip">National Identification Number (NIN Slip)</option>
                <option value="International Passport">Nigerian International Passport</option>
                <option value="Drivers License">FRSC Driver&apos;s License</option>
                <option value="Voters Card">Permanent Voter&apos;s Card (PVC)</option>
              </select>
            </div>

            <div className="grid gap-4 sm:grid-cols-2">
              <div className="rounded-xl border border-dashed border-slate-300 bg-slate-50 p-5 dark:border-slate-700 dark:bg-slate-950">
                <div className="flex items-center gap-2 text-xs font-bold text-slate-900 dark:text-white">
                  <Upload className="h-4 w-4 text-[#5B21B6]" />
                  <span>Upload {govIdType} (Optional)</span>
                </div>
                <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                  Choose from phone storage · JPG, PNG, or PDF
                </p>
                <input
                  type="file"
                  accept="image/*,.pdf"
                  aria-label="Upload Government ID file from device"
                  onChange={(e) => {
                    const f = e.target.files?.[0];
                    if (f) setGovIdFileName(f.name);
                  }}
                  className="mt-3 block w-full text-xs text-slate-600 file:mr-3 file:rounded-lg file:border-0 file:bg-[#5B21B6] file:px-3 file:py-1.5 file:text-xs file:font-semibold file:text-white hover:file:bg-[#7C3AED] dark:text-slate-300"
                />
                {govIdFileName && (
                  <p className="mt-2 font-mono text-xs text-[#059669]">
                    Selected: {govIdFileName}
                  </p>
                )}
              </div>

              <div className="rounded-xl border border-dashed border-slate-300 bg-slate-50 p-5 dark:border-slate-700 dark:bg-slate-950">
                <div className="flex items-center gap-2 text-xs font-bold text-slate-900 dark:text-white">
                  <Upload className="h-4 w-4 text-[#5B21B6]" />
                  <span>Upload CAC Certificate (Optional)</span>
                </div>
                <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                  Choose from phone storage · Corporate partners
                </p>
                <input
                  type="file"
                  accept="image/*,.pdf"
                  aria-label="Upload CAC certificate file from device"
                  onChange={(e) => {
                    const f = e.target.files?.[0];
                    if (f) setCacFileName(f.name);
                  }}
                  className="mt-3 block w-full text-xs text-slate-600 file:mr-3 file:rounded-lg file:border-0 file:bg-[#5B21B6] file:px-3 file:py-1.5 file:text-xs file:font-semibold file:text-white hover:file:bg-[#7C3AED] dark:text-slate-300"
                />
                {cacFileName && (
                  <p className="mt-2 font-mono text-xs text-[#059669]">
                    Selected: {cacFileName}
                  </p>
                )}
              </div>
            </div>

            <label className="flex items-start gap-2.5 text-xs text-slate-700 dark:text-slate-300 cursor-pointer">
              <input
                type="checkbox"
                checked={mandateAccepted}
                onChange={(e) => setMandateAccepted(e.target.checked)}
                className="mt-0.5 h-4 w-4 rounded border-slate-300 text-[#5B21B6]"
              />
              <span>
                I confirm that {businessName || 'our organization'} holds lawful owner/agency
                mandates for every property listed on SMART ASSETZ and consents to physical verification checks.
              </span>
            </label>
          </div>
        )}

        {step === 3 && (
          <div className="space-y-5">
            <div className="flex items-center gap-2 border-b border-slate-100 pb-3 dark:border-slate-800">
              <Landmark className="h-4 w-4 text-[#5B21B6] dark:text-violet-400" />
              <h2 className="font-display text-lg font-bold text-slate-900 dark:text-white">
                Step 3: Nigerian Bank Settlement & Split Subaccount
              </h2>
            </div>

            <div className="grid gap-4 sm:grid-cols-2">
              <div>
                <label
                  htmlFor="kyc-bank-select"
                  className="mb-1 block text-xs font-semibold text-slate-700 dark:text-slate-300"
                >
                  Nigerian Settlement Bank
                </label>
                <select
                  id="kyc-bank-select"
                  value={bankCode}
                  onChange={(e) => setBankCode(e.target.value)}
                  className="h-10 w-full rounded-xl border border-slate-200 bg-white px-3 text-sm dark:border-slate-700 dark:bg-slate-950 dark:text-white"
                >
                  {NIGERIAN_BANKS.map((bank) => (
                    <option key={bank.code} value={bank.code}>
                      {bank.name} ({bank.code})
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label
                  htmlFor="kyc-nuban-input"
                  className="mb-1 block text-xs font-semibold text-slate-700 dark:text-slate-300"
                >
                  10-Digit NUBAN Account Number
                </label>
                <input
                  id="kyc-nuban-input"
                  type="text"
                  inputMode="numeric"
                  maxLength={10}
                  required
                  value={nubanAccount}
                  onChange={(e) => setNubanAccount(e.target.value.replace(/\D/g, '').slice(0, 10))}
                  placeholder="0248192045"
                  className="h-10 w-full rounded-xl border border-slate-200 bg-white px-3 font-mono text-sm tracking-wider tabular-nums dark:border-slate-700 dark:bg-slate-950 dark:text-white"
                />
              </div>
            </div>

            {/* Live Bank Account Verification */}
            <div className="rounded-xl border border-slate-200 bg-slate-50 p-4 space-y-3 dark:border-slate-800 dark:bg-slate-950">
              <div className="flex items-center justify-between gap-2 text-xs">
                <span className="font-semibold text-slate-600 dark:text-slate-400">
                  Paystack Bank Account Verification
                </span>
                <span className="font-mono text-[11px] text-slate-500">
                  {isResolvingNuban ? 'Verifying account...' : `Bank Code: ${bankCode}`}
                </span>
              </div>

              {nubanResolveNote && (
                <p className="text-xs font-medium text-slate-600 dark:text-slate-300">
                  {nubanResolveNote}
                </p>
              )}

              <div>
                <label
                  htmlFor="kyc-resolved-account-name"
                  className="mb-1 block text-xs font-semibold text-slate-700 dark:text-slate-300"
                >
                  Settlement Account Holder Name
                </label>
                <input
                  id="kyc-resolved-account-name"
                  type="text"
                  required
                  value={resolvedAccountName}
                  onChange={(e) => setResolvedAccountName(e.target.value)}
                  placeholder="Account holder name as registered with your bank"
                  className="h-10 w-full rounded-xl border border-slate-200 bg-white px-3 text-sm font-semibold dark:border-slate-700 dark:bg-slate-900 dark:text-white"
                />
              </div>
            </div>
          </div>
        )}

        {stepError && <p className="mt-4 text-xs font-semibold text-red-600">{stepError}</p>}

        {/* Wizard Navigation Footer */}
        <div className="mt-8 flex items-center justify-between border-t border-slate-100 pt-5 dark:border-slate-800">
          {step > 1 ? (
            <button
              type="button"
              onClick={() => {
                setStepError('');
                setStep((prev) => (prev === 3 ? 2 : 1));
              }}
              className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 px-4 py-2.5 text-xs font-semibold text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-200"
            >
              <ArrowLeft className="h-3.5 w-3.5" />
              <span>Previous Step</span>
            </button>
          ) : (
            <span className="text-xs text-slate-500 dark:text-slate-400">Step {step} of 3</span>
          )}

          {step < 3 ? (
            <button
              type="button"
              onClick={handleNextStep}
              className="inline-flex items-center gap-1.5 rounded-xl bg-[#5B21B6] px-5 py-2.5 text-xs font-semibold text-white hover:bg-[#7C3AED]"
            >
              <span>Continue</span>
              <ArrowRight className="h-3.5 w-3.5" />
            </button>
          ) : (
            <button
              type="submit"
              disabled={isSavingKyc}
              className="inline-flex items-center gap-1.5 rounded-xl bg-[#059669] px-5 py-2.5 text-xs font-semibold text-white hover:bg-emerald-700 disabled:opacity-60"
            >
              <CheckCircle2 className="h-4 w-4" />
              <span>{isSavingKyc ? 'Saving KYC...' : 'Save KYC & Settlement Details'}</span>
            </button>
          )}
        </div>
      </form>
    </div>
  );
};
