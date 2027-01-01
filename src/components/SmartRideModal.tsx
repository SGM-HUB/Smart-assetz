import React, { useMemo, useState } from 'react';
import {
  ArrowRight,
  Calendar,
  CarFront,
  CheckCircle2,
  Clock,
  ExternalLink,
  MapPin,
  MessageCircle,
  Phone,
  ShieldCheck,
  User,
  X,
} from 'lucide-react';
import { useMarketplace } from '../context/MarketplaceContext';
import { useCompanyConfig } from '../config/company';
import { CityName, SmartRideBooking, SmartRideVehicleClass } from '../types/marketplace';
import { buildWhatsAppUrl } from '../utils/marketplace';

interface SmartRideModalProps {
  isOpen: boolean;
  onClose: () => void;
}

const SMART_RIDE_BANNER_SRC = '/assets/aistudio/A500F4A4-FF84-4A8E-884D-6A0D29538C34_e064ba1a.jpeg';

const RIDE_CLASSES: {
  id: SmartRideVehicleClass;
  label: string;
  rateNaira: number;
  eta: string;
}[] = [
  {
    id: 'Economy Sedan',
    label: 'Economy Sedan',
    rateNaira: 12000,
    eta: '15–25 mins pickup',
  },
  {
    id: 'Executive SUV',
    label: 'Executive SUV',
    rateNaira: 28000,
    eta: '20 mins VIP transfer',
  },
  {
    id: 'Airport Shuttle',
    label: 'Airport Shuttle',
    rateNaira: 22000,
    eta: 'Terminal meet & greet',
  },
  {
    id: 'Campus Shuttle',
    label: 'Campus Shuttle',
    rateNaira: 6500,
    eta: 'Hostel & campus inspection',
  },
];

function sanitizeSmartRideBaseUrl(raw: string): string | null {
  const trimmed = raw.trim();
  if (!trimmed) return null;
  if (trimmed.startsWith('/')) return trimmed;
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol === 'https:' || (parsed.protocol === 'http:' && parsed.hostname === 'localhost')) {
      return parsed.toString();
    }
  } catch {
    return null;
  }
  return null;
}

export const SmartRideModal: React.FC<SmartRideModalProps> = ({ isOpen, onClose }) => {
  const {
    user,
    openAuthModal,
    showToast,
    formatPrice,
    listings,
    navigate,
    requestSmartRide,
  } = useMarketplace();
  const company = useCompanyConfig();

  const [city, setCity] = useState<CityName>('Lagos');
  const [pickupAddress, setPickupAddress] = useState('Murtala Muhammed Airport / City Hub');
  const [dropoffDestination, setDropoffDestination] = useState('');
  const [pickupDate, setPickupDate] = useState(() =>
    new Date(Date.now() + 86400000).toISOString().slice(0, 10)
  );
  const [pickupTime, setPickupTime] = useState('10:00');
  const [vehicleClass, setVehicleClass] = useState<SmartRideVehicleClass>('Economy Sedan');
  const [passengerName, setPassengerName] = useState(() => user.fullName || user.name || '');
  const [passengerPhone, setPassengerPhone] = useState(() => user.phone || '');
  const [notes, setNotes] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [confirmedRide, setConfirmedRide] = useState<SmartRideBooking | null>(null);

  const safeSmartRideBase = useMemo(
    () => sanitizeSmartRideBaseUrl(company.smartRideUrl || ''),
    [company.smartRideUrl]
  );

  if (!isOpen) return null;

  const chosenClass = RIDE_CLASSES.find((r) => r.id === vehicleClass) || RIDE_CLASSES[0];
  const sampleStops = listings.filter((l) => l.location.city === city).slice(0, 3);

  const buildOptionalRideLaunchUrl = (): string | null => {
    if (!safeSmartRideBase) return null;
    try {
      const origin =
        typeof window !== 'undefined' ? window.location.origin : 'https://app.aysmartinvestmentltd.com';
      const target = new URL(safeSmartRideBase, origin);
      target.searchParams.set('source', 'smart-assetz');
      target.searchParams.set('city', city);
      if (pickupAddress.trim()) target.searchParams.set('pickup', pickupAddress.trim());
      if (dropoffDestination.trim()) target.searchParams.set('destination', dropoffDestination.trim());
      target.searchParams.set('date', pickupDate);
      return target.toString();
    } catch {
      return null;
    }
  };

  const directLaunchUrl = buildOptionalRideLaunchUrl();

  const handleRequestRide = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user.isAuthenticated) {
      showToast('Sign in first so your Smart Ride booking syncs to your account.', 'info');
      openAuthModal();
      return;
    }
    if (!pickupAddress.trim() || !dropoffDestination.trim()) {
      showToast('Enter both pickup address and drop-off destination.', 'error');
      return;
    }

    setSubmitting(true);
    try {
      const ride = await requestSmartRide({
        city,
        pickupAddress,
        dropoffDestination,
        vehicleClass,
        pickupDate,
        pickupTime,
        passengerName: passengerName.trim() || user.fullName || user.name,
        passengerPhone: passengerPhone.trim() || user.phone || '+2348063844056',
        notes,
      });
      setConfirmedRide(ride);
    } catch (err) {
      showToast(
        err instanceof Error ? err.message : 'Unable to save Smart Ride request right now.',
        'error'
      );
    } finally {
      setSubmitting(false);
    }
  };

  const whatsappDispatchUrl = confirmedRide
    ? buildWhatsAppUrl(
        company.whatsappNumber || '2348063844056',
        `Hello SMART RIDE Dispatch, my pickup reference is ${confirmedRide.reference}. Class: ${confirmedRide.vehicleClass} in ${confirmedRide.city}. Pickup: ${confirmedRide.pickupAddress} → Drop-off: ${confirmedRide.dropoffDestination} on ${confirmedRide.pickupDate} at ${confirmedRide.pickupTime}.`
      )
    : undefined;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="smart-ride-modal-title"
      className="fixed inset-0 z-50 overflow-y-auto bg-slate-950/70 p-3 sm:p-4 backdrop-blur-xs"
    >
      <div className="flex min-h-full items-center justify-center py-4">
        <div className="relative w-full max-w-xl overflow-hidden rounded-2xl border border-slate-800 bg-[#0B0E14] text-white shadow-2xl">
          {/* Smart Ride Header Banner */}
          <div className="relative h-40 sm:h-44 w-full overflow-hidden">
            <img
              src={SMART_RIDE_BANNER_SRC}
              alt="AY SMART INVESTMENT LTD Smart Ride Executive Chauffeur"
              className="h-full w-full object-cover object-center"
            />
            <div className="absolute inset-0 bg-gradient-to-t from-[#0B0E14] via-[#0B0E14]/45 to-transparent" />
            <button
              type="button"
              onClick={onClose}
              aria-label="Close Smart Ride modal"
              className="absolute top-3 right-3 flex h-9 w-9 items-center justify-center rounded-full bg-black/60 text-white backdrop-blur-md hover:bg-[#5B21B6]"
            >
              <X className="h-4 w-4" />
            </button>
            <div className="absolute bottom-3 left-4 right-4 flex items-end justify-between gap-2">
              <div>
                <span className="inline-flex items-center gap-1 rounded-md bg-[#059669] px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider text-white">
                  <CarFront className="h-3 w-3" />
                  SMART ASSETZ &amp; RIDE
                </span>
                <h2 id="smart-ride-modal-title" className="mt-1 font-display text-lg sm:text-xl font-extrabold">
                  Inspection Escort &amp; Airport Transfers
                </h2>
              </div>
              {directLaunchUrl && (
                <a
                  href={directLaunchUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex shrink-0 items-center gap-1 rounded-full bg-[#F5A800] px-3 py-1.5 text-[11px] font-extrabold text-[#1A0533] hover:bg-[#FBBF24]"
                >
                  Ride App <ExternalLink className="h-3 w-3" />
                </a>
              )}
            </div>
          </div>

          <div className="p-4 sm:p-6">
            {confirmedRide ? (
              <div className="space-y-4 text-center py-2">
                <CheckCircle2 className="mx-auto h-12 w-12 text-[#10B981]" />
                <div>
                  <div className="text-[11px] font-semibold uppercase tracking-wider text-emerald-400">
                    Dispatch Request Confirmed
                  </div>
                  <div className="mt-1 font-mono text-2xl font-extrabold text-white">
                    {confirmedRide.reference}
                  </div>
                  <p className="mt-1 text-xs text-slate-300">
                    {confirmedRide.vehicleClass} in {confirmedRide.city} · {confirmedRide.pickupDate} at {confirmedRide.pickupTime}
                  </p>
                </div>

                <div className="rounded-xl border border-slate-800 bg-slate-900/70 p-3.5 text-left text-xs space-y-1.5">
                  <div className="flex justify-between gap-2">
                    <span className="text-slate-400">Pickup</span>
                    <span className="font-semibold text-white text-right">{confirmedRide.pickupAddress}</span>
                  </div>
                  <div className="flex justify-between gap-2">
                    <span className="text-slate-400">Drop-off</span>
                    <span className="font-semibold text-white text-right">{confirmedRide.dropoffDestination}</span>
                  </div>
                  <div className="flex justify-between gap-2">
                    <span className="text-slate-400">Est. Fare</span>
                    <span className="font-mono font-bold text-emerald-400 tabular-nums">
                      {formatPrice(confirmedRide.estimatedFareNaira)}
                    </span>
                  </div>
                </div>

                <div className="flex flex-col gap-2 sm:flex-row">
                  {whatsappDispatchUrl && (
                    <a
                      href={whatsappDispatchUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="flex min-h-[44px] flex-1 items-center justify-center gap-2 rounded-xl bg-[#059669] px-4 text-xs font-bold text-white hover:bg-emerald-700"
                    >
                      <MessageCircle className="h-4 w-4" />
                      Confirm Driver on WhatsApp
                    </a>
                  )}
                  <button
                    type="button"
                    onClick={() => {
                      setConfirmedRide(null);
                      onClose();
                      navigate('/account?tab=bookings');
                    }}
                    className="min-h-[44px] flex-1 rounded-xl border border-slate-700 px-4 text-xs font-bold text-white hover:bg-slate-800"
                  >
                    View in My Bookings
                  </button>
                </div>
              </div>
            ) : (
              <form onSubmit={handleRequestRide} className="space-y-3.5">
                <div className="grid grid-cols-2 gap-2">
                  {RIDE_CLASSES.map((opt) => {
                    const active = vehicleClass === opt.id;
                    return (
                      <button
                        key={opt.id}
                        type="button"
                        onClick={() => setVehicleClass(opt.id)}
                        className={`rounded-xl border p-2.5 text-left transition ${
                          active
                            ? 'border-[#10B981] bg-emerald-950/35'
                            : 'border-slate-800 bg-slate-900/70 hover:border-slate-700'
                        }`}
                      >
                        <div className="text-xs font-bold text-white">{opt.label}</div>
                        <div className="mt-0.5 font-mono text-sm font-extrabold text-emerald-400 tabular-nums">
                          {formatPrice(opt.rateNaira)}
                        </div>
                        <div className="mt-0.5 text-[10.5px] text-slate-400">{opt.eta}</div>
                      </button>
                    );
                  })}
                </div>

                <div className="grid gap-2.5 sm:grid-cols-3">
                  <div>
                    <label htmlFor="sr-city" className="mb-1 block text-[11px] font-semibold text-slate-300">
                      City Hub
                    </label>
                    <select
                      id="sr-city"
                      value={city}
                      onChange={(e) => setCity(e.target.value as CityName)}
                      className="h-10 w-full rounded-xl border border-slate-700 bg-slate-900 px-3 text-xs font-semibold text-white focus:border-emerald-500 focus:outline-none"
                    >
                      <option value="Lagos">Lagos</option>
                      <option value="Abuja">Abuja (FCT)</option>
                      <option value="Ilorin">Ilorin</option>
                      <option value="Ibadan">Ibadan</option>
                      <option value="Osogbo">Osogbo</option>
                    </select>
                  </div>
                  <div>
                    <label htmlFor="sr-date" className="mb-1 block text-[11px] font-semibold text-slate-300">
                      Pickup Date
                    </label>
                    <div className="relative">
                      <Calendar className="pointer-events-none absolute top-3 left-2.5 h-4 w-4 text-slate-400" />
                      <input
                        id="sr-date"
                        type="date"
                        required
                        value={pickupDate}
                        onChange={(e) => setPickupDate(e.target.value)}
                        className="h-10 w-full rounded-xl border border-slate-700 bg-slate-900 pl-8 pr-2.5 text-xs font-semibold text-white focus:border-emerald-500 focus:outline-none"
                      />
                    </div>
                  </div>
                  <div>
                    <label htmlFor="sr-time" className="mb-1 block text-[11px] font-semibold text-slate-300">
                      Pickup Time
                    </label>
                    <div className="relative">
                      <Clock className="pointer-events-none absolute top-3 left-2.5 h-4 w-4 text-slate-400" />
                      <input
                        id="sr-time"
                        type="time"
                        required
                        value={pickupTime}
                        onChange={(e) => setPickupTime(e.target.value)}
                        className="h-10 w-full rounded-xl border border-slate-700 bg-slate-900 pl-8 pr-2.5 text-xs font-semibold text-white focus:border-emerald-500 focus:outline-none"
                      />
                    </div>
                  </div>
                </div>

                <div>
                  <label htmlFor="sr-pickup" className="mb-1 block text-[11px] font-semibold text-slate-300">
                    Pickup Location / Hotel / Airport
                  </label>
                  <div className="relative">
                    <MapPin className="pointer-events-none absolute top-3 left-3 h-4 w-4 text-emerald-400" />
                    <input
                      id="sr-pickup"
                      type="text"
                      required
                      value={pickupAddress}
                      onChange={(e) => setPickupAddress(e.target.value)}
                      className="h-10 w-full rounded-xl border border-slate-700 bg-slate-900 pl-9 pr-3 text-xs text-white focus:border-emerald-500 focus:outline-none"
                    />
                  </div>
                </div>

                <div>
                  <label htmlFor="sr-dest" className="mb-1 block text-[11px] font-semibold text-slate-300">
                    Destination Property or Estate
                  </label>
                  <input
                    id="sr-dest"
                    type="text"
                    required
                    value={dropoffDestination}
                    onChange={(e) => setDropoffDestination(e.target.value)}
                    placeholder="e.g., Tanke Estate Plot, Lekki Phase 1 Shortlet..."
                    className="h-10 w-full rounded-xl border border-slate-700 bg-slate-900 px-3 text-xs text-white focus:border-emerald-500 focus:outline-none"
                  />
                  {sampleStops.length > 0 && (
                    <div className="mt-1.5 flex flex-wrap gap-1.5">
                      {sampleStops.map((stop) => (
                        <button
                          key={stop.id}
                          type="button"
                          onClick={() => setDropoffDestination(`${stop.title} (${stop.location.neighbourhood})`)}
                          className="rounded-lg border border-slate-700 bg-slate-800/80 px-2 py-1 text-[10px] font-medium text-slate-300 hover:border-emerald-500 hover:text-white"
                        >
                          {stop.location.neighbourhood}
                        </button>
                      ))}
                    </div>
                  )}
                </div>

                <div className="grid gap-2.5 sm:grid-cols-2">
                  <div>
                    <label htmlFor="sr-name" className="mb-1 block text-[11px] font-semibold text-slate-300">
                      Passenger Name
                    </label>
                    <div className="relative">
                      <User className="pointer-events-none absolute top-3 left-3 h-3.5 w-3.5 text-slate-400" />
                      <input
                        id="sr-name"
                        type="text"
                        value={passengerName}
                        onChange={(e) => setPassengerName(e.target.value)}
                        placeholder={user.fullName || 'Your full name'}
                        className="h-10 w-full rounded-xl border border-slate-700 bg-slate-900 pl-8 pr-3 text-xs text-white focus:border-emerald-500 focus:outline-none"
                      />
                    </div>
                  </div>
                  <div>
                    <label htmlFor="sr-phone" className="mb-1 block text-[11px] font-semibold text-slate-300">
                      Passenger Phone (WhatsApp)
                    </label>
                    <div className="relative">
                      <Phone className="pointer-events-none absolute top-3 left-3 h-3.5 w-3.5 text-slate-400" />
                      <input
                        id="sr-phone"
                        type="tel"
                        value={passengerPhone}
                        onChange={(e) => setPassengerPhone(e.target.value)}
                        placeholder={user.phone || '+234 80...'}
                        className="h-10 w-full rounded-xl border border-slate-700 bg-slate-900 pl-8 pr-3 text-xs text-white focus:border-emerald-500 focus:outline-none"
                      />
                    </div>
                  </div>
                </div>

                <div className="flex items-center justify-between gap-3 rounded-xl border border-slate-800 bg-slate-900/60 px-3 py-2 text-[11px] text-slate-300">
                  <span className="inline-flex items-center gap-1.5">
                    <ShieldCheck className="h-4 w-4 text-emerald-400 shrink-0" />
                    Vetted chauffeur pickup synced to your SMART ASSETZ account.
                  </span>
                </div>

                <div className="flex flex-col gap-2 sm:flex-row">
                  <button
                    type="submit"
                    disabled={submitting}
                    className="flex min-h-[44px] flex-1 items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-[#059669] to-[#5B21B6] px-4 text-xs font-bold text-white transition hover:brightness-110 disabled:opacity-60"
                  >
                    <CarFront className="h-4 w-4" />
                    <span>
                      {submitting
                        ? 'Booking Pickup...'
                        : `Request ${chosenClass.label} · ${formatPrice(chosenClass.rateNaira)}`}
                    </span>
                    <ArrowRight className="h-3.5 w-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      onClose();
                      navigate('/search?view=map');
                    }}
                    className="min-h-[44px] rounded-xl border border-slate-700 px-4 text-xs font-semibold text-slate-200 hover:bg-slate-800"
                  >
                    Map Audit
                  </button>
                </div>
              </form>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
