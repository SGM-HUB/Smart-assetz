import React, { useMemo } from 'react';
import {
  Building2,
  CheckCircle2,
  Coins,
  Hotel,
  KeyRound,
  Landmark,
  LogIn,
  LogOut,
  Megaphone,
  Radio,
  ShieldCheck,
  Sparkles,
  UserPlus,
} from 'lucide-react';
import { useMarketplace } from '../context/MarketplaceContext';
import { ActivityFeedEvent } from '../types/marketplace';

interface RibbonDisplayItem {
  id: string;
  kind: 'promo' | 'user' | 'deal' | 'coins' | 'broadcast';
  tag: string;
  headline: string;
  highlight: string;
  location: string;
  targetPath: string;
  icon: React.ComponentType<{ className?: string }>;
}

const ICON_BY_EVENT: Record<ActivityFeedEvent['eventType'], React.ComponentType<{ className?: string }>> = {
  land_purchase: Landmark,
  property_rental: Building2,
  shortlet_booking: KeyRound,
  hotel_booking: Hotel,
  hostel_booking: Building2,
  check_in: LogIn,
  check_out: LogOut,
  user_signup: UserPlus,
  partner_joined: ShieldCheck,
  promo_advert: Megaphone,
  onboarding_completed: Sparkles,
  referral_coins_earned: Coins,
  admin_broadcast: Megaphone,
};

export const LiveActivityRibbon: React.FC = () => {
  const { activityFeed, promoBoosts, navigate } = useMarketplace();

  const realItems = useMemo(() => {
    const nowMs = Date.now();

    // 1. Admin-approved Partner Spotlight Boosts from Firestore
    const approvedPartnerBoosts: RibbonDisplayItem[] = promoBoosts
      .filter((b) => {
        if (b.status !== 'Approved & Live') return false;
        if (b.expiresAt) {
          const exp = new Date(b.expiresAt).getTime();
          if (Number.isFinite(exp) && exp < nowMs) return false;
        }
        return true;
      })
      .map((boost) => ({
        id: `boost-${boost.id}`,
        kind: 'promo',
        tag: boost.badgeLabel,
        headline: boost.headline,
        highlight: boost.listingTitle,
        location: boost.city,
        targetPath: `/listing/${boost.listingId}`,
        icon: Megaphone,
      }));

    // 2. 100% Real-Time Firestore Activity Events (onboarding, signups, coins, deals, admin broadcasts)
    const activityItems: RibbonDisplayItem[] = activityFeed.map((ev) => {
      let kind: RibbonDisplayItem['kind'] = 'deal';
      let tag = 'VERIFIED DEAL';

      if (ev.eventType === 'admin_broadcast') {
        kind = 'broadcast';
        tag = 'OFFICIAL';
      } else if (ev.eventType === 'referral_coins_earned') {
        kind = 'coins';
        tag = 'SMART COINS';
      } else if (ev.eventType === 'onboarding_completed') {
        kind = 'user';
        tag = 'ONBOARDED';
      } else if (ev.eventType === 'user_signup') {
        kind = 'user';
        tag = 'NEW MEMBER';
      } else if (ev.eventType === 'partner_joined') {
        kind = 'user';
        tag = 'NEW PARTNER';
      } else if (ev.eventType === 'promo_advert') {
        kind = 'promo';
        tag = 'SPOTLIGHT';
      }

      return {
        id: ev.id,
        kind,
        tag,
        headline: `${ev.actorFirstName} ${ev.actionLabel}`,
        highlight: ev.assetTitle,
        location: ev.city,
        targetPath: ev.targetPath || `/${ev.sector}`,
        icon: ICON_BY_EVENT[ev.eventType] || CheckCircle2,
      };
    });

    const combined = [...approvedPartnerBoosts, ...activityItems];
    if (combined.length === 0) return [];
    // Repeat cleanly so marquee glides continuously even with 1–3 real events
    const repeatCount = combined.length < 4 ? 4 : 2;
    const repeated: RibbonDisplayItem[] = [];
    for (let i = 0; i < repeatCount; i += 1) {
      repeated.push(...combined);
    }
    return repeated;
  }, [activityFeed, promoBoosts]);

  return (
    <div
      className="relative w-full overflow-hidden border-b border-white/10 bg-gradient-to-r from-[#0E031D] via-[#260849] to-[#0E031D] text-white"
      role="region"
      aria-label="Real-time Smart Assetz community activity and transactions"
    >
      <div className="flex h-6 sm:h-7 items-center">
        <button
          type="button"
          onClick={() => navigate('/wallet')}
          className="z-10 flex h-full shrink-0 items-center gap-1.5 bg-[#090213]/95 px-2.5 sm:px-3 text-[9.5px] sm:text-[10.5px] font-bold tracking-wider text-emerald-300 border-r border-white/12 hover:text-white transition-colors"
        >
          <Radio className="h-3 w-3 shrink-0 animate-pulse text-emerald-400" />
          <span className="hidden sm:inline">LIVE FEED</span>
          <span className="sm:hidden">LIVE</span>
        </button>

        {realItems.length === 0 ? (
          <button
            type="button"
            onClick={() => navigate('/wallet')}
            className="flex min-w-0 flex-1 items-center gap-2 overflow-hidden px-3 text-[10px] sm:text-[11px] font-medium text-purple-100/85 hover:text-white"
          >
            <Sparkles className="h-3 w-3 shrink-0 text-[#FDE047]" />
            <span className="truncate">
              Verified homes, surveyed land, hostels, shortlets, Smart Coins rewards &amp; new member deals appear here live.
            </span>
          </button>
        ) : (
          <div className="relative min-w-0 flex-1 overflow-hidden">
            <div className="sa-marquee flex w-max items-center gap-4 sm:gap-6 py-0.5 pr-5 hover:[animation-play-state:paused]">
              {realItems.map((item, idx) => {
                const Icon = item.icon;
                const tagTone =
                  item.kind === 'coins' || item.kind === 'broadcast' || item.kind === 'promo'
                    ? 'text-[#FDE047]'
                    : item.kind === 'user'
                      ? 'text-sky-300'
                      : 'text-emerald-300';

                return (
                  <button
                    key={`${item.id}-${idx}`}
                    type="button"
                    onClick={() => navigate(item.targetPath)}
                    className="inline-flex shrink-0 items-center gap-1.5 text-[10px] sm:text-[11px] font-medium text-purple-100/95 transition-colors hover:text-white whitespace-nowrap"
                  >
                    <Icon className={`h-3 w-3 shrink-0 ${tagTone}`} />
                    <span className={`text-[9.5px] font-extrabold tracking-wider uppercase ${tagTone}`}>
                      {item.tag}
                    </span>
                    <span className="text-white/30" aria-hidden="true">
                      ·
                    </span>
                    <span className="font-semibold text-white">{item.headline}</span>
                    {item.highlight && (
                      <span className="font-semibold text-emerald-300">{item.highlight}</span>
                    )}
                    {item.location && (
                      <span className="text-purple-200/75">({item.location})</span>
                    )}
                    <span className="ml-2 text-white/20" aria-hidden="true">
                      |
                    </span>
                  </button>
                );
              })}
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
