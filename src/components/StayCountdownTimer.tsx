import React, { useEffect, useState } from 'react';
import { Clock, KeyRound, ShieldCheck } from 'lucide-react';
import { Booking } from '../types/marketplace';
import { formatStayDurationLabel } from '../utils/marketplace';

interface StayCountdownTimerProps {
  booking: Booking;
  compact?: boolean;
}

export const StayCountdownTimer: React.FC<StayCountdownTimerProps> = ({
  booking,
  compact = false,
}) => {
  const [nowMs, setNowMs] = useState(() => Date.now());

  const hasStarted = Boolean(booking.keyHandedOver && booking.stayCountdownStartedAt);

  useEffect(() => {
    if (!hasStarted) return;
    const id = window.setInterval(() => {
      setNowMs(Date.now());
    }, 1000);
    return () => window.clearInterval(id);
  }, [hasStarted]);

  if (booking.status === 'Cancelled' || booking.stayStatus === 'Cancelled') {
    return null;
  }

  if (booking.stayStatus === 'Checked Out') {
    if (compact) {
      return (
        <span className="inline-flex items-center gap-1 rounded-lg bg-slate-100 px-2 py-0.5 text-[11px] font-semibold text-slate-600 dark:bg-slate-800 dark:text-slate-300">
          <ShieldCheck className="h-3 w-3 text-[#059669]" />
          Checked Out
        </span>
      );
    }
    return (
      <div className="mt-3 flex items-center gap-2 rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs font-semibold text-slate-600 dark:border-slate-800 dark:bg-slate-950 dark:text-slate-300">
        <ShieldCheck className="h-4 w-4 text-[#059669]" />
        <span>Stay Completed · Checked Out</span>
      </div>
    );
  }

  if (!hasStarted) {
    if (compact) {
      return (
        <span className="inline-flex items-center gap-1 rounded-lg bg-amber-50 px-2 py-0.5 text-[11px] font-semibold text-amber-700 dark:bg-amber-950/40 dark:text-amber-300">
          <KeyRound className="h-3 w-3" />
          Awaiting Key Handover
        </span>
      );
    }
    return (
      <div className="mt-3 rounded-xl border border-amber-200 bg-amber-50/70 px-3 py-2.5 text-xs dark:border-amber-900/50 dark:bg-amber-950/20">
        <div className="flex items-center gap-2 font-bold text-amber-800 dark:text-amber-300">
          <KeyRound className="h-3.5 w-3.5 shrink-0" />
          <span>Paid — Waiting for Key Handover to Start Timer</span>
        </div>
        <p className="mt-0.5 text-[11px] text-amber-700/90 dark:text-amber-200/80">
          Your stay duration countdown ({booking.durationUnit && booking.durationCount ? formatStayDurationLabel(booking.durationUnit, booking.durationCount) : booking.roomSummary || 'Booked stay'}) activates the moment the property host or platform team hands over your keys.
        </p>
      </div>
    );
  }

  const startedMs = new Date(booking.stayCountdownStartedAt!).getTime();
  const fallbackEndMs = booking.checkOut
    ? new Date(`${booking.checkOut}T12:00:00Z`).getTime()
    : startedMs + 24 * 60 * 60 * 1000;
  const endsMs = booking.stayEndsAt ? new Date(booking.stayEndsAt).getTime() : fallbackEndMs;
  const totalMs = Math.max(1000, endsMs - startedMs);
  const remainingMs = Math.max(0, endsMs - nowMs);
  const elapsedPct = Math.min(100, Math.max(0, Math.round(((nowMs - startedMs) / totalMs) * 100)));

  const totalSeconds = Math.floor(remainingMs / 1000);
  const days = Math.floor(totalSeconds / 86400);
  const hours = Math.floor((totalSeconds % 86400) / 3600);
  const mins = Math.floor((totalSeconds % 3600) / 60);
  const secs = totalSeconds % 60;

  if (compact) {
    return (
      <span className="inline-flex items-center gap-1 rounded-lg border border-emerald-200 bg-emerald-50 px-2.5 py-0.5 font-mono text-[11px] font-bold text-[#059669] tabular-nums dark:border-emerald-900/50 dark:bg-emerald-950/30 dark:text-emerald-400 whitespace-nowrap">
        <Clock className="h-3 w-3 shrink-0" />
        {remainingMs === 0
          ? 'Stay Time Elapsed'
          : `${days}d ${String(hours).padStart(2, '0')}h ${String(mins).padStart(2, '0')}m left`}
      </span>
    );
  }

  return (
    <div className="mt-3 rounded-xl border border-emerald-200 bg-emerald-50/60 p-3 text-xs dark:border-emerald-900/50 dark:bg-emerald-950/20">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-1.5 font-bold text-[#059669]">
          <Clock className="h-3.5 w-3.5 shrink-0" />
          <span>{remainingMs === 0 ? 'Stay Time Elapsed — Ready for Check-Out' : 'Live Stay Countdown Active'}</span>
        </div>
        <span className="font-mono text-[10px] font-semibold text-slate-600 dark:text-slate-300">
          Key handed over · {new Date(booking.keyHandedOverAt || booking.stayCountdownStartedAt!).toLocaleDateString('en-NG')}
        </span>
      </div>

      <div className="mt-2 grid grid-cols-4 gap-1.5 text-center tabular-nums">
        {[
          { label: 'Days', value: days },
          { label: 'Hours', value: hours },
          { label: 'Mins', value: mins },
          { label: 'Secs', value: secs },
        ].map((unit) => (
          <div
            key={unit.label}
            className="rounded-lg border border-emerald-200/80 bg-white px-2 py-1.5 dark:border-emerald-800/60 dark:bg-slate-900"
          >
            <div className="font-mono text-sm sm:text-base font-extrabold text-slate-900 dark:text-white">
              {String(unit.value).padStart(2, '0')}
            </div>
            <div className="text-[10px] font-semibold uppercase tracking-wide text-slate-500 dark:text-slate-400">
              {unit.label}
            </div>
          </div>
        ))}
      </div>

      <div className="mt-2 h-1.5 w-full overflow-hidden rounded-full bg-emerald-100 dark:bg-emerald-950">
        <div
          className="h-full rounded-full bg-[#059669] transition-all duration-1000"
          style={{ width: `${elapsedPct}%` }}
        />
      </div>
    </div>
  );
};
