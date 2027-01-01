import React, { useMemo, useState } from 'react';
import {
  ArrowRight,
  Briefcase,
  Calendar,
  FileText,
  GraduationCap,
  MessageCircle,
  MessageSquare,
  Pencil,
  Plus,
  Wrench,
} from 'lucide-react';
import { isListingApprovedPublic, useMarketplace } from '../context/MarketplaceContext';
import {
  AgentPipelineLead,
  GenderPolicy,
  InstitutionName,
  Listing,
  MaintenanceTicket,
  PropertyAvailabilityStatus,
  TitleDocument,
} from '../types/marketplace';
import { buildWhatsAppUrl, formatNaira, generateBookingReference, isListingOwnedByUser } from '../utils/marketplace';
import { VerificationBadge } from '../components/VerificationBadge';
import { ListingImageUploader } from '../components/ListingImageUploader';
import { EditListingModal } from '../components/EditListingModal';
import { PartnerAccessGate } from '../components/PartnerAccessGate';
import { InspectionBookingModal } from '../components/InspectionBookingModal';

/* ============================================================================
 * 1. TENANTS PORTAL (/tenant-portal)
 * ============================================================================ */
export const TenantPortalPage: React.FC = () => {
  const {
    leases,
    recordRentPayment,
    requestLeaseRenewal,
    maintenanceTickets,
    addMaintenanceTicket,
    listings,
    user,
    openAuthModal,
    showToast,
    navigate,
  } = useMarketplace();

  const [selectedLeaseId, setSelectedLeaseId] = useState<string>('');
  const effectiveLeaseId = selectedLeaseId || leases[0]?.id || '';
  const [category, setCategory] = useState<MaintenanceTicket['category']>('Plumbing');
  const [issueTitle, setIssueTitle] = useState('');
  const [priority, setPriority] = useState<MaintenanceTicket['priority']>('Routine');

  const rentalProperties = useMemo(
    () =>
      listings.filter(
        (l) =>
          l.sector === 'properties' &&
          l.propertyDetails?.transactionMode !== 'buy'
      ),
    [listings]
  );

  const handleSubmitTicket = (e: React.FormEvent) => {
    e.preventDefault();
    if (!user.isAuthenticated) {
      showToast('Sign in to your account before logging a maintenance request.', 'info');
      openAuthModal();
      return;
    }
    if (!issueTitle.trim()) return;
    const lease = leases.find((l) => l.id === effectiveLeaseId) || leases[0];
    if (!lease) {
      showToast('No active property lease is linked to your account yet.', 'info');
      return;
    }
    addMaintenanceTicket({
      listingId: lease.listingId,
      listingTitle: lease.listingTitle,
      reportedBy: user.isAuthenticated ? user.name : lease.tenantName,
      category,
      issueTitle: issueTitle.trim(),
      priority,
      estimatedCostNaira: priority === 'Urgent' ? 65_000 : 25_000,
    });
    setIssueTitle('');
  };

  return (
    <div className="mx-auto max-w-7xl space-y-6 px-4 py-6 sm:px-6">
      <div className="flex flex-col justify-between gap-4 border-b border-slate-200 pb-5 sm:flex-row sm:items-end dark:border-slate-800">
        <div>
          <p className="text-xs font-semibold text-[#5B21B6] dark:text-violet-400">
            TENANTS PORTAL · RENT, ESCROW & MAINTENANCE
          </p>
          <h1 className="mt-1 font-display text-2xl font-extrabold tracking-tight text-slate-900 sm:text-3xl dark:text-white">
            Tenancy & Lease Hub
          </h1>
          <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">
            Track annual rent receipts, refundable caution deposits, lease renewals, and facility repairs.
          </p>
        </div>

        <button
          type="button"
          onClick={() => navigate('/properties')}
          className="inline-flex min-h-[44px] items-center justify-center gap-2 rounded-xl bg-[#5B21B6] px-4 text-xs font-semibold text-white hover:bg-[#7C3AED] whitespace-nowrap shrink-0"
        >
          <span>Browse Verified Rentals</span>
          <ArrowRight className="h-4 w-4" />
        </button>
      </div>

      {/* Active Lease Cards */}
      <section className="grid gap-4 lg:grid-cols-3">
        {leases.length === 0 ? (
          <div className="col-span-full rounded-2xl border border-dashed border-slate-200 bg-white p-6 text-center dark:border-slate-800 dark:bg-slate-900">
            <p className="text-sm font-semibold text-slate-800 dark:text-slate-200">
              No active tenancy leases on your profile yet.
            </p>
            <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
              Once your landlord registers your lease or you complete a verified rental checkout, your rent ledger and caution deposit appear here automatically.
            </p>
          </div>
        ) : (
          leases.map((lease) => (
            <div
              key={lease.id}
              className="flex flex-col justify-between rounded-2xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900"
            >
              <div>
                <div className="flex items-center justify-between gap-2 text-xs">
                  <span className="font-semibold text-[#5B21B6] dark:text-violet-400">
                    {lease.city} · {lease.neighbourhood}
                  </span>
                  <span
                    className={`font-semibold ${
                      lease.paymentStatus === 'Paid'
                        ? 'text-[#059669]'
                        : lease.paymentStatus === 'Due Soon'
                        ? 'text-amber-600 dark:text-amber-400'
                        : 'text-red-600'
                    }`}
                  >
                    {lease.paymentStatus}
                  </span>
                </div>
                <h2 className="mt-1.5 font-display text-base font-bold text-slate-900 dark:text-white">
                  {lease.listingTitle}
                </h2>
                <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
                  Landlord: {lease.landlordName}
                </p>

                <div className="mt-4 space-y-1.5 border-t border-slate-100 pt-3 text-xs tabular-nums dark:border-slate-800">
                  <div className="flex justify-between">
                    <span className="text-slate-500 dark:text-slate-400">Annual Rent</span>
                    <span className="font-mono font-bold text-slate-900 dark:text-white">
                      {formatNaira(lease.annualRent)}
                    </span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-slate-500 dark:text-slate-400">Escrow Caution Deposit</span>
                    <span className="font-mono font-semibold text-[#059669]">
                      {formatNaira(lease.cautionDeposit)}
                    </span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-slate-500 dark:text-slate-400">Next Due / Expiry</span>
                    <span className="font-mono text-slate-700 dark:text-slate-300">
                      {lease.nextDueDate}
                    </span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-slate-500 dark:text-slate-400">Renewal Status</span>
                    <span className="font-semibold text-slate-900 dark:text-white">
                      {lease.renewalStatus}
                    </span>
                  </div>
                </div>
              </div>

              <div className="mt-4 flex flex-wrap gap-2">
                {lease.paymentStatus !== 'Paid' && (
                  <button
                    type="button"
                    onClick={() => {
                      if (!user.isAuthenticated) {
                        showToast('Sign in to your account before paying rent via escrow.', 'info');
                        openAuthModal();
                        return;
                      }
                      recordRentPayment(lease.id);
                    }}
                    className="flex-1 min-h-[40px] rounded-xl bg-[#059669] px-3 py-2 text-xs font-semibold text-white hover:bg-emerald-700 whitespace-nowrap"
                  >
                    Pay Rent via Escrow
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => {
                    if (!user.isAuthenticated) {
                      showToast('Sign in to your account before requesting a lease renewal.', 'info');
                      openAuthModal();
                      return;
                    }
                    requestLeaseRenewal(lease.id);
                  }}
                  disabled={lease.renewalStatus === 'Renewal Requested'}
                  className="flex-1 min-h-[40px] rounded-xl border border-slate-200 px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-50 dark:border-slate-700 dark:text-slate-200 dark:hover:bg-slate-800 whitespace-nowrap"
                >
                  {lease.renewalStatus === 'Renewal Requested'
                    ? 'Renewal Sent'
                    : 'Request Renewal'}
                </button>
              </div>
            </div>
          ))
        )}
      </section>

      {/* Maintenance Desk + Available Rental Homes */}
      <div className="grid gap-6 lg:grid-cols-12">
        <section className="rounded-2xl border border-slate-200 bg-white p-5 sm:p-6 lg:col-span-5 dark:border-slate-800 dark:bg-slate-900">
          <div className="flex items-center gap-2">
            <Wrench className="h-4 w-4 text-[#5B21B6] dark:text-violet-400" />
            <h2 className="font-display text-lg font-bold text-slate-900 dark:text-white">
              Log Facility Maintenance
            </h2>
          </div>
          <form onSubmit={handleSubmitTicket} className="mt-4 space-y-3">
            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-700 dark:text-slate-300">
                Property Lease
              </label>
              <select
                value={effectiveLeaseId}
                disabled={leases.length === 0}
                onChange={(e) => setSelectedLeaseId(e.target.value)}
                className="h-11 w-full rounded-xl border border-slate-200 bg-white px-3 text-sm text-slate-900 disabled:opacity-60 dark:border-slate-700 dark:bg-slate-950 dark:text-white"
              >
                {leases.length === 0 ? (
                  <option value="">No active lease linked yet</option>
                ) : (
                  leases.map((l) => (
                    <option key={l.id} value={l.id}>
                      {l.listingTitle}
                    </option>
                  ))
                )}
              </select>
            </div>

            <div className="grid gap-3 sm:grid-cols-2">
              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-700 dark:text-slate-300">
                  Category
                </label>
                <select
                  value={category}
                  onChange={(e) => setCategory(e.target.value as MaintenanceTicket['category'])}
                  className="h-11 w-full rounded-xl border border-slate-200 bg-white px-3 text-sm text-slate-900 dark:border-slate-700 dark:bg-slate-950 dark:text-white"
                >
                  <option value="Plumbing">Plumbing</option>
                  <option value="Electrical & Solar">Electrical & Solar</option>
                  <option value="Water Supply">Water Supply</option>
                  <option value="Security & Gate">Security & Gate</option>
                  <option value="Structural">Structural</option>
                </select>
              </div>
              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-700 dark:text-slate-300">
                  Priority
                </label>
                <select
                  value={priority}
                  onChange={(e) => setPriority(e.target.value as MaintenanceTicket['priority'])}
                  className="h-11 w-full rounded-xl border border-slate-200 bg-white px-3 text-sm text-slate-900 dark:border-slate-700 dark:bg-slate-950 dark:text-white"
                >
                  <option value="Routine">Routine</option>
                  <option value="Urgent">Urgent</option>
                </select>
              </div>
            </div>

            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-700 dark:text-slate-300">
                Issue Description
              </label>
              <input
                type="text"
                required
                value={issueTitle}
                onChange={(e) => setIssueTitle(e.target.value)}
                placeholder="e.g., Prepaid meter breaker trip or borehole pump seal"
                className="h-11 w-full rounded-xl border border-slate-200 bg-white px-3 text-sm text-slate-900 dark:border-slate-700 dark:bg-slate-950 dark:text-white"
              />
            </div>

            <button
              type="submit"
              disabled={leases.length === 0}
              className="flex min-h-[44px] w-full items-center justify-center gap-2 rounded-xl bg-[#5B21B6] px-4 text-sm font-semibold text-white hover:bg-[#7C3AED] disabled:opacity-50"
            >
              Submit Maintenance Ticket
            </button>
          </form>
        </section>

        <section className="rounded-2xl border border-slate-200 bg-white p-5 sm:p-6 lg:col-span-7 dark:border-slate-800 dark:bg-slate-900">
          <h2 className="font-display text-lg font-bold text-slate-900 dark:text-white">
            Active Maintenance Tickets ({maintenanceTickets.length})
          </h2>
          <div className="mt-4 divide-y divide-slate-100 dark:divide-slate-800">
            {maintenanceTickets.length === 0 ? (
              <p className="py-6 text-xs text-slate-500 dark:text-slate-400">
                No maintenance tickets logged yet. Submit a repair ticket on the left once your lease is active.
              </p>
            ) : (
              maintenanceTickets.map((tkt) => (
                <div key={tkt.id} className="flex flex-col justify-between gap-2 py-3.5 sm:flex-row sm:items-center">
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500 dark:text-slate-400">
                      <span className="font-semibold text-[#5B21B6] dark:text-violet-400">
                        {tkt.category}
                      </span>
                      <span aria-hidden="true">·</span>
                      <span className="font-mono tabular-nums">{tkt.createdAt}</span>
                      <span aria-hidden="true">·</span>
                      <span className={tkt.priority === 'Urgent' ? 'font-semibold text-red-600' : ''}>
                        {tkt.priority}
                      </span>
                    </div>
                    <div className="mt-1 text-sm font-bold text-slate-900 dark:text-white">
                      {tkt.issueTitle}
                    </div>
                    <div className="text-xs text-slate-500 dark:text-slate-400">
                      {tkt.listingTitle}
                    </div>
                  </div>
                  <span
                    className={`text-xs font-semibold shrink-0 ${
                      tkt.status === 'Resolved'
                        ? 'text-[#059669]'
                        : tkt.status === 'In Progress'
                        ? 'text-amber-600 dark:text-amber-400'
                        : 'text-slate-700 dark:text-slate-300'
                    }`}
                  >
                    {tkt.status}
                  </span>
                </div>
              ))
            )}
          </div>

          {rentalProperties.length > 0 && (
            <div className="mt-6 border-t border-slate-100 pt-5 dark:border-slate-800">
              <div className="flex items-center justify-between gap-2 mb-3">
                <h3 className="text-sm font-bold text-slate-900 dark:text-white">
                  Inspected Rentals Ready to Move In
                </h3>
                <button
                  type="button"
                  onClick={() => navigate('/properties')}
                  className="text-xs font-semibold text-[#5B21B6] hover:underline dark:text-violet-400"
                >
                  All Rentals →
                </button>
              </div>
              <div className="grid gap-3 sm:grid-cols-2">
                {rentalProperties.slice(0, 2).map((prop) => (
                  <button
                    key={prop.id}
                    type="button"
                    onClick={() => navigate(`/listing/${prop.id}`)}
                    className="flex flex-col rounded-xl border border-slate-200 p-3 text-left transition-colors hover:border-[#5B21B6] dark:border-slate-800"
                  >
                    <span className="truncate text-xs font-bold text-slate-900 dark:text-white">
                      {prop.title}
                    </span>
                    <span className="mt-1 font-mono text-xs font-semibold text-[#5B21B6] tabular-nums dark:text-violet-400">
                      {formatNaira(prop.price)} {prop.priceUnit}
                    </span>
                  </button>
                ))}
              </div>
            </div>
          )}
        </section>
      </div>
    </div>
  );
};

/* ============================================================================
 * 2. LANDLORD / LANDLADY PORTAL (/landlord-portal)
 * ============================================================================ */
export const LandlordPortalPage: React.FC = () => {
  const {
    user,
    listings,
    leases,
    createLease,
    maintenanceTickets,
    updateMaintenanceTicketStatus,
    updatePropertyAvailability,
    openCreateListingModal,
    activePartner,
    showToast,
  } = useMarketplace();

  const [editingListing, setEditingListing] = useState<Listing | null>(null);
  const [leaseFormOpen, setLeaseFormOpen] = useState(false);
  const [leaseListingId, setLeaseListingId] = useState('');
  const [leaseTenantName, setLeaseTenantName] = useState('');
  const [leaseTenantPhone, setLeaseTenantPhone] = useState('');
  const [leaseAnnualRent, setLeaseAnnualRent] = useState('2500000');
  const [leaseCautionDeposit, setLeaseCautionDeposit] = useState('250000');
  const [leaseServiceCharge, setLeaseServiceCharge] = useState('150000');
  const [leaseNextDueDate, setLeaseNextDueDate] = useState('2027-01-31');
  const [leaseEndDate, setLeaseEndDate] = useState('2027-12-31');
  const [leaseBusy, setLeaseBusy] = useState(false);

  const isAdmin = user.role === 'ADMIN';

  const propertyAssets = useMemo(
    () =>
      listings.filter(
        (l) =>
          l.sector === 'properties' &&
          isListingOwnedByUser(l, user.id, activePartner.id, isAdmin)
      ),
    [listings, user.id, activePartner.id, isAdmin]
  );

  const ownedIds = useMemo(() => new Set(propertyAssets.map((p) => p.id)), [propertyAssets]);

  const scopedLeases = useMemo(
    () => (isAdmin ? leases : leases.filter((l) => ownedIds.has(l.listingId) || l.ownerId === user.id || l.landlordUid === user.id)),
    [isAdmin, leases, ownedIds, user.id]
  );

  const scopedTickets = useMemo(
    () => (isAdmin ? maintenanceTickets : maintenanceTickets.filter((t) => ownedIds.has(t.listingId))),
    [isAdmin, maintenanceTickets, ownedIds]
  );

  const totalCollectedRent = useMemo(
    () =>
      scopedLeases
        .filter((l) => l.paymentStatus === 'Paid')
        .reduce((sum, l) => sum + l.annualRent, 0),
    [scopedLeases]
  );

  const totalPendingRent = useMemo(
    () =>
      scopedLeases
        .filter((l) => l.paymentStatus !== 'Paid')
        .reduce((sum, l) => sum + l.annualRent, 0),
    [scopedLeases]
  );

  const effectiveLeaseListingId = leaseListingId || propertyAssets[0]?.id || '';

  const handleCreateLease = async (e: React.FormEvent) => {
    e.preventDefault();
    const targetProperty = propertyAssets.find((p) => p.id === effectiveLeaseListingId);
    if (!targetProperty) {
      showToast('Upload a property first before assigning a tenant lease.', 'error');
      return;
    }
    if (!leaseTenantName.trim() || !leaseTenantPhone.trim()) return;
    setLeaseBusy(true);
    try {
      await createLease({
        ownerId: user.id,
        landlordUid: user.id,
        listingId: targetProperty.id,
        listingTitle: targetProperty.title,
        city: targetProperty.location.city,
        neighbourhood: targetProperty.location.neighbourhood,
        tenantName: leaseTenantName.trim(),
        tenantPhone: leaseTenantPhone.trim(),
        landlordName: activePartner.businessName || user.fullName || user.name,
        annualRent: Math.max(50000, Number(leaseAnnualRent) || targetProperty.price),
        cautionDeposit: Math.max(0, Number(leaseCautionDeposit) || 0),
        serviceCharge: Math.max(0, Number(leaseServiceCharge) || 0),
        nextDueDate: leaseNextDueDate,
        leaseEndDate,
        paymentStatus: 'Due Soon',
        renewalStatus: 'Active',
      });
      setLeaseTenantName('');
      setLeaseTenantPhone('');
      setLeaseFormOpen(false);
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Unable to save tenancy lease.', 'error');
    } finally {
      setLeaseBusy(false);
    }
  };

  return (
    <PartnerAccessGate
      portalName="Landlord / Landlady Portal"
      portalSummary="Manage your verified properties, tenant rent ledger, facility repairs, and NUBAN payouts."
    >
      <div className="mx-auto max-w-7xl space-y-6 px-4 py-6 sm:px-6">
        <div className="flex flex-col justify-between gap-4 border-b border-slate-200 pb-5 sm:flex-row sm:items-end dark:border-slate-800">
          <div>
            <p className="text-xs font-semibold text-[#5B21B6] dark:text-violet-400">
              LANDLORD / LANDLADY PORTAL · PORTFOLIO & RENT PAYOUTS
            </p>
            <h1 className="mt-1 font-display text-2xl font-extrabold tracking-tight text-slate-900 sm:text-3xl dark:text-white">
              Property Owner Command
            </h1>
            <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">
              Monitor your verified inventory, NUBAN rent disbursements ({activePartner.bankName}), and tenant repair approvals.
            </p>
          </div>

        <button
          type="button"
          onClick={() => openCreateListingModal('properties')}
          className="inline-flex min-h-[44px] items-center justify-center gap-2 rounded-xl bg-[#5B21B6] px-4 text-xs font-semibold text-white hover:bg-[#7C3AED] whitespace-nowrap shrink-0"
        >
          <Plus className="h-4 w-4" />
          <span>List Owned Property</span>
        </button>
      </div>

      {/* KPI Grid */}
      <section className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <div className="rounded-2xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900">
          <div className="text-xs font-medium text-slate-500 dark:text-slate-400">Owned Properties</div>
          <div className="mt-2 font-display text-3xl font-extrabold text-slate-900 tabular-nums dark:text-white">
            {propertyAssets.length}
          </div>
          <div className="mt-1 text-xs text-slate-500 dark:text-slate-400">Across Lagos, Ibadan & Ilorin</div>
        </div>
        <div className="rounded-2xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900">
          <div className="text-xs font-medium text-slate-500 dark:text-slate-400">Active Tenants</div>
          <div className="mt-2 font-display text-3xl font-extrabold text-slate-900 tabular-nums dark:text-white">
            {scopedLeases.length}
          </div>
          <div className="mt-1 text-xs text-[#059669]">100% KYC & Caution Covered</div>
        </div>
        <div className="rounded-2xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900">
          <div className="text-xs font-medium text-slate-500 dark:text-slate-400">Collected Rent (₦)</div>
          <div className="mt-2 font-display text-2xl sm:text-3xl font-extrabold text-[#059669] tabular-nums">
            {formatNaira(totalCollectedRent)}
          </div>
          <div className="mt-1 text-xs text-slate-500 dark:text-slate-400">Settled to NUBAN {activePartner.nubanAccount || 'Pending KYC'}</div>
        </div>
        <div className="rounded-2xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900">
          <div className="text-xs font-medium text-slate-500 dark:text-slate-400">Upcoming / Due Rent</div>
          <div className="mt-2 font-display text-2xl sm:text-3xl font-extrabold text-amber-600 tabular-nums dark:text-amber-400">
            {formatNaira(totalPendingRent)}
          </div>
          <div className="mt-1 text-xs text-slate-500 dark:text-slate-400">Automated WhatsApp & Email reminders</div>
        </div>
      </section>

      {/* Tenant Lease Roster Table */}
      <section className="rounded-2xl border border-slate-200 bg-white p-5 sm:p-6 dark:border-slate-800 dark:bg-slate-900">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h2 className="font-display text-lg font-bold text-slate-900 dark:text-white">
            Tenant Roster & Rent Ledger
          </h2>
          <button
            type="button"
            onClick={() => setLeaseFormOpen((prev) => !prev)}
            disabled={propertyAssets.length === 0}
            className="inline-flex min-h-[38px] items-center gap-1.5 rounded-xl border border-slate-200 px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-50 dark:border-slate-700 dark:text-slate-200 dark:hover:bg-slate-800"
          >
            <Plus className="h-3.5 w-3.5 text-[#5B21B6] dark:text-violet-400" />
            {leaseFormOpen ? 'Close Lease Form' : 'Assign / Record Tenant Lease'}
          </button>
        </div>

        {leaseFormOpen && propertyAssets.length > 0 && (
          <form
            onSubmit={(e) => void handleCreateLease(e)}
            className="mt-4 grid gap-3 rounded-2xl border border-slate-200 bg-slate-50 p-4 sm:grid-cols-2 lg:grid-cols-4 dark:border-slate-800 dark:bg-slate-950"
          >
            <div className="sm:col-span-2">
              <label className="mb-1 block text-xs font-semibold text-slate-700 dark:text-slate-300">
                Property Asset
              </label>
              <select
                value={effectiveLeaseListingId}
                onChange={(e) => setLeaseListingId(e.target.value)}
                className="h-10 w-full rounded-xl border border-slate-200 bg-white px-3 text-xs text-slate-900 dark:border-slate-700 dark:bg-slate-900 dark:text-white"
              >
                {propertyAssets.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.title} ({p.location.city})
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-700 dark:text-slate-300">
                Tenant Full Name
              </label>
              <input
                type="text"
                required
                value={leaseTenantName}
                onChange={(e) => setLeaseTenantName(e.target.value)}
                placeholder="e.g., Tunde Adebayo"
                className="h-10 w-full rounded-xl border border-slate-200 bg-white px-3 text-xs text-slate-900 dark:border-slate-700 dark:bg-slate-900 dark:text-white"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-700 dark:text-slate-300">
                Tenant Phone
              </label>
              <input
                type="tel"
                required
                value={leaseTenantPhone}
                onChange={(e) => setLeaseTenantPhone(e.target.value)}
                placeholder="+234 803..."
                className="h-10 w-full rounded-xl border border-slate-200 bg-white px-3 text-xs text-slate-900 dark:border-slate-700 dark:bg-slate-900 dark:text-white"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-700 dark:text-slate-300">
                Annual Rent (₦)
              </label>
              <input
                type="number"
                min={50000}
                required
                value={leaseAnnualRent}
                onChange={(e) => setLeaseAnnualRent(e.target.value)}
                className="h-10 w-full rounded-xl border border-slate-200 bg-white px-3 font-mono text-xs tabular-nums text-slate-900 dark:border-slate-700 dark:bg-slate-900 dark:text-white"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-700 dark:text-slate-300">
                Caution Deposit (₦)
              </label>
              <input
                type="number"
                min={0}
                value={leaseCautionDeposit}
                onChange={(e) => setLeaseCautionDeposit(e.target.value)}
                className="h-10 w-full rounded-xl border border-slate-200 bg-white px-3 font-mono text-xs tabular-nums text-slate-900 dark:border-slate-700 dark:bg-slate-900 dark:text-white"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-700 dark:text-slate-300">
                Service Charge (₦)
              </label>
              <input
                type="number"
                min={0}
                value={leaseServiceCharge}
                onChange={(e) => setLeaseServiceCharge(e.target.value)}
                className="h-10 w-full rounded-xl border border-slate-200 bg-white px-3 font-mono text-xs tabular-nums text-slate-900 dark:border-slate-700 dark:bg-slate-900 dark:text-white"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-700 dark:text-slate-300">
                Next Due / Lease End
              </label>
              <div className="grid grid-cols-2 gap-1.5">
                <input
                  type="date"
                  required
                  value={leaseNextDueDate}
                  onChange={(e) => setLeaseNextDueDate(e.target.value)}
                  className="h-10 w-full rounded-xl border border-slate-200 bg-white px-2 text-[11px] text-slate-900 dark:border-slate-700 dark:bg-slate-900 dark:text-white"
                />
                <input
                  type="date"
                  required
                  value={leaseEndDate}
                  onChange={(e) => setLeaseEndDate(e.target.value)}
                  className="h-10 w-full rounded-xl border border-slate-200 bg-white px-2 text-[11px] text-slate-900 dark:border-slate-700 dark:bg-slate-900 dark:text-white"
                />
              </div>
            </div>
            <div className="sm:col-span-2 lg:col-span-4 flex justify-end">
              <button
                type="submit"
                disabled={leaseBusy}
                className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl bg-[#5B21B6] px-4 text-xs font-semibold text-white hover:bg-[#7C3AED] disabled:opacity-60"
              >
                {leaseBusy ? 'Saving Lease...' : 'Save Tenant Lease'}
              </button>
            </div>
          </form>
        )}

        <div className="mt-4 overflow-x-auto">
          {scopedLeases.length === 0 ? (
            <p className="py-6 text-xs text-slate-500 dark:text-slate-400">
              No active tenant leases matched to your properties yet. Publish a rental property or click &ldquo;Assign / Record Tenant Lease&rdquo; above.
            </p>
          ) : (
            <table className="w-full min-w-[680px] text-left text-xs tabular-nums">
              <thead className="border-b border-slate-200 text-slate-500 dark:border-slate-800 dark:text-slate-400">
                <tr>
                  <th className="py-3 pr-4 font-semibold">Property</th>
                  <th className="py-3 pr-4 font-semibold">Tenant</th>
                  <th className="py-3 pr-4 font-semibold">Annual Rent</th>
                  <th className="py-3 pr-4 font-semibold">Lease Expiry</th>
                  <th className="py-3 pr-4 font-semibold">Renewal</th>
                  <th className="py-3 font-semibold text-right">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                {scopedLeases.map((lease) => (
                  <tr key={lease.id}>
                    <td className="py-3.5 pr-4 font-semibold text-slate-900 dark:text-white">
                      {lease.listingTitle}
                    </td>
                    <td className="py-3.5 pr-4 text-slate-600 dark:text-slate-300">
                      {lease.tenantName} · {lease.tenantPhone}
                    </td>
                    <td className="py-3.5 pr-4 font-mono font-bold text-slate-900 dark:text-white">
                      {formatNaira(lease.annualRent)}
                    </td>
                    <td className="py-3.5 pr-4 font-mono text-slate-600 dark:text-slate-300">
                      {lease.leaseEndDate}
                    </td>
                    <td className="py-3.5 pr-4 text-slate-700 dark:text-slate-200">
                      {lease.renewalStatus}
                    </td>
                    <td
                      className={`py-3.5 text-right font-semibold ${
                        lease.paymentStatus === 'Paid'
                          ? 'text-[#059669]'
                          : 'text-amber-600 dark:text-amber-400'
                      }`}
                    >
                      {lease.paymentStatus}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>
      </section>

      {/* Maintenance Approvals & Property Availability Controls */}
      <div className="grid gap-6 lg:grid-cols-2">
        <section className="rounded-2xl border border-slate-200 bg-white p-5 sm:p-6 dark:border-slate-800 dark:bg-slate-900">
          <h2 className="font-display text-lg font-bold text-slate-900 dark:text-white">
            Tenant Maintenance Approvals
          </h2>
          <div className="mt-4 divide-y divide-slate-100 dark:divide-slate-800">
            {scopedTickets.length === 0 ? (
              <p className="py-4 text-xs text-slate-500 dark:text-slate-400">
                No maintenance tickets logged for your properties.
              </p>
            ) : (
              scopedTickets.map((tkt) => (
                <div key={tkt.id} className="space-y-2 py-3.5">
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <div className="text-sm font-bold text-slate-900 dark:text-white">
                        {tkt.issueTitle}
                      </div>
                      <div className="text-xs text-slate-500 dark:text-slate-400">
                        {tkt.listingTitle} · Est. {formatNaira(tkt.estimatedCostNaira)}
                      </div>
                    </div>
                    <span className="font-mono text-xs font-semibold text-[#5B21B6] dark:text-violet-400">
                      {tkt.status}
                    </span>
                  </div>
                  <div className="flex flex-wrap gap-2">
                    <button
                      type="button"
                      onClick={() => updateMaintenanceTicketStatus(tkt.id, 'In Progress')}
                      className="rounded-lg border border-slate-200 px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-200"
                    >
                      Approve Technician
                    </button>
                    <button
                      type="button"
                      onClick={() => updateMaintenanceTicketStatus(tkt.id, 'Resolved')}
                      className="rounded-lg bg-[#059669] px-3 py-1.5 text-xs font-semibold text-white hover:bg-emerald-700"
                    >
                      Mark Resolved
                    </button>
                  </div>
                </div>
              ))
            )}
          </div>
        </section>

        <section className="rounded-2xl border border-slate-200 bg-white p-5 sm:p-6 dark:border-slate-800 dark:bg-slate-900">
          <h2 className="font-display text-lg font-bold text-slate-900 dark:text-white">
            Portfolio Availability Toggles
          </h2>
          <div className="mt-4 divide-y divide-slate-100 dark:divide-slate-800">
            {propertyAssets.length === 0 ? (
              <div className="py-6 text-center space-y-3">
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  You have not uploaded any property assets yet. Every property you upload routes directly to the public Properties sector.
                </p>
                <button
                  type="button"
                  onClick={() => openCreateListingModal('properties')}
                  className="inline-flex items-center gap-1.5 rounded-xl bg-[#5B21B6] px-4 py-2 text-xs font-semibold text-white hover:bg-[#7C3AED]"
                >
                  <Plus className="h-3.5 w-3.5" />
                  <span>Upload Your First Property</span>
                </button>
              </div>
            ) : (
              propertyAssets.map((prop) => {
                const status = prop.propertyDetails?.availabilityStatus || 'Available';
                return (
                  <div key={prop.id} className="flex flex-col justify-between gap-2 py-3.5 sm:flex-row sm:items-center">
                    <div className="min-w-0">
                      <div className="truncate text-sm font-bold text-slate-900 dark:text-white">
                        {prop.title}
                      </div>
                      <div className="text-xs text-slate-500 tabular-nums dark:text-slate-400">
                        {prop.location.city} · {formatNaira(prop.price)}
                      </div>
                    </div>
                    <div className="flex items-center gap-2 shrink-0">
                      <select
                        aria-label={`Availability for ${prop.title}`}
                        value={status}
                        onChange={(e) =>
                          updatePropertyAvailability(
                            prop.id,
                            e.target.value as PropertyAvailabilityStatus
                          )
                        }
                        className="h-10 rounded-xl border border-slate-200 bg-slate-50 px-3 text-xs font-semibold text-slate-800 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
                      >
                        <option value="Available">Available</option>
                        <option value="Under Offer">Under Offer</option>
                        <option value="Rented">Rented</option>
                        <option value="Sold">Sold</option>
                      </select>
                      <button
                        type="button"
                        onClick={() => setEditingListing(prop)}
                        className="inline-flex h-10 items-center gap-1 rounded-xl border border-slate-200 px-3 text-xs font-semibold text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-200"
                      >
                        <Pencil className="h-3 w-3" />
                        <span>Edit</span>
                      </button>
                    </div>
                  </div>
                );
              })
            )}
          </div>
        </section>
      </div>

      <ListingImageUploader
        sector="properties"
        title="Landlord Property Photo Upload & Pre-Live Gate"
        description="Upload exterior, interior, and utility photos for your rental properties. AYSMART Admin verifies all uploads before they go live."
      />
      <EditListingModal listing={editingListing} onClose={() => setEditingListing(null)} />
      </div>
    </PartnerAccessGate>
  );
};

/* ============================================================================
 * 3. AGENT PORTAL (/agent-portal)
 * ============================================================================ */
export const AgentPortalPage: React.FC = () => {
  const {
    user,
    activePartner,
    agentLeads,
    addAgentLead,
    advanceAgentLeadStage,
    inspections,
    updateInspectionStatus,
    listings,
    openCreateListingModal,
  } = useMarketplace();

  const isAdmin = user.role === 'ADMIN';
  const ownedListings = useMemo(
    () => listings.filter((l) => isListingOwnedByUser(l, user.id, activePartner.id, isAdmin)),
    [listings, user.id, activePartner.id, isAdmin]
  );
  const ownedIds = useMemo(() => new Set(ownedListings.map((l) => l.id)), [ownedListings]);
  const scopedInspections = useMemo(
    () =>
      isAdmin
        ? inspections
        : inspections.filter((i) => i.hostId === user.id || ownedIds.has(i.listingId)),
    [isAdmin, inspections, user.id, ownedIds]
  );

  const [clientName, setClientName] = useState('');
  const [clientPhone, setClientPhone] = useState('');
  const [listingId, setListingId] = useState('');
  const effectiveListingId = listingId || listings[0]?.id || '';
  const [dealType, setDealType] = useState<AgentPipelineLead['dealType']>('Property Sale');
  const [dealValue, setDealValue] = useState('45000000');

  const projectedCommission = useMemo(
    () =>
      agentLeads.reduce(
        (sum, lead) => sum + Math.round((lead.dealValue * lead.commissionPct) / 100),
        0
      ),
    [agentLeads]
  );

  const handleAddLead = (e: React.FormEvent) => {
    e.preventDefault();
    if (!clientName.trim()) return;
    const target = listings.find((l) => l.id === effectiveListingId) || listings[0];
    if (!target) return;
    addAgentLead({
      clientName: clientName.trim(),
      clientPhone: clientPhone.trim() || '+234 803 000 0000',
      listingId: target.id,
      listingTitle: target.title,
      sector: target.sector,
      city: target.location.city,
      dealType,
      dealValue: Math.max(100000, Number(dealValue) || target.price),
      commissionPct: dealType === 'Annual Lease' ? 10 : 5,
      stage: 'Inspection Scheduled',
    });
    setClientName('');
    setClientPhone('');
  };

  return (
    <PartnerAccessGate
      portalName="Agent Portal"
      portalSummary="Track client mandates, coordinate site viewings, upload client listings, and monitor 5%–10% agency fees."
    >
      <div className="mx-auto max-w-7xl space-y-6 px-4 py-6 sm:px-6">
        <div className="flex flex-col justify-between gap-4 border-b border-slate-200 pb-5 sm:flex-row sm:items-end dark:border-slate-800">
          <div>
            <p className="text-xs font-semibold text-[#5B21B6] dark:text-violet-400">
              AGENT PORTAL · MANDATES, VIEWINGS & COMMISSION SPLITS
            </p>
            <h1 className="mt-1 font-display text-2xl font-extrabold tracking-tight text-slate-900 sm:text-3xl dark:text-white">
              Verified Agent & Broker Desk
            </h1>
            <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">
              Track client mandates, coordinate site viewings, and monitor 5%–10% agency fee disbursements.
            </p>
          </div>
          <button
            type="button"
            onClick={() => openCreateListingModal('properties')}
            className="inline-flex min-h-[44px] items-center justify-center gap-2 rounded-xl bg-[#5B21B6] px-4 text-xs font-semibold text-white hover:bg-[#7C3AED] whitespace-nowrap shrink-0"
          >
            <Plus className="h-4 w-4" />
            <span>Upload Mandate Asset</span>
          </button>
        </div>

      {/* KPIs */}
      <section className="grid gap-4 sm:grid-cols-3">
        <div className="rounded-2xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900">
          <div className="text-xs font-medium text-slate-500 dark:text-slate-400">Active Client Pipeline</div>
          <div className="mt-2 font-display text-3xl font-extrabold text-slate-900 tabular-nums dark:text-white">
            {agentLeads.length}
          </div>
          <div className="mt-1 text-xs text-slate-500 dark:text-slate-400">Across Land & Properties</div>
        </div>
        <div className="rounded-2xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900">
          <div className="text-xs font-medium text-slate-500 dark:text-slate-400">Projected Agency Commission</div>
          <div className="mt-2 font-display text-2xl sm:text-3xl font-extrabold text-[#5B21B6] tabular-nums dark:text-violet-400">
            {formatNaira(projectedCommission)}
          </div>
          <div className="mt-1 text-xs text-slate-500 dark:text-slate-400">Protected by SMART ASSETZ escrow</div>
        </div>
        <div className="rounded-2xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900">
          <div className="text-xs font-medium text-slate-500 dark:text-slate-400">Scheduled Inspections</div>
          <div className="mt-2 font-display text-3xl font-extrabold text-slate-900 tabular-nums dark:text-white">
            {scopedInspections.filter((i) => i.status === 'Scheduled').length}
          </div>
          <div className="mt-1 text-xs text-[#059669]">Verified field escort assigned</div>
        </div>
      </section>

      <div className="grid gap-6 lg:grid-cols-12">
        {/* Register New Client Lead */}
        <section className="rounded-2xl border border-slate-200 bg-white p-5 sm:p-6 lg:col-span-4 dark:border-slate-800 dark:bg-slate-900">
          <div className="flex items-center gap-2">
            <Briefcase className="h-4 w-4 text-[#5B21B6] dark:text-violet-400" />
            <h2 className="font-display text-lg font-bold text-slate-900 dark:text-white">
              Register Client Mandate
            </h2>
          </div>
          <form onSubmit={handleAddLead} className="mt-4 space-y-3">
            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-700 dark:text-slate-300">
                Client Full Name
              </label>
              <input
                type="text"
                required
                value={clientName}
                onChange={(e) => setClientName(e.target.value)}
                placeholder="e.g., Chief Adewale Thomas"
                className="h-11 w-full rounded-xl border border-slate-200 bg-white px-3 text-sm text-slate-900 dark:border-slate-700 dark:bg-slate-950 dark:text-white"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-700 dark:text-slate-300">
                Client Phone (WhatsApp)
              </label>
              <input
                type="tel"
                value={clientPhone}
                onChange={(e) => setClientPhone(e.target.value)}
                placeholder="+234 803..."
                className="h-11 w-full rounded-xl border border-slate-200 bg-white px-3 text-sm text-slate-900 dark:border-slate-700 dark:bg-slate-950 dark:text-white"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-700 dark:text-slate-300">
                Target Verified Listing
              </label>
              <select
                value={effectiveListingId}
                onChange={(e) => setListingId(e.target.value)}
                className="h-11 w-full rounded-xl border border-slate-200 bg-white px-3 text-sm text-slate-900 dark:border-slate-700 dark:bg-slate-950 dark:text-white"
              >
                {listings.length === 0 ? (
                  <option value="">No verified listings available yet</option>
                ) : (
                  listings.map((l) => (
                    <option key={l.id} value={l.id}>
                      {l.title} ({l.location.city})
                    </option>
                  ))
                )}
              </select>
            </div>
            <div className="grid gap-3 sm:grid-cols-2">
              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-700 dark:text-slate-300">
                  Deal Type
                </label>
                <select
                  value={dealType}
                  onChange={(e) => setDealType(e.target.value as AgentPipelineLead['dealType'])}
                  className="h-11 w-full rounded-xl border border-slate-200 bg-white px-3 text-sm text-slate-900 dark:border-slate-700 dark:bg-slate-950 dark:text-white"
                >
                  <option value="Property Sale">Property Sale (5%)</option>
                  <option value="Land Acquisition">Land Acquisition (5%)</option>
                  <option value="Annual Lease">Annual Lease (10%)</option>
                  <option value="Hostel Bulk">Hostel Bulk (5%)</option>
                </select>
              </div>
              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-700 dark:text-slate-300">
                  Deal Value (₦)
                </label>
                <input
                  type="number"
                  min={100000}
                  value={dealValue}
                  onChange={(e) => setDealValue(e.target.value)}
                  className="h-11 w-full rounded-xl border border-slate-200 bg-white px-3 font-mono text-sm tabular-nums text-slate-900 dark:border-slate-700 dark:bg-slate-950 dark:text-white"
                />
              </div>
            </div>
            <button
              type="submit"
              disabled={listings.length === 0}
              className="flex min-h-[44px] w-full items-center justify-center rounded-xl bg-[#5B21B6] px-4 text-sm font-semibold text-white hover:bg-[#7C3AED] disabled:opacity-50"
            >
              Add Client to Pipeline
            </button>
          </form>
        </section>

        {/* Client Pipeline Board */}
        <section className="rounded-2xl border border-slate-200 bg-white p-5 sm:p-6 lg:col-span-8 dark:border-slate-800 dark:bg-slate-900">
          <h2 className="font-display text-lg font-bold text-slate-900 dark:text-white">
            Active Client Closing Pipeline
          </h2>
          <div className="mt-4 divide-y divide-slate-100 dark:divide-slate-800">
            {agentLeads.length === 0 ? (
              <p className="py-6 text-xs text-slate-500 dark:text-slate-400">
                No client mandates logged yet. Use Register Client Mandate to track viewings, negotiations, and commission splits.
              </p>
            ) : (
              agentLeads.map((lead) => {
                const fee = Math.round((lead.dealValue * lead.commissionPct) / 100);
                return (
                  <div
                    key={lead.id}
                    className="flex flex-col justify-between gap-3 py-4 sm:flex-row sm:items-center"
                  >
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500 dark:text-slate-400">
                        <span className="font-semibold text-[#5B21B6] dark:text-violet-400">
                          {lead.dealType}
                        </span>
                        <span aria-hidden="true">·</span>
                        <span>{lead.city}</span>
                        <span aria-hidden="true">·</span>
                        <span className="font-mono font-semibold text-[#059669] tabular-nums">
                          {lead.commissionPct}% Fee ({formatNaira(fee)})
                        </span>
                      </div>
                      <div className="mt-1 text-sm font-bold text-slate-900 dark:text-white">
                        {lead.clientName} <span className="text-xs font-normal text-slate-500">({lead.clientPhone})</span>
                      </div>
                      <div className="truncate text-xs text-slate-600 dark:text-slate-400">
                        {lead.listingTitle} · Value {formatNaira(lead.dealValue)}
                      </div>
                    </div>

                    <select
                      aria-label={`Pipeline stage for ${lead.clientName}`}
                      value={lead.stage}
                      onChange={(e) =>
                        advanceAgentLeadStage(lead.id, e.target.value as AgentPipelineLead['stage'])
                      }
                      className="h-10 rounded-xl border border-slate-200 bg-slate-50 px-3 text-xs font-semibold text-slate-800 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100 shrink-0"
                    >
                      <option value="Inspection Scheduled">Inspection Scheduled</option>
                      <option value="Offer / Negotiation">Offer / Negotiation</option>
                      <option value="Escrow / Closing">Escrow / Closing</option>
                      <option value="Settled">Settled</option>
                    </select>
                  </div>
                );
              })
            )}
          </div>

          {/* Field Viewing Schedule */}
          <div className="mt-6 border-t border-slate-100 pt-5 dark:border-slate-800">
            <h3 className="flex items-center gap-2 text-sm font-bold text-slate-900 dark:text-white">
              <Calendar className="h-4 w-4 text-[#5B21B6] dark:text-violet-400" />
              Upcoming Client Viewings ({scopedInspections.length})
            </h3>
            <div className="mt-3 divide-y divide-slate-100 dark:divide-slate-800">
              {scopedInspections.length === 0 ? (
                <p className="py-4 text-xs text-slate-500 dark:text-slate-400">
                  No scheduled client inspections on your portfolio yet.
                </p>
              ) : (
                scopedInspections.map((insp) => (
                  <div
                    key={insp.id}
                    className="flex flex-col justify-between gap-2 py-3 sm:flex-row sm:items-center"
                  >
                    <div className="min-w-0">
                      <div className="truncate text-xs font-bold text-slate-900 dark:text-white">
                        {insp.listingTitle}
                      </div>
                      <div className="text-xs text-slate-500 dark:text-slate-400">
                        {insp.visitorName} · {insp.preferredDate} at {insp.preferredTime} WAT
                      </div>
                    </div>
                    <div className="flex items-center gap-2 shrink-0">
                      <button
                        type="button"
                        onClick={() => updateInspectionStatus(insp.id, 'Completed')}
                        className="rounded-lg border border-slate-200 px-2.5 py-1 text-xs font-semibold text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-200"
                      >
                        Complete
                      </button>
                      <span className="text-xs font-semibold text-[#059669]">{insp.status}</span>
                    </div>
                  </div>
                ))
              )}
            </div>
          </div>
        </section>
      </div>
      </div>
    </PartnerAccessGate>
  );
};

/* ============================================================================
 * 4. SELLER PORTAL (/seller-portal)
 * ============================================================================ */
export const SellerPortalPage: React.FC = () => {
  const {
    user,
    activePartner,
    listings,
    offers,
    respondToOffer,
    addLandDocument,
    openCreateListingModal,
  } = useMarketplace();

  const isAdmin = user.role === 'ADMIN';

  const saleListings = useMemo(
    () =>
      listings.filter(
        (l) =>
          isListingOwnedByUser(l, user.id, activePartner.id, isAdmin) &&
          (l.sector === 'land' ||
            (l.sector === 'properties' && l.propertyDetails?.transactionMode === 'buy'))
      ),
    [listings, user.id, activePartner.id, isAdmin]
  );

  const ownedSaleIds = useMemo(() => new Set(saleListings.map((l) => l.id)), [saleListings]);
  const ownedLandListings = useMemo(
    () => saleListings.filter((l) => l.sector === 'land'),
    [saleListings]
  );
  const scopedOffers = useMemo(
    () =>
      isAdmin
        ? offers
        : offers.filter((o) => o.hostId === user.id || ownedSaleIds.has(o.listingId)),
    [isAdmin, offers, user.id, ownedSaleIds]
  );

  const [selectedLandId, setSelectedLandId] = useState(
    ownedLandListings[0]?.id || ''
  );
  const [docType, setDocType] = useState<TitleDocument>('C of O');
  const [fileName, setFileName] = useState('');
  const [refCode, setRefCode] = useState('');
  const [counterInputs, setCounterInputs] = useState<Record<string, string>>({});
  const [editingListing, setEditingListing] = useState<Listing | null>(null);

  const handleUploadDeed = (e: React.FormEvent) => {
    e.preventDefault();
    const targetId = selectedLandId || ownedLandListings[0]?.id;
    if (!targetId || !fileName.trim()) return;
    addLandDocument(
      targetId,
      docType,
      fileName.trim(),
      refCode.trim() || `TITLE-${Date.now().toString().slice(-5)}`
    );
    setFileName('');
    setRefCode('');
  };

  return (
    <PartnerAccessGate
      portalName="Seller Portal"
      portalSummary="Manage outright land and property disposals, negotiate buyer acquisition offers, and verify deeds."
    >
      <div className="mx-auto max-w-7xl space-y-6 px-4 py-6 sm:px-6">
      <div className="flex flex-col justify-between gap-4 border-b border-slate-200 pb-5 sm:flex-row sm:items-end dark:border-slate-800">
        <div>
          <p className="text-xs font-semibold text-[#5B21B6] dark:text-violet-400">
            SELLER PORTAL · LAND & HOME DISPOSALS
          </p>
          <h1 className="mt-1 font-display text-2xl font-extrabold tracking-tight text-slate-900 sm:text-3xl dark:text-white">
            Asset Seller & Title Escrow Hub
          </h1>
          <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">
            Manage outright land/home listings, negotiate buyer offers, and verify deeds for instant trust.
          </p>
        </div>

        <div className="flex flex-wrap gap-2 shrink-0">
          <button
            type="button"
            onClick={() => openCreateListingModal('land')}
            className="inline-flex min-h-[44px] items-center gap-2 rounded-xl bg-[#5B21B6] px-4 text-xs font-semibold text-white hover:bg-[#7C3AED] whitespace-nowrap"
          >
            <Plus className="h-4 w-4" />
            <span>Sell Land</span>
          </button>
          <button
            type="button"
            onClick={() => openCreateListingModal('properties')}
            className="inline-flex min-h-[44px] items-center gap-2 rounded-xl border border-slate-200 bg-white px-4 text-xs font-semibold text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200 whitespace-nowrap"
          >
            <Plus className="h-4 w-4" />
            <span>Sell House</span>
          </button>
        </div>
      </div>

      {/* Buyer Acquisition Offers Inbox */}
      <section className="rounded-2xl border border-slate-200 bg-white p-5 sm:p-6 dark:border-slate-800 dark:bg-slate-900">
        <h2 className="font-display text-lg font-bold text-slate-900 dark:text-white">
          Incoming Buyer Offers ({scopedOffers.length})
        </h2>
        <div className="mt-4 divide-y divide-slate-100 dark:divide-slate-800">
          {scopedOffers.length === 0 ? (
            <p className="py-5 text-xs text-slate-500 dark:text-slate-400">
              No buyer offers received on your sale listings yet.
            </p>
          ) : (
            scopedOffers.map((offer) => (
              <div key={offer.id} className="flex flex-col justify-between gap-4 py-4 lg:flex-row lg:items-center">
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500 dark:text-slate-400">
                    <span className="font-semibold text-[#5B21B6] dark:text-violet-400">
                      {offer.paymentTerms}
                    </span>
                    <span aria-hidden="true">·</span>
                    <span className="font-mono">{offer.createdAt}</span>
                    <span aria-hidden="true">·</span>
                    <span
                      className={`font-semibold ${
                        offer.status === 'Accepted'
                          ? 'text-[#059669]'
                          : offer.status === 'Declined'
                          ? 'text-red-600'
                          : 'text-amber-600 dark:text-amber-400'
                      }`}
                    >
                      {offer.status}
                    </span>
                  </div>
                  <div className="mt-1 text-sm font-bold text-slate-900 dark:text-white">
                    {offer.listingTitle}
                  </div>
                  <div className="mt-0.5 text-xs text-slate-600 tabular-nums dark:text-slate-300">
                    Buyer: {offer.buyerName} ({offer.buyerPhone}) · Offered{' '}
                    <span className="font-mono font-bold text-slate-900 dark:text-white">
                      {formatNaira(offer.offeredAmount)}
                    </span>{' '}
                    vs Asking {formatNaira(offer.askingAmount)}
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-2 shrink-0">
                  <input
                    type="number"
                    placeholder="Counter ₦"
                    value={counterInputs[offer.id] ?? ''}
                    onChange={(e) =>
                      setCounterInputs((prev) => ({ ...prev, [offer.id]: e.target.value }))
                    }
                    className="h-10 w-32 rounded-xl border border-slate-200 bg-white px-3 font-mono text-xs tabular-nums dark:border-slate-700 dark:bg-slate-950 dark:text-white"
                  />
                  <button
                    type="button"
                    onClick={() => respondToOffer(offer.id, 'Accepted')}
                    className="min-h-[40px] rounded-xl bg-[#059669] px-3 py-2 text-xs font-semibold text-white hover:bg-emerald-700 whitespace-nowrap"
                  >
                    Accept
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      respondToOffer(
                        offer.id,
                        'Countered',
                        Number(counterInputs[offer.id]) || Math.round((offer.offeredAmount + offer.askingAmount) / 2)
                      )
                    }
                    className="min-h-[40px] rounded-xl border border-slate-200 px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-200 whitespace-nowrap"
                  >
                    Counter
                  </button>
                  <button
                    type="button"
                    onClick={() => respondToOffer(offer.id, 'Declined')}
                    className="min-h-[40px] rounded-xl border border-red-200 px-3 py-2 text-xs font-semibold text-red-600 hover:bg-red-50 dark:border-red-900/50 dark:hover:bg-red-950/30 whitespace-nowrap"
                  >
                    Decline
                  </button>
                </div>
              </div>
            ))
          )}
        </div>
      </section>

      {/* Sale Inventory + Title Document Submission */}
      <div className="grid gap-6 lg:grid-cols-12">
        <section className="rounded-2xl border border-slate-200 bg-white p-5 sm:p-6 lg:col-span-7 dark:border-slate-800 dark:bg-slate-900">
          <h2 className="font-display text-lg font-bold text-slate-900 dark:text-white">
            Your Sale Portfolio ({saleListings.length})
          </h2>
          <div className="mt-4 divide-y divide-slate-100 dark:divide-slate-800">
            {saleListings.length === 0 ? (
              <div className="py-6 text-center space-y-3">
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  You have no land or outright house disposals uploaded yet.
                </p>
                <button
                  type="button"
                  onClick={() => openCreateListingModal('land')}
                  className="inline-flex items-center gap-1.5 rounded-xl bg-[#5B21B6] px-4 py-2 text-xs font-semibold text-white hover:bg-[#7C3AED]"
                >
                  <Plus className="h-3.5 w-3.5" />
                  <span>Upload Land or House</span>
                </button>
              </div>
            ) : (
              saleListings.map((item) => (
                <div key={item.id} className="flex flex-col justify-between gap-2 py-3.5 sm:flex-row sm:items-center">
                  <div className="min-w-0">
                    <div className="truncate text-sm font-bold text-slate-900 dark:text-white">
                      {item.title}
                    </div>
                    <div className="mt-0.5 text-xs text-slate-500 tabular-nums dark:text-slate-400">
                      {item.location.city} · {formatNaira(item.price)} {item.priceUnit}
                    </div>
                  </div>
                  <div className="flex items-center gap-2 shrink-0">
                    <VerificationBadge status={item.verificationStatus} />
                    <button
                      type="button"
                      onClick={() => setEditingListing(item)}
                      className="inline-flex items-center gap-1 rounded-xl border border-slate-200 px-2.5 py-1 text-xs font-semibold text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-200"
                    >
                      <Pencil className="h-3 w-3" />
                      <span>Edit</span>
                    </button>
                  </div>
                </div>
              ))
            )}
          </div>
        </section>

        <section className="rounded-2xl border border-slate-200 bg-white p-5 sm:p-6 lg:col-span-5 dark:border-slate-800 dark:bg-slate-900">
          <div className="flex items-center gap-2">
            <FileText className="h-4 w-4 text-[#5B21B6] dark:text-violet-400" />
            <h2 className="font-display text-lg font-bold text-slate-900 dark:text-white">
              Submit Title Document for Verification
            </h2>
          </div>
          <form onSubmit={handleUploadDeed} className="mt-4 space-y-3">
            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-700 dark:text-slate-300">
                Land Asset
              </label>
              <select
                value={selectedLandId || ownedLandListings[0]?.id || ''}
                onChange={(e) => setSelectedLandId(e.target.value)}
                disabled={ownedLandListings.length === 0}
                className="h-11 w-full rounded-xl border border-slate-200 bg-white px-3 text-sm text-slate-900 disabled:opacity-60 dark:border-slate-700 dark:bg-slate-950 dark:text-white"
              >
                {ownedLandListings.length === 0 ? (
                  <option value="">Upload a Land parcel first</option>
                ) : (
                  ownedLandListings.map((l) => (
                    <option key={l.id} value={l.id}>
                      {l.title}
                    </option>
                  ))
                )}
              </select>
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-700 dark:text-slate-300">
                Title Document Type
              </label>
              <select
                value={docType}
                onChange={(e) => setDocType(e.target.value as TitleDocument)}
                className="h-11 w-full rounded-xl border border-slate-200 bg-white px-3 text-sm text-slate-900 dark:border-slate-700 dark:bg-slate-950 dark:text-white"
              >
                <option value="C of O">Certificate of Occupancy (C of O)</option>
                <option value="Survey Plan">Registered Survey Plan</option>
                <option value="Deed of Assignment">Deed of Assignment</option>
                <option value="Gazette">Excision / Gazette</option>
                <option value="Governor Consent">Governor Consent</option>
              </select>
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-700 dark:text-slate-300">
                Document File Name
              </label>
              <input
                type="text"
                required
                value={fileName}
                onChange={(e) => setFileName(e.target.value)}
                placeholder="e.g., Tanke_Plot44_CofO_Scan.pdf"
                className="h-11 w-full rounded-xl border border-slate-200 bg-white px-3 text-sm text-slate-900 dark:border-slate-700 dark:bg-slate-950 dark:text-white"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-700 dark:text-slate-300">
                Registry / Survey Reference
              </label>
              <input
                type="text"
                value={refCode}
                onChange={(e) => setRefCode(e.target.value)}
                placeholder="e.g., KW/GIS/2026/0912"
                className="h-11 w-full rounded-xl border border-slate-200 bg-white px-3 font-mono text-sm text-slate-900 dark:border-slate-700 dark:bg-slate-950 dark:text-white"
              />
            </div>
            <button
              type="submit"
              className="flex min-h-[44px] w-full items-center justify-center rounded-xl bg-[#5B21B6] px-4 text-sm font-semibold text-white hover:bg-[#7C3AED]"
            >
              Submit to AYSMART Legal Desk
            </button>
          </form>
        </section>
      </div>

      <ListingImageUploader
        sectors={['land', 'properties']}
        title="Seller Asset Photo Upload & Admin Pre-Live Check"
        description="Upload site photos for your Land & Property sale listings. Every image is verified by AYSMART Admin before going live."
      />
      <EditListingModal listing={editingListing} onClose={() => setEditingListing(null)} />
      </div>
    </PartnerAccessGate>
  );
};

/* ============================================================================
 * 5. STUDENTS PORTAL (/student-portal)
 * ============================================================================ */
export const StudentPortalPage: React.FC = () => {
  const {
    listings,
    bookings,
    addBooking,
    adjustHostelRooms,
    openChatForListing,
    activePartner,
    user,
    openAuthModal,
    showToast,
    navigate,
  } = useMarketplace();

  const [institutionFilter, setInstitutionFilter] = useState<InstitutionName | 'All'>('All');
  const [genderFilter, setGenderFilter] = useState<GenderPolicy | 'All'>('All');
  const [inspectHostel, setInspectHostel] = useState<Listing | null>(null);

  const campusHostels = useMemo(
    () =>
      listings.filter((l) => {
        if (l.sector !== 'hostels' || !l.hostelDetails) return false;
        const canSee =
          isListingApprovedPublic(l) ||
          isListingOwnedByUser(l, user.id, activePartner.id, user.role === 'ADMIN');
        if (!canSee) return false;
        if (institutionFilter !== 'All' && l.hostelDetails.institution !== institutionFilter) {
          return false;
        }
        if (genderFilter !== 'All' && l.hostelDetails.genderPolicy !== genderFilter) {
          return false;
        }
        return true;
      }),
    [listings, institutionFilter, genderFilter, user.id, user.role, activePartner.id]
  );

  const studentBookings = useMemo(
    () =>
      bookings.filter(
        (b) =>
          b.sector === 'hostels' &&
          (user.role === 'ADMIN' ||
            b.ownerId === user.id ||
            b.guestUid === user.id ||
            (user.email && b.guestEmail?.toLowerCase() === user.email.toLowerCase()))
      ),
    [bookings, user.role, user.id, user.email]
  );

  const handleReserveHostel = (hostel: Listing) => {
    if (!user.isAuthenticated) {
      showToast('Sign in or create a Student account before reserving a hostel room.', 'info');
      openAuthModal();
      return;
    }
    if (!hostel.hostelDetails || hostel.hostelDetails.availableRooms <= 0) {
      showToast('No vacant rooms left in this hostel.', 'error');
      return;
    }
    addBooking({
      id: `bk-${Date.now()}`,
      reference: generateBookingReference('hostels'),
      ownerId: user.id,
      guestUid: user.id,
      guestEmail: user.email || undefined,
      hostId: hostel.ownerId || hostel.partner.id,
      listingId: hostel.id,
      listingTitle: hostel.title,
      sector: 'hostels',
      city: hostel.location.city,
      guestName: user.fullName || user.name || 'Student Applicant',
      guestPhone: user.phone || '+234 800 000 0000',
      roomSummary: `${hostel.hostelDetails.roomCategory} · ${hostel.hostelDetails.academicSessionNote}`,
      totalAmount: hostel.price,
      paymentProvider: 'Paystack',
      status: 'Pending Inspection',
      approvalStatus: 'Pending Approval',
      createdAt: new Date().toISOString().slice(0, 10),
    });
    adjustHostelRooms(hostel.id, -1);
    showToast(`Reserved room slot at ${hostel.title}. Caretaker & Hostel Manager notified!`);
  };

  return (
    <div className="mx-auto max-w-7xl space-y-6 px-4 py-6 sm:px-6">
      <div className="flex flex-col justify-between gap-4 border-b border-slate-200 pb-5 sm:flex-row sm:items-end dark:border-slate-800">
        <div>
          <p className="text-xs font-semibold text-[#5B21B6] dark:text-violet-400">
            STUDENTS PORTAL · CAMPUS HOSTELS & SESSION ACCOMMODATION
          </p>
          <h1 className="mt-1 font-display text-2xl font-extrabold tracking-tight text-slate-900 sm:text-3xl dark:text-white">
            Student Housing & Campus Lodge Hub
          </h1>
          <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">
            Compare verified hostels near KWASU Malete, Unilorin, UI, UNIOSUN, UNILAG & UniAbuja.
          </p>
        </div>

        <button
          type="button"
          onClick={() => navigate('/hostels')}
          className="inline-flex min-h-[44px] items-center justify-center gap-2 rounded-xl bg-[#5B21B6] px-4 text-xs font-semibold text-white hover:bg-[#7C3AED] whitespace-nowrap shrink-0"
        >
          <GraduationCap className="h-4 w-4" />
          <span>Full Campus Map View</span>
        </button>
      </div>

      {/* Filters */}
      <div className="flex flex-col gap-3 rounded-2xl border border-slate-200 bg-white p-4 sm:flex-row sm:items-center sm:justify-between dark:border-slate-800 dark:bg-slate-900">
        <div className="flex flex-wrap items-center gap-2">
          <select
            aria-label="Filter by campus institution"
            value={institutionFilter}
            onChange={(e) => setInstitutionFilter(e.target.value as InstitutionName | 'All')}
            className="h-10 rounded-xl border border-slate-200 bg-slate-50 px-3 text-xs font-semibold text-slate-800 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
          >
            <option value="All">All Universities</option>
            <option value="KWASU Malete">KWASU Malete</option>
            <option value="University of Ilorin">University of Ilorin</option>
            <option value="University of Ibadan">University of Ibadan</option>
            <option value="Osun State University">Osun State University</option>
            <option value="UNILAG">UNILAG</option>
            <option value="University of Abuja">University of Abuja</option>
          </select>

          <select
            aria-label="Filter by gender policy"
            value={genderFilter}
            onChange={(e) => setGenderFilter(e.target.value as GenderPolicy | 'All')}
            className="h-10 rounded-xl border border-slate-200 bg-slate-50 px-3 text-xs font-semibold text-slate-800 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
          >
            <option value="All">All Policies</option>
            <option value="Female-Only">Female-Only</option>
            <option value="Male-Only">Male-Only</option>
            <option value="Mixed">Mixed</option>
          </select>
        </div>

        <span className="text-xs font-medium text-slate-500 tabular-nums dark:text-slate-400">
          {campusHostels.length} verified campus hostels available
        </span>
      </div>

      {/* Hostel Cards Grid */}
      <section className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {campusHostels.map((hostel) => {
          const hd = hostel.hostelDetails!;
          const whatsappHref = buildWhatsAppUrl(
            hostel.partner.whatsapp || hostel.partner.phone,
            `Hello ${hostel.partner.name}, I am interested in reserving a room at "${hostel.title}" (${hd.institution}) listed on SMART ASSETZ.`
          );
          return (
            <div
              key={hostel.id}
              className="flex flex-col justify-between rounded-2xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900"
            >
              <div>
                <div className="flex items-center justify-between gap-2 text-xs">
                  <span className="font-semibold text-[#5B21B6] dark:text-violet-400">
                    {hd.institution}
                  </span>
                  <VerificationBadge status={hostel.verificationStatus} />
                </div>
                <h2 className="mt-1.5 font-display text-base font-bold text-slate-900 dark:text-white">
                  {hostel.title}
                </h2>
                <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                  {hd.roomCategory} · {hd.genderPolicy} · {hd.distanceKm} km from campus
                </p>
                <p className="mt-1 text-[11px] font-medium text-slate-600 dark:text-slate-300">
                  Host/Agent: {hostel.partner.company} ({hostel.partner.name})
                </p>

                <div className="mt-3 space-y-1.5 border-t border-slate-100 pt-3 text-xs tabular-nums dark:border-slate-800">
                  <div className="flex justify-between">
                    <span className="text-slate-500 dark:text-slate-400">Session Rent</span>
                    <span className="font-mono font-bold text-slate-900 dark:text-white">
                      {formatNaira(hostel.price)}
                    </span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-slate-500 dark:text-slate-400">Vacant Rooms</span>
                    <span className="font-mono font-bold text-[#059669]">
                      {hd.availableRooms} / {hd.totalRooms} left
                    </span>
                  </div>
                  <div className="text-[11px] text-slate-500 dark:text-slate-400">
                    Utilities: {hd.utilities.join(' · ')}
                  </div>
                </div>
              </div>

              <div className="mt-4 space-y-2">
                <div className="flex gap-2">
                  <button
                    type="button"
                    onClick={() => handleReserveHostel(hostel)}
                    disabled={hd.availableRooms === 0}
                    className="flex-1 min-h-[40px] rounded-xl bg-[#5B21B6] px-3 py-2 text-xs font-semibold text-white hover:bg-[#7C3AED] disabled:opacity-50 whitespace-nowrap"
                  >
                    {hd.availableRooms > 0 ? 'Reserve Room' : 'Fully Booked'}
                  </button>
                  <button
                    type="button"
                    onClick={() => setInspectHostel(hostel)}
                    className="min-h-[40px] rounded-xl border border-slate-200 px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-200 whitespace-nowrap"
                  >
                    Inspect
                  </button>
                  <button
                    type="button"
                    onClick={() => navigate(`/listing/${hostel.id}`)}
                    className="min-h-[40px] rounded-xl border border-slate-200 px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-200 whitespace-nowrap"
                  >
                    Details
                  </button>
                </div>

                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={() => void openChatForListing(hostel)}
                    className="inline-flex min-h-[36px] items-center justify-center gap-1.5 rounded-xl border border-violet-200 bg-violet-50/70 px-2.5 text-[11px] font-bold text-[#5B21B6] hover:bg-violet-100 dark:border-violet-800 dark:bg-violet-950/40 dark:text-violet-300"
                  >
                    <MessageSquare className="h-3.5 w-3.5" />
                    <span>Message Agent</span>
                  </button>
                  {whatsappHref ? (
                    <a
                      href={whatsappHref}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex min-h-[36px] items-center justify-center gap-1.5 rounded-xl bg-[#059669] px-2.5 text-[11px] font-bold text-white hover:bg-emerald-700"
                    >
                      <MessageCircle className="h-3.5 w-3.5" />
                      <span>WhatsApp Host</span>
                    </a>
                  ) : (
                    <button
                      type="button"
                      onClick={() => void openChatForListing(hostel)}
                      className="inline-flex min-h-[36px] items-center justify-center gap-1.5 rounded-xl bg-[#059669] px-2.5 text-[11px] font-bold text-white hover:bg-emerald-700"
                    >
                      <MessageCircle className="h-3.5 w-3.5" />
                      <span>Contact Caretaker</span>
                    </button>
                  )}
                </div>
              </div>
            </div>
          );
        })}
      </section>

      {/* My Hostel Reservations */}
      <section className="rounded-2xl border border-slate-200 bg-white p-5 sm:p-6 dark:border-slate-800 dark:bg-slate-900">
        <h2 className="font-display text-lg font-bold text-slate-900 dark:text-white">
          Student Room Reservations & Session Receipts ({studentBookings.length})
        </h2>
        <div className="mt-4 divide-y divide-slate-100 dark:divide-slate-800">
          {studentBookings.length === 0 ? (
            <p className="py-5 text-xs text-slate-500 dark:text-slate-400">
              {user.isAuthenticated
                ? 'You have no hostel room reservations yet. Click Reserve Room on any verified campus hostel above.'
                : 'Sign in as a Student to view your personal room reservations and receipts.'}
            </p>
          ) : (
            studentBookings.map((bk) => (
              <div key={bk.id} className="flex flex-col justify-between gap-2 py-3.5 sm:flex-row sm:items-center">
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500 dark:text-slate-400">
                    <span className="font-mono font-semibold text-[#5B21B6] dark:text-violet-400">
                      {bk.reference}
                    </span>
                    <span aria-hidden="true">·</span>
                    <span>{bk.city}</span>
                    <span aria-hidden="true">·</span>
                    <span className="font-semibold text-[#059669]">
                      {bk.approvalStatus || bk.status}
                    </span>
                  </div>
                  <div className="mt-1 text-sm font-bold text-slate-900 dark:text-white">
                    {bk.listingTitle}
                  </div>
                  <div className="text-xs text-slate-500 dark:text-slate-400">
                    {bk.guestName} · {bk.roomSummary}
                  </div>
                </div>
                <span className="font-mono text-sm font-bold text-slate-900 tabular-nums dark:text-white shrink-0">
                  {formatNaira(bk.totalAmount)}
                </span>
              </div>
            ))
          )}
        </div>
      </section>

      {inspectHostel && (
        <InspectionBookingModal
          listing={inspectHostel}
          isOpen={true}
          defaultMode="physical"
          onClose={() => setInspectHostel(null)}
        />
      )}
    </div>
  );
};
