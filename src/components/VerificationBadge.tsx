import React from 'react';
import { AlertCircle, Clock, ShieldCheck } from 'lucide-react';
import { VerificationStatus } from '../types/marketplace';

interface VerificationBadgeProps {
  status: VerificationStatus;
}

export const VerificationBadge: React.FC<VerificationBadgeProps> = ({ status }) => {
  if (status === 'verified') {
    return (
      <span className="inline-flex items-center gap-1 rounded-md bg-emerald-50 px-2 py-0.5 text-xs font-semibold text-[#059669] dark:bg-emerald-950/50 dark:text-emerald-400 whitespace-nowrap shrink-0">
        <ShieldCheck className="h-3.5 w-3.5 shrink-0" />
        <span>Verified</span>
      </span>
    );
  }
  if (status === 'pending') {
    return (
      <span className="inline-flex items-center gap-1 rounded-md bg-amber-50 px-2 py-0.5 text-xs font-semibold text-amber-700 dark:bg-amber-950/50 dark:text-amber-400 whitespace-nowrap shrink-0">
        <Clock className="h-3.5 w-3.5 shrink-0" />
        <span>Pending Review</span>
      </span>
    );
  }
  return (
    <span className="inline-flex items-center gap-1 rounded-md bg-slate-100 px-2 py-0.5 text-xs font-semibold text-slate-600 dark:bg-slate-800 dark:text-slate-300 whitespace-nowrap shrink-0">
      <AlertCircle className="h-3.5 w-3.5 shrink-0" />
      <span>Unverified</span>
    </span>
  );
};
