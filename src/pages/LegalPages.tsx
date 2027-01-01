import React from 'react';
import {
  AlertTriangle,
  ArrowLeft,
  Ban,
  FileCheck2,
  Lock,
  Mail,
  MapPin,
  Phone,
  ShieldAlert,
  ShieldCheck,
  Trash2,
} from 'lucide-react';
import { useMarketplace } from '../context/MarketplaceContext';
import { useCompanyConfig } from '../config/company';

interface LegalPageProps {
  mode: 'privacy' | 'terms' | 'delete-account';
}

export const LegalPage: React.FC<LegalPageProps> = ({ mode }) => {
  const { navigate, user, openAuthModal } = useMarketplace();
  const company = useCompanyConfig();

  const isPrivacy = mode === 'privacy';
  const isDelete = mode === 'delete-account';

  return (
    <div className="mx-auto max-w-4xl space-y-6 px-4 py-6 sm:px-6 sm:py-10">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <button
          type="button"
          onClick={() => navigate('/')}
          className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#3E0A6E] hover:underline dark:text-violet-400"
        >
          <ArrowLeft className="h-3.5 w-3.5" />
          <span>Back to SMART ASSETZ</span>
        </button>

        <div className="flex flex-wrap items-center gap-2 text-xs">
          <button
            type="button"
            onClick={() => navigate('/privacy')}
            className={`rounded-lg px-2.5 py-1 font-semibold transition-colors ${
              isPrivacy
                ? 'bg-[#3E0A6E] text-white'
                : 'border border-slate-200 text-slate-600 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-300'
            }`}
          >
            Privacy Policy
          </button>
          <button
            type="button"
            onClick={() => navigate('/terms')}
            className={`rounded-lg px-2.5 py-1 font-semibold transition-colors ${
              mode === 'terms'
                ? 'bg-[#3E0A6E] text-white'
                : 'border border-slate-200 text-slate-600 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-300'
            }`}
          >
            Terms &amp; UGC Safety
          </button>
          <button
            type="button"
            onClick={() => navigate('/delete-account')}
            className={`rounded-lg px-2.5 py-1 font-semibold transition-colors ${
              isDelete
                ? 'bg-red-600 text-white'
                : 'border border-slate-200 text-slate-600 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-300'
            }`}
          >
            Account Deletion
          </button>
        </div>
      </div>

      <header className="rounded-2xl border border-slate-200 bg-white p-6 shadow-xs dark:border-slate-800 dark:bg-slate-900">
        <div className="inline-flex items-center gap-2 rounded-lg bg-violet-50 px-3 py-1 text-xs font-semibold text-[#3E0A6E] dark:bg-violet-950/50 dark:text-violet-300">
          {isDelete ? (
            <Trash2 className="h-3.5 w-3.5 text-red-600" />
          ) : isPrivacy ? (
            <ShieldCheck className="h-3.5 w-3.5" />
          ) : (
            <FileCheck2 className="h-3.5 w-3.5" />
          )}
          <span>{company.legalEntityName}</span>
        </div>
        <h1 className="mt-3 font-display text-2xl font-extrabold text-slate-900 sm:text-3xl dark:text-white">
          {isDelete
            ? 'Account & Data Deletion Request'
            : isPrivacy
              ? 'Privacy Policy, Data Safety & Permissions'
              : 'Terms of Service, Escrow & Play Store Safety Rules'}
        </h1>
        <p className="mt-2 text-xs text-slate-500 dark:text-slate-400">
          Effective Date: December 2026 · Registration: {company.cacRcNumber} · Android Package:{' '}
          <span className="font-mono">{company.playPackageName}</span> · {company.headOfficeAddress}
        </p>
      </header>

      {isDelete ? (
        <article className="space-y-5 rounded-2xl border border-slate-200 bg-white p-6 text-sm leading-relaxed text-slate-700 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-300">
          <section className="space-y-2">
            <h2 className="font-display text-base font-bold text-slate-900 dark:text-white">
              How to Delete Your {company.brandName} Account Permanently
            </h2>
            <p>
              In accordance with Google Play User Data Policy and the Nigeria Data Protection Act (NDPA), you can delete your {company.brandName} account and associated personal data at any time using either method below:
            </p>
          </section>

          <div className="grid gap-4 sm:grid-cols-2">
            <div className="rounded-xl border border-violet-200 bg-violet-50/50 p-4 dark:border-violet-800/60 dark:bg-violet-950/20">
              <div className="text-xs font-bold uppercase tracking-wider text-[#3E0A6E] dark:text-violet-300">
                Option 1 · Instant In-App Deletion
              </div>
              <ol className="mt-2 list-decimal space-y-1.5 pl-4 text-xs">
                <li>Sign in to your {company.brandName} account.</li>
                <li>Open <strong>Account Hub → Account Security</strong>.</li>
                <li>Tap <strong>Delete Account Permanently</strong> and confirm your password or Google session.</li>
              </ol>
              <button
                type="button"
                onClick={() => (user.isAuthenticated ? navigate('/account') : openAuthModal())}
                className="mt-3 inline-flex items-center gap-1.5 rounded-lg bg-[#3E0A6E] px-3.5 py-2 text-xs font-semibold text-white hover:bg-[#5B21B6]"
              >
                <Trash2 className="h-3.5 w-3.5" />
                <span>{user.isAuthenticated ? 'Open Account Security' : 'Sign In to Delete Account'}</span>
              </button>
            </div>

            <div className="rounded-xl border border-slate-200 bg-slate-50 p-4 dark:border-slate-700 dark:bg-slate-950/50">
              <div className="text-xs font-bold uppercase tracking-wider text-slate-700 dark:text-slate-300">
                Option 2 · Email Data Deletion Desk
              </div>
              <p className="mt-2 text-xs">
                If you cannot access your device, send a deletion request from your registered email address to{' '}
                <a
                  href={`mailto:${company.supportEmail}?subject=Account%20Deletion%20Request%20-%20SMART%20ASSETZ`}
                  className="font-bold text-[#3E0A6E] underline dark:text-violet-400"
                >
                  {company.supportEmail}
                </a>{' '}
                with subject <strong>“Account Deletion Request”</strong>. Verified requests are completed within 7 business days.
              </p>
            </div>
          </div>

          <section className="space-y-2">
            <h2 className="font-display text-base font-bold text-slate-900 dark:text-white">
              What Data Is Deleted vs. Legally Retained
            </h2>
            <ul className="list-disc space-y-1.5 pl-5 text-xs sm:text-sm">
              <li>
                <strong>Deleted Immediately:</strong> Firebase Auth login credentials, profile details, chosen avatar, saved favorites, push notification tokens, and inactive draft listings.
              </li>
              <li>
                <strong>Blocked Until Settled:</strong> Accounts with active upcoming stays or unsettled Paystack escrow payouts must complete or cancel those bookings before deletion.
              </li>
              <li>
                <strong>Statutory Retention (Up to 5 Years):</strong> Completed financial payment references, anti-fraud KYC audit trails, and tax/invoice records required under Nigerian commercial and AML regulations are retained in isolated compliance storage and never used for marketing.
              </li>
            </ul>
          </section>
        </article>
      ) : isPrivacy ? (
        <article className="space-y-6 rounded-2xl border border-slate-200 bg-white p-6 text-sm leading-relaxed text-slate-700 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-300">
          <section className="space-y-2">
            <h2 className="font-display text-base font-bold text-slate-900 dark:text-white">
              1. Google Play Data Safety Summary
            </h2>
            <p className="text-xs text-slate-600 dark:text-slate-400">
              All network traffic is encrypted in transit over HTTPS/TLS. We never sell user data to third-party data brokers or display invasive third-party ad-tracking SDKs.
            </p>
            <div className="overflow-x-auto rounded-xl border border-slate-200 dark:border-slate-800">
              <table className="w-full text-left text-xs">
                <thead className="bg-slate-50 text-slate-700 dark:bg-slate-950 dark:text-slate-300">
                  <tr>
                    <th className="px-3 py-2 font-bold">Data Category</th>
                    <th className="px-3 py-2 font-bold">Collected For</th>
                    <th className="px-3 py-2 font-bold">Shared With</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                  <tr>
                    <td className="px-3 py-2 font-semibold">Name, Email &amp; Phone</td>
                    <td className="px-3 py-2">Account auth, 6-digit OTP verification, password reset &amp; booking receipts</td>
                    <td className="px-3 py-2">Firebase Auth &amp; Resend Email API (transactional delivery only)</td>
                  </tr>
                  <tr>
                    <td className="px-3 py-2 font-semibold">Partner KYC (CAC / ID / NUBAN / BVN Check)</td>
                    <td className="px-3 py-2">Anti-scam seller verification &amp; Nigerian settlement payouts</td>
                    <td className="px-3 py-2">Paystack (licensed CBN payment processor)</td>
                  </tr>
                  <tr>
                    <td className="px-3 py-2 font-semibold">Approximate / Precise Location</td>
                    <td className="px-3 py-2">Optional map search, GPS verification pins &amp; Street View inspection proof</td>
                    <td className="px-3 py-2">Google Maps Platform (only when user opens maps)</td>
                  </tr>
                  <tr>
                    <td className="px-3 py-2 font-semibold">Photos &amp; Profile Avatar</td>
                    <td className="px-3 py-2">User-selected profile avatar &amp; partner property photography</td>
                    <td className="px-3 py-2">Firebase Storage (strictly user-initiated uploads)</td>
                  </tr>
                </tbody>
              </table>
            </div>
          </section>

          <section className="space-y-2">
            <h2 className="font-display text-base font-bold text-slate-900 dark:text-white">
              2. How We Use &amp; Protect Your Data
            </h2>
            <p>
              Your data is used strictly to verify user and partner identities, prevent duplicate or fraudulent listings, issue digital receipts and stay check-in countdowns, and process subscriptions or escrow bookings through Paystack. Your legal full name and primary email address are locked after registration to maintain an auditable anti-scam transaction trail.
            </p>
          </section>

          <section className="space-y-2">
            <h2 className="font-display text-base font-bold text-slate-900 dark:text-white">
              3. Device Permissions Justification (Android &amp; iOS)
            </h2>
            <ul className="list-disc space-y-1.5 pl-5 text-xs sm:text-sm">
              <li>
                <strong>Location (Optional):</strong> Requested only when verifying a property pin or finding nearby hostels, land, shortlets, or hotels. Never tracked in the background.
              </li>
              <li>
                <strong>Camera / Photo Library (Optional):</strong> Accessed only when you choose to upload a profile avatar, KYC document, or property photo.
              </li>
              <li>
                <strong>Hardware Biometrics (Optional):</strong> Face ID, Touch ID, or fingerprint unlock runs strictly on your device secure enclave via WebAuthn; {company.brandName} never receives or stores biometric templates.
              </li>
              <li>
                <strong>Notifications (Optional):</strong> Used strictly for booking confirmations, chat messages, and listing verification updates.
              </li>
            </ul>
          </section>

          <section className="space-y-2">
            <h2 className="font-display text-base font-bold text-slate-900 dark:text-white">
              4. Minimum Age &amp; Child Safety Policy (18+ / CSAE Zero-Tolerance)
            </h2>
            <p>
              {company.brandName} is a real estate and hospitality marketplace intended exclusively for users aged <strong>18 years and older</strong>. We do not knowingly collect personal information from minors. {company.brandName} enforces a strict zero-tolerance policy against Child Sexual Abuse and Exploitation (CSAE) and immediately reports any suspected abuse or illegal content to relevant law-enforcement authorities and terminates offending accounts.
            </p>
          </section>

          <section className="rounded-xl border border-red-200 bg-red-50/70 p-4 dark:border-red-900/50 dark:bg-red-950/20">
            <div className="flex items-center gap-2 font-bold text-red-700 dark:text-red-400">
              <Trash2 className="h-4 w-4" />
              <span>5. Account &amp; Data Deletion</span>
            </div>
            <p className="mt-1.5 text-xs leading-relaxed text-slate-700 dark:text-slate-300">
              You can permanently delete your {company.brandName} account at any time on our dedicated{' '}
              <button
                type="button"
                onClick={() => navigate('/delete-account')}
                className="font-bold text-[#3E0A6E] underline dark:text-violet-400"
              >
                Account Deletion Page (/delete-account)
              </button>
              , directly inside{' '}
              <button
                type="button"
                onClick={() => (user.isAuthenticated ? navigate('/account') : openAuthModal())}
                className="font-bold text-[#3E0A6E] underline dark:text-violet-400"
              >
                Account Hub → Account Security
              </button>
              , or by emailing <span className="font-semibold">{company.supportEmail}</span>.
            </p>
          </section>
        </article>
      ) : (
        <article className="space-y-6 rounded-2xl border border-slate-200 bg-white p-6 text-sm leading-relaxed text-slate-700 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-300">
          <section className="space-y-2">
            <h2 className="font-display text-base font-bold text-slate-900 dark:text-white">
              1. Verified Marketplace Governance &amp; Anti-Fraud Policy
            </h2>
            <p>
              Every land parcel, sale/rental property, campus hostel, serviced shortlet, and hotel submitted through Partner Portals remains hidden from public search until reviewed and approved by {company.brandName} Administration. Shortlet apartments require a minimum of 5 verified property photographs plus GPS &amp; Street View verification prior to publication.
            </p>
          </section>

          <section className="space-y-2">
            <h2 className="font-display text-base font-bold text-slate-900 dark:text-white">
              2. Non-Banking Marketplace &amp; Paystack Escrow Disclaimer
            </h2>
            <p>
              {company.legalEntityName} operates {company.brandName} strictly as a verified real estate and hospitality marketplace—not a commercial bank, microfinance institution, or consumer lending app. All card and bank transfers for partner subscriptions (Basic, Standard, Premium) and booking escrow deposits are processed by licensed payment processors (Paystack / Flutterwave). Stay countdown timers begin only when the host confirms physical key handover at check-in.
            </p>
          </section>

          <section className="rounded-xl border border-amber-200 bg-amber-50/70 p-4 dark:border-amber-900/60 dark:bg-amber-950/20">
            <div className="flex items-center gap-2 font-bold text-amber-900 dark:text-amber-300">
              <ShieldAlert className="h-4 w-4 shrink-0" />
              <span>3. User-Generated Content (UGC) Moderation, Reporting &amp; Blocking</span>
            </div>
            <p className="mt-1.5 text-xs leading-relaxed text-slate-700 dark:text-slate-300">
              To keep {company.brandName} safe and compliant with Google Play UGC guidelines, every listing and chat thread includes an in-app <strong>Report Suspicious Listing / Abuse</strong> control. Reported listings, fake titles, harassment, or scam attempts are reviewed by our Admin Moderation Desk within <strong>24 hours</strong>, with immediate listing takedown and permanent account bans for violators.
            </p>
          </section>

          <section className="space-y-2">
            <h2 className="font-display text-base font-bold text-slate-900 dark:text-white">
              4. Prohibited Conduct, Rate-Limit &amp; Abuse Protection
            </h2>
            <div className="flex items-start gap-2.5 text-xs sm:text-sm">
              <Ban className="mt-0.5 h-4 w-4 shrink-0 text-red-600" />
              <p>
                Automated scraping, OTP or password-reset flooding, forged title documents (C of O / Survey Plan), duplicate fraud accounts, off-platform circumvention of confirmed escrow bookings, or abusive messaging will trigger automated rate-limiting, IP throttling, and permanent account suspension.
              </p>
            </div>
          </section>

          <section className="space-y-2">
            <h2 className="font-display text-base font-bold text-slate-900 dark:text-white">
              5. Refunds, Caution Deposits &amp; Dispute Resolution
            </h2>
            <div className="flex items-start gap-2.5 text-xs sm:text-sm">
              <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-amber-600" />
              <p>
                Refundable caution deposits for shortlets are returned within 24–48 hours after verified check-out inspection if no property damage occurs. Partner subscription renewals are billed monthly in NGN and can be cancelled prior to the next billing cycle. Disputes are mediated by {company.legalEntityName} Compliance Desk under the laws of the Federal Republic of Nigeria.
              </p>
            </div>
          </section>
        </article>
      )}

      <footer className="rounded-2xl border border-slate-200 bg-slate-50 p-5 text-xs text-slate-600 dark:border-slate-800 dark:bg-slate-900/60 dark:text-slate-400">
        <div className="font-bold text-slate-900 dark:text-white">
          Contact Data Protection, UGC Safety &amp; Compliance Desk
        </div>
        <div className="mt-2 flex flex-wrap gap-4">
          <a href={company.phoneHref} className="inline-flex items-center gap-1.5 hover:text-[#3E0A6E]">
            <Phone className="h-3.5 w-3.5" />
            <span>{company.phoneDisplay}</span>
          </a>
          <a href={`mailto:${company.supportEmail}`} className="inline-flex items-center gap-1.5 hover:text-[#3E0A6E]">
            <Mail className="h-3.5 w-3.5" />
            <span>{company.supportEmail}</span>
          </a>
          {company.secondaryEmail && (
            <a href={`mailto:${company.secondaryEmail}`} className="inline-flex items-center gap-1.5 hover:text-[#3E0A6E]">
              <Mail className="h-3.5 w-3.5" />
              <span>{company.secondaryEmail}</span>
            </a>
          )}
          <span className="inline-flex items-center gap-1.5">
            <MapPin className="h-3.5 w-3.5" />
            <span>{company.headOfficeAddress}</span>
          </span>
          <span className="inline-flex items-center gap-1.5">
            <Lock className="h-3.5 w-3.5" />
            <span>Play Package: {company.playPackageName}</span>
          </span>
        </div>
      </footer>
    </div>
  );
};
