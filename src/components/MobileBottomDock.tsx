import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  Bell,
  Calculator,
  ChevronDown,
  Coins,
  Compass,
  GripVertical,
  Heart,
  Home,
  LayoutGrid,
  MapPin,
  MessageSquare,
  RotateCcw,
  ShieldCheck,
  Sparkles,
  User,
  X,
} from 'lucide-react';
import { useMarketplace } from '../context/MarketplaceContext';
import { AySmartEmblemIcon } from './BrandLogo';
import { CurrencySwitcher } from './CurrencySwitcher';
import { PWAInstallButton } from './PWAInstallButton';
import { canAccessWebAdminPortal } from '../utils/appRuntime';

interface DockOffset {
  x: number;
  y: number;
}

const DOCK_COLLAPSED_KEY = 'sa_dock_collapsed_v1';

export const MobileBottomDock: React.FC = () => {
  const {
    currentPath,
    navigate,
    isChatDrawerOpen,
    openChatDrawer,
    unreadChatCount,
    unreadNotificationCount,
    openNotificationInbox,
    savedIds,
    user,
    openCalculator,
    openOnboardingTour,
    wallet,
  } = useMarketplace();

  const [collapsed, setCollapsed] = useState<boolean>(() => {
    try {
      return window.localStorage.getItem(DOCK_COLLAPSED_KEY) === '1';
    } catch {
      return false;
    }
  });
  const [toolsOpen, setToolsOpen] = useState(false);
  const [offset, setOffset] = useState<DockOffset>({ x: 0, y: 0 });
  const [isDragging, setIsDragging] = useState(false);

  const dockContainerRef = useRef<HTMLDivElement | null>(null);
  const dragSessionRef = useRef<{
    pointerId: number;
    startX: number;
    startY: number;
    origOffsetX: number;
    origOffsetY: number;
    minX: number;
    maxX: number;
    minY: number;
    maxY: number;
    moved: boolean;
  } | null>(null);
  const suppressClickRef = useRef(false);

  useEffect(() => {
    try {
      window.localStorage.setItem(DOCK_COLLAPSED_KEY, collapsed ? '1' : '0');
    } catch {
      // ignore
    }
  }, [collapsed]);

  const clampOffsetToViewport = useCallback((candidate: DockOffset): DockOffset => {
    if (typeof window === 'undefined' || !dockContainerRef.current) return candidate;
    const el = dockContainerRef.current;
    const rect = el.getBoundingClientRect();
    const currentLeftWithoutOffset = rect.left - offset.x;
    const currentTopWithoutOffset = rect.top - offset.y;
    const margin = 12;

    const minX = margin - currentLeftWithoutOffset;
    const maxX = window.innerWidth - margin - rect.width - currentLeftWithoutOffset;
    const minY = margin + 72 - currentTopWithoutOffset;
    const maxY = window.innerHeight - margin - rect.height - currentTopWithoutOffset;

    return {
      x: Math.min(Math.max(candidate.x, Math.min(minX, maxX)), Math.max(minX, maxX)),
      y: Math.min(Math.max(candidate.y, Math.min(minY, maxY)), Math.max(minY, maxY)),
    };
  }, [offset.x, offset.y]);

  useEffect(() => {
    const onResize = () => {
      setOffset((prev) => clampOffsetToViewport(prev));
    };
    window.addEventListener('resize', onResize);
    return () => window.removeEventListener('resize', onResize);
  }, [clampOffsetToViewport]);

  // Close tools tray when clicking outside or pressing Escape
  useEffect(() => {
    if (!toolsOpen) return;
    const handleOutside = (e: MouseEvent) => {
      if (dockContainerRef.current && !dockContainerRef.current.contains(e.target as Node)) {
        setToolsOpen(false);
      }
    };
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setToolsOpen(false);
    };
    document.addEventListener('mousedown', handleOutside);
    document.addEventListener('keydown', handleKey);
    return () => {
      document.removeEventListener('mousedown', handleOutside);
      document.removeEventListener('keydown', handleKey);
    };
  }, [toolsOpen]);

  const startDrag = (e: React.PointerEvent<HTMLElement>) => {
    if (e.button !== 0 && e.pointerType === 'mouse') return;
    const el = dockContainerRef.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    const margin = 12;
    const baseLeft = rect.left - offset.x;
    const baseTop = rect.top - offset.y;

    const minX = margin - baseLeft;
    const maxX = window.innerWidth - margin - rect.width - baseLeft;
    const minY = margin + 72 - baseTop;
    const maxY = window.innerHeight - margin - rect.height - baseTop;

    dragSessionRef.current = {
      pointerId: e.pointerId,
      startX: e.clientX,
      startY: e.clientY,
      origOffsetX: offset.x,
      origOffsetY: offset.y,
      minX: Math.min(minX, maxX),
      maxX: Math.max(minX, maxX),
      minY: Math.min(minY, maxY),
      maxY: Math.max(minY, maxY),
      moved: false,
    };
    suppressClickRef.current = false;
    setIsDragging(true);
    try {
      e.currentTarget.setPointerCapture(e.pointerId);
    } catch {
      // ignore if capture unsupported
    }
  };

  const moveDrag = (e: React.PointerEvent<HTMLElement>) => {
    const session = dragSessionRef.current;
    if (!session || session.pointerId !== e.pointerId) return;
    const dx = e.clientX - session.startX;
    const dy = e.clientY - session.startY;
    if (!session.moved && Math.hypot(dx, dy) > 5) {
      session.moved = true;
      suppressClickRef.current = true;
      setToolsOpen(false);
    }
    if (!session.moved) return;

    const nextX = Math.min(Math.max(session.origOffsetX + dx, session.minX), session.maxX);
    const nextY = Math.min(Math.max(session.origOffsetY + dy, session.minY), session.maxY);
    setOffset({ x: nextX, y: nextY });
  };

  const endDrag = (e: React.PointerEvent<HTMLElement>) => {
    const session = dragSessionRef.current;
    if (!session || session.pointerId !== e.pointerId) return;
    dragSessionRef.current = null;
    setIsDragging(false);
    try {
      if (e.currentTarget.hasPointerCapture(e.pointerId)) {
        e.currentTarget.releasePointerCapture(e.pointerId);
      }
    } catch {
      // ignore
    }
    if (suppressClickRef.current) {
      window.setTimeout(() => {
        suppressClickRef.current = false;
      }, 60);
    }
  };

  const isAdmin = user.isAuthenticated && user.role === 'ADMIN';
  const totalToolsBadges = unreadChatCount + unreadNotificationCount;
  const hasCustomPosition = Math.abs(offset.x) > 4 || Math.abs(offset.y) > 4;

  // Open tools panel downwards if the user dragged the dock into the top half of the screen
  const openTrayBelow =
    typeof window !== 'undefined' && offset.y < -(window.innerHeight * 0.42);

  const navDestinations: {
    label: string;
    icon: React.ComponentType<{ className?: string }>;
    match: boolean;
    onClick: () => void;
    avatarSrc?: string;
    badge?: number;
  }[] = [
    {
      label: 'Home',
      icon: Home,
      match: !toolsOpen && !isChatDrawerOpen && (currentPath === '/' || currentPath === '/marketplace'),
      onClick: () => {
        setToolsOpen(false);
        navigate('/');
      },
    },
    {
      label: 'Explore',
      icon: Compass,
      match:
        !toolsOpen &&
        !isChatDrawerOpen &&
        (currentPath.startsWith('/search') ||
          currentPath.startsWith('/land') ||
          currentPath.startsWith('/properties') ||
          currentPath.startsWith('/hostels') ||
          currentPath.startsWith('/shortlets') ||
          currentPath.startsWith('/hotels')),
      onClick: () => {
        setToolsOpen(false);
        navigate('/search');
      },
    },
    {
      label: 'Coins',
      icon: Coins,
      match: !toolsOpen && !isChatDrawerOpen && currentPath.startsWith('/wallet'),
      onClick: () => {
        setToolsOpen(false);
        navigate('/wallet');
      },
    },
    {
      label: 'Me',
      icon: User,
      avatarSrc: user.isAuthenticated && user.avatarUrl?.trim() ? user.avatarUrl : undefined,
      match: !toolsOpen && !isChatDrawerOpen && currentPath.startsWith('/account'),
      onClick: () => {
        setToolsOpen(false);
        navigate('/account?tab=profile');
      },
    },
  ];

  return (
    <div
      ref={dockContainerRef}
      style={{
        transform: `translate3d(calc(-50% + ${offset.x}px), ${offset.y}px, 0)`,
      }}
      className={`fixed bottom-[max(14px,env(safe-area-inset-bottom))] left-1/2 z-40 max-w-[calc(100vw-20px)] ${
        isDragging ? 'cursor-grabbing select-none' : 'transition-transform duration-200 ease-out'
      }`}
    >
      {/* Floating Quick Tools Tray (Houses features moved out of the TopBar) */}
      {!collapsed && toolsOpen && (
        <div
          role="dialog"
          aria-label="Dock Quick Tools"
          className={`absolute left-1/2 -translate-x-1/2 w-[min(360px,calc(100vw-24px))] rounded-3xl border border-white/60 bg-white/74 p-4 shadow-[0_24px_60px_rgba(14,3,29,0.28)] backdrop-blur-2xl dark:border-white/20 dark:bg-[#140529]/72 dark:shadow-[0_28px_70px_rgba(0,0,0,0.75),inset_0_1px_0_rgba(255,255,255,0.18)] ${
            openTrayBelow ? 'top-full mt-2.5' : 'bottom-full mb-2.5'
          }`}
        >
          <div className="flex items-center justify-between gap-2 pb-3 border-b border-purple-100/80 dark:border-white/10">
            <div className="flex items-center gap-2">
              <span className="font-display text-xs font-bold tracking-tight text-slate-900 dark:text-white">
                Quick Tools &amp; Controls
              </span>
              {user.isAuthenticated && (
                <span className="font-mono text-[10px] font-bold text-[#059669] dark:text-[#FDE047] tabular-nums">
                  {Number(wallet?.coinsBalance || 0).toLocaleString()} Coins
                </span>
              )}
            </div>
            <div className="flex items-center gap-1">
              {hasCustomPosition && (
                <button
                  type="button"
                  onClick={() => setOffset({ x: 0, y: 0 })}
                  title="Reset dock position"
                  aria-label="Reset dock position"
                  className="rounded-lg p-1.5 text-slate-500 hover:bg-purple-50 hover:text-[#3E0A6E] dark:text-purple-200/70 dark:hover:bg-white/10 dark:hover:text-white"
                >
                  <RotateCcw className="h-3.5 w-3.5" />
                </button>
              )}
              <button
                type="button"
                onClick={() => setToolsOpen(false)}
                aria-label="Close tools tray"
                className="rounded-lg p-1.5 text-slate-500 hover:bg-purple-50 hover:text-[#3E0A6E] dark:text-purple-200/70 dark:hover:bg-white/10 dark:hover:text-white"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            </div>
          </div>

          {/* Currency Switcher */}
          <div className="mt-3 flex items-center justify-between gap-2">
            <span className="text-[11px] font-semibold text-slate-600 dark:text-purple-200/75">
              Currency
            </span>
            <CurrencySwitcher variant="segmented" />
          </div>

          {/* Quick Tool Grid */}
          <div className="mt-3 grid grid-cols-3 gap-2">
            <button
              type="button"
              onClick={() => {
                setToolsOpen(false);
                openCalculator();
              }}
              className="flex flex-col items-center gap-1 rounded-2xl border border-purple-100 bg-purple-50/70 px-2 py-2.5 text-[11px] font-semibold text-[#3E0A6E] transition hover:bg-purple-100 dark:border-white/10 dark:bg-white/[0.06] dark:text-purple-100 dark:hover:bg-white/12"
            >
              <Calculator className="h-4 w-4 text-[#5B21B6] dark:text-[#FDE047]" />
              <span>Calculator</span>
            </button>

            <button
              type="button"
              onClick={() => {
                setToolsOpen(false);
                openChatDrawer();
              }}
              className="relative flex flex-col items-center gap-1 rounded-2xl border border-purple-100 bg-purple-50/70 px-2 py-2.5 text-[11px] font-semibold text-[#3E0A6E] transition hover:bg-purple-100 dark:border-white/10 dark:bg-white/[0.06] dark:text-purple-100 dark:hover:bg-white/12"
            >
              <MessageSquare className="h-4 w-4 text-[#059669] dark:text-emerald-300" />
              <span>Live Chat</span>
              {unreadChatCount > 0 && (
                <span className="absolute top-1.5 right-2 rounded-full bg-[#059669] px-1.5 py-px font-mono text-[9px] font-bold text-white tabular-nums">
                  {unreadChatCount}
                </span>
              )}
            </button>

            <button
              type="button"
              onClick={() => {
                setToolsOpen(false);
                openNotificationInbox();
              }}
              className="relative flex flex-col items-center gap-1 rounded-2xl border border-purple-100 bg-purple-50/70 px-2 py-2.5 text-[11px] font-semibold text-[#3E0A6E] transition hover:bg-purple-100 dark:border-white/10 dark:bg-white/[0.06] dark:text-purple-100 dark:hover:bg-white/12"
            >
              <Bell className="h-4 w-4 text-[#5B21B6] dark:text-[#FDE047]" />
              <span>Alerts</span>
              {unreadNotificationCount > 0 && (
                <span className="absolute top-1.5 right-2 rounded-full bg-rose-500 px-1.5 py-px font-mono text-[9px] font-bold text-white tabular-nums">
                  {unreadNotificationCount}
                </span>
              )}
            </button>

            <button
              type="button"
              onClick={() => {
                setToolsOpen(false);
                navigate('/search?view=map');
              }}
              className="flex flex-col items-center gap-1 rounded-2xl border border-purple-100 bg-purple-50/70 px-2 py-2.5 text-[11px] font-semibold text-[#3E0A6E] transition hover:bg-purple-100 dark:border-white/10 dark:bg-white/[0.06] dark:text-purple-100 dark:hover:bg-white/12"
            >
              <MapPin className="h-4 w-4 text-[#5B21B6] dark:text-[#FDE047]" />
              <span>Map Audit</span>
            </button>

            <button
              type="button"
              onClick={() => {
                setToolsOpen(false);
                navigate('/account?tab=saved');
              }}
              className="flex flex-col items-center gap-1 rounded-2xl border border-purple-100 bg-purple-50/70 px-2 py-2.5 text-[11px] font-semibold text-[#3E0A6E] transition hover:bg-purple-100 dark:border-white/10 dark:bg-white/[0.06] dark:text-purple-100 dark:hover:bg-white/12"
            >
              <Heart className="h-4 w-4 text-rose-500" />
              <span className="tabular-nums">Saved ({savedIds.length})</span>
            </button>

            <button
              type="button"
              onClick={() => {
                setToolsOpen(false);
                openOnboardingTour();
              }}
              className="flex flex-col items-center gap-1 rounded-2xl border border-purple-100 bg-purple-50/70 px-2 py-2.5 text-[11px] font-semibold text-[#3E0A6E] transition hover:bg-purple-100 dark:border-white/10 dark:bg-white/[0.06] dark:text-purple-100 dark:hover:bg-white/12"
            >
              <Sparkles className="h-4 w-4 text-[#F5A800]" />
              <span>App Tour</span>
            </button>
          </div>

          <div className="mt-3 flex flex-wrap items-center justify-between gap-2 border-t border-purple-100/80 pt-3 dark:border-white/10">
            <PWAInstallButton />
            {canAccessWebAdminPortal() && isAdmin && (
              <button
                type="button"
                onClick={() => {
                  setToolsOpen(false);
                  navigate('/admin');
                }}
                className="inline-flex items-center gap-1.5 rounded-xl bg-gradient-to-r from-[#3E0A6E] to-[#5B21B6] px-3 py-2 text-xs font-bold text-[#FDE047] shadow-sm"
              >
                <ShieldCheck className="h-3.5 w-3.5" />
                <span>Admin Portal</span>
              </button>
            )}
          </div>
        </div>
      )}

      {/* COLLAPSED FLOATING PILL OR EXPANDED FLOATING DOCK */}
      {collapsed ? (
        <button
          type="button"
          onPointerDown={startDrag}
          onPointerMove={moveDrag}
          onPointerUp={endDrag}
          onPointerCancel={endDrag}
          onClick={() => {
            if (suppressClickRef.current) return;
            setCollapsed(false);
            window.setTimeout(() => setOffset((prev) => clampOffsetToViewport(prev)), 30);
          }}
          aria-label="Expand Smart Assetz floating dock (drag to move)"
          title="Tap to expand · Drag to move"
          className="touch-none group flex h-11 items-center gap-2 rounded-full border border-white/65 bg-white/70 px-3.5 text-xs font-bold text-[#3E0A6E] shadow-[0_14px_40px_rgba(14,3,29,0.28)] backdrop-blur-2xl transition hover:scale-105 dark:border-[#F5A800]/45 dark:bg-[#17052E]/68 dark:text-[#FDE047] dark:shadow-[0_18px_48px_rgba(0,0,0,0.72),inset_0_1px_0_rgba(255,255,255,0.18)]"
        >
          <AySmartEmblemIcon className="h-6 w-6 shrink-0" />
          <span className="whitespace-nowrap">Dock</span>
          {totalToolsBadges > 0 && (
            <span className="flex h-4 min-w-[16px] items-center justify-center rounded-full bg-[#059669] px-1 font-mono text-[9px] font-bold text-white tabular-nums">
              {totalToolsBadges > 9 ? '9+' : totalToolsBadges}
            </span>
          )}
        </button>
      ) : (
        <nav
          aria-label="Floating App Dock"
          className="flex items-center gap-0.5 sm:gap-1 rounded-full border border-white/65 bg-white/68 p-1.5 shadow-[0_18px_48px_rgba(14,3,29,0.24)] backdrop-blur-2xl dark:border-white/20 dark:bg-[#15052B]/66 dark:shadow-[0_22px_60px_rgba(0,0,0,0.75),inset_0_1px_0_rgba(255,255,255,0.18)]"
        >
          {/* Draggable Pill Grip */}
          <button
            type="button"
            onPointerDown={startDrag}
            onPointerMove={moveDrag}
            onPointerUp={endDrag}
            onPointerCancel={endDrag}
            aria-label="Drag floating dock"
            title="Drag to move dock"
            className="touch-none flex h-11 w-7 sm:w-8 shrink-0 cursor-grab items-center justify-center rounded-full text-slate-400 hover:bg-purple-500/10 hover:text-[#3E0A6E] active:cursor-grabbing dark:text-purple-200/55 dark:hover:bg-white/10 dark:hover:text-[#FDE047]"
          >
            <GripVertical className="h-4 w-4" />
          </button>

          {navDestinations.slice(0, 3).map((item) => {
            const Icon = item.icon;
            return (
              <button
                key={item.label}
                type="button"
                onClick={item.onClick}
                className={`relative flex min-h-[44px] min-w-[46px] sm:min-w-0 flex-col sm:flex-row items-center justify-center gap-0.5 sm:gap-1.5 rounded-full px-2 sm:px-3.5 py-1 text-[9.5px] sm:text-xs font-semibold transition-all whitespace-nowrap shrink-0 ${
                  item.match
                    ? 'bg-[#3E0A6E] text-[#FDE047] shadow-sm dark:bg-[#F5A800] dark:text-[#1A0533]'
                    : 'text-slate-600 hover:bg-purple-500/10 hover:text-[#3E0A6E] dark:text-purple-100/80 dark:hover:bg-white/10 dark:hover:text-white'
                }`}
              >
                <Icon className="h-4 w-4 shrink-0" />
                <span>{item.label}</span>
              </button>
            );
          })}

          {/* Tools Tray Trigger (Currency, Calculator, Chat, Bell, Map, Saved, Tour) */}
          <button
            type="button"
            onClick={() => setToolsOpen((prev) => !prev)}
            aria-expanded={toolsOpen}
            aria-label="Open Currency, Calculator, Chat & Tools"
            className={`relative flex min-h-[44px] min-w-[46px] sm:min-w-0 flex-col sm:flex-row items-center justify-center gap-0.5 sm:gap-1.5 rounded-full px-2 sm:px-3.5 py-1 text-[9.5px] sm:text-xs font-semibold transition-all whitespace-nowrap shrink-0 ${
              toolsOpen
                ? 'bg-[#3E0A6E] text-[#FDE047] shadow-sm dark:bg-[#F5A800] dark:text-[#1A0533]'
                : 'text-slate-600 hover:bg-purple-500/10 hover:text-[#3E0A6E] dark:text-purple-100/80 dark:hover:bg-white/10 dark:hover:text-white'
            }`}
          >
            <LayoutGrid className="h-4 w-4 shrink-0" />
            <span>Tools</span>
            {totalToolsBadges > 0 && (
              <span className="absolute top-1 right-1 sm:top-1.5 sm:right-1.5 flex h-3.5 min-w-[14px] items-center justify-center rounded-full bg-[#059669] px-1 font-mono text-[9px] font-bold text-white tabular-nums">
                {totalToolsBadges > 9 ? '9+' : totalToolsBadges}
              </span>
            )}
          </button>

          {/* Profile / Me */}
          {(() => {
            const meItem = navDestinations[3];
            const MeIcon = meItem.icon;
            return (
              <button
                type="button"
                onClick={meItem.onClick}
                className={`relative flex min-h-[44px] min-w-[46px] sm:min-w-0 flex-col sm:flex-row items-center justify-center gap-0.5 sm:gap-1.5 rounded-full px-2 sm:px-3.5 py-1 text-[9.5px] sm:text-xs font-semibold transition-all whitespace-nowrap shrink-0 ${
                  meItem.match
                    ? 'bg-[#3E0A6E] text-[#FDE047] shadow-sm dark:bg-[#F5A800] dark:text-[#1A0533]'
                    : 'text-slate-600 hover:bg-purple-500/10 hover:text-[#3E0A6E] dark:text-purple-100/80 dark:hover:bg-white/10 dark:hover:text-white'
                }`}
              >
                {meItem.avatarSrc ? (
                  <img
                    src={meItem.avatarSrc}
                    alt="Profile"
                    className="h-4 w-4 sm:h-5 sm:w-5 rounded-full object-cover ring-1.5 ring-[#F5A800]"
                  />
                ) : (
                  <MeIcon className="h-4 w-4 shrink-0" />
                )}
                <span>{meItem.label}</span>
              </button>
            );
          })()}

          {/* Collapse Button */}
          <button
            type="button"
            onClick={() => {
              setToolsOpen(false);
              setCollapsed(true);
              window.setTimeout(() => setOffset((prev) => clampOffsetToViewport(prev)), 30);
            }}
            aria-label="Collapse floating dock"
            title="Collapse dock"
            className="flex h-11 w-9 shrink-0 items-center justify-center rounded-full text-slate-400 transition-colors hover:bg-purple-500/10 hover:text-[#3E0A6E] dark:text-purple-200/60 dark:hover:bg-white/10 dark:hover:text-white"
          >
            <ChevronDown className="h-4 w-4" />
          </button>
        </nav>
      )}
    </div>
  );
};
