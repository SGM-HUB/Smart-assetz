import React from 'react';
import { ShieldCheck, User } from 'lucide-react';
import { useMarketplace } from '../context/MarketplaceContext';

interface AuthAccountButtonProps {
  /** Compact height for Consumer TopBar vs standard for PartnerHeader */
  size?: 'sm' | 'md';
  /** Optional custom click handler when already signed in (defaults to navigating to Profile) */
  onAuthenticatedClick?: () => void;
}

export function getUserInitials(name?: string): string {
  const clean = (name || '').trim();
  if (!clean) return 'SA';
  const parts = clean.split(/\s+/).filter(Boolean);
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
}

/**
 * Unified SMART ASSETZ Authentication & Profile Account Button.
 * - Logged out: crisp unified "Sign In" CTA with User icon (never shows an avatar).
 * - Logged in (no profile avatar chosen yet): clean initials monogram badge + first name.
 * - Logged in (profile avatar saved): displays user's chosen profile avatar + first name.
 */
export const AuthAccountButton: React.FC<AuthAccountButtonProps> = ({
  size = 'sm',
  onAuthenticatedClick,
}) => {
  const { user, openAuthModal, navigate } = useMarketplace();

  const firstName = (user.fullName || user.name || 'Account').split(' ')[0];
  const hasProfileAvatar = user.isAuthenticated && Boolean(user.avatarUrl?.trim());
  const isVerified = user.emailVerified || user.emailOtpVerified;
  const initials = getUserInitials(user.fullName || user.name);

  const heightClass = size === 'md' ? 'h-9 sm:h-10' : 'h-8 sm:h-9';

  if (!user.isAuthenticated) {
    return (
      <button
        type="button"
        onClick={openAuthModal}
        aria-label="Sign in or create SMART ASSETZ account"
        className={`inline-flex ${heightClass} items-center justify-center gap-1.5 rounded-xl bg-[#3E0A6E] px-2.5 sm:px-3.5 text-[11px] sm:text-xs font-bold text-white shadow-xs transition-colors hover:bg-[#4A0D7A] whitespace-nowrap shrink-0`}
      >
        <User className="h-3.5 w-3.5 text-[#F5A800] shrink-0" />
        <span>Sign In</span>
      </button>
    );
  }

  return (
    <button
      type="button"
      onClick={() => {
        if (onAuthenticatedClick) {
          onAuthenticatedClick();
        } else {
          navigate('/account?tab=profile');
        }
      }}
      aria-label={`Open ${firstName}'s profile and account settings`}
      className={`inline-flex ${heightClass} items-center justify-center gap-1.5 rounded-xl border border-[#3E0A6E]/25 bg-[#3E0A6E] px-2 sm:px-3 text-[11px] sm:text-xs font-bold text-white shadow-xs transition-colors hover:bg-[#4A0D7A] dark:border-[#F5A800]/30 whitespace-nowrap shrink-0`}
    >
      {hasProfileAvatar ? (
        <span className="relative shrink-0">
          <img
            src={user.avatarUrl}
            alt={firstName}
            className="h-5 w-5 sm:h-6 sm:w-6 rounded-full object-cover ring-1.5 ring-[#F5A800]"
          />
          {isVerified && (
            <span
              aria-hidden="true"
              className="absolute -right-0.5 -bottom-0.5 h-2 w-2 rounded-full bg-[#10B981] ring-1 ring-[#3E0A6E]"
            />
          )}
        </span>
      ) : (
        <span className="inline-flex h-5 w-5 sm:h-6 sm:w-6 shrink-0 items-center justify-center rounded-full bg-[#F5A800] font-display text-[10px] font-black text-[#1C0636]">
          {initials}
        </span>
      )}
      <span className="max-w-[78px] truncate">{firstName}</span>
      {isVerified && !hasProfileAvatar && (
        <ShieldCheck className="hidden sm:inline h-3.5 w-3.5 shrink-0 text-[#10B981]" />
      )}
    </button>
  );
};
