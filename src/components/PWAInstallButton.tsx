import React, { useEffect, useState } from 'react';
import {
  Check,
  Copy,
  Laptop,
  Monitor,
  Share,
  ShieldCheck,
  Smartphone,
  Sparkles,
  X,
} from 'lucide-react';
import { usePWAInstall } from '../hooks/usePWAInstall';

interface PWAInstallButtonProps {
  compact?: boolean;
}

export const PWAInstallButton: React.FC<PWAInstallButtonProps> = ({ compact = false }) => {
  const { canInstall, isInstalled, isIOS, platform, browser, promptInstall } = usePWAInstall();
  const [sheetOpen, setSheetOpen] = useState(false);
  const [installing, setInstalling] = useState(false);
  const [copied, setCopied] = useState(false);
  const [sharedFeedback, setSharedFeedback] = useState(false);

  useEffect(() => {
    if (!sheetOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setSheetOpen(false);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [sheetOpen]);

  // Hide completely once running as an installed standalone app (Android, iOS, Windows, macOS, Play Store TWA)
  if (isInstalled) return null;

  const handleDirectInstall = async () => {
    if (!canInstall) return;
    setInstalling(true);
    try {
      const accepted = await promptInstall();
      if (accepted) {
        setSheetOpen(false);
      }
    } finally {
      setInstalling(false);
    }
  };

  const handleShareApp = async () => {
    const shareUrl = typeof window !== 'undefined' ? window.location.origin : '';
    const shareData = {
      title: 'Smart Assetz',
      text: 'Install Smart Assetz — Verified land, properties, hostels, shortlets, and hotels across Nigeria.',
      url: shareUrl,
    };

    if (typeof navigator !== 'undefined' && typeof navigator.share === 'function') {
      try {
        await navigator.share(shareData);
        setSharedFeedback(true);
        setTimeout(() => setSharedFeedback(false), 2000);
        return;
      } catch (err) {
        if ((err as Error)?.name === 'AbortError') return;
      }
    }

    try {
      await navigator.clipboard.writeText(shareUrl);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      // ignore clipboard restrictions
    }
  };

  const platformBadge = (() => {
    if (isIOS) return { icon: Smartphone, label: 'iPhone & iPad App' };
    if (platform === 'android') return { icon: Smartphone, label: 'Android App' };
    if (platform === 'windows') return { icon: Monitor, label: 'Windows Desktop App' };
    if (platform === 'macos') return { icon: Laptop, label: 'Mac Desktop App' };
    return { icon: Monitor, label: 'Desktop & Mobile App' };
  })();

  const PlatformIcon = platformBadge.icon;

  return (
    <>
      {compact ? (
        <button
          type="button"
          onClick={() => setSheetOpen(true)}
          aria-label="Install or share Smart Assetz app"
          title="Install or share Smart Assetz app"
          className="relative flex h-8 w-8 sm:h-9 sm:w-9 items-center justify-center rounded-xl border border-slate-200 text-slate-700 transition-colors hover:border-[#5B21B6] hover:bg-violet-50 hover:text-[#5B21B6] dark:border-slate-800 dark:text-slate-200 dark:hover:border-violet-500 dark:hover:bg-slate-800 shrink-0"
        >
          <Share className="h-4 w-4" />
        </button>
      ) : (
        <button
          type="button"
          onClick={() => setSheetOpen(true)}
          aria-label="Install or share Smart Assetz app"
          className="inline-flex h-10 items-center gap-2 rounded-xl border border-violet-200 bg-violet-50 px-3.5 text-xs font-semibold text-[#5B21B6] transition-colors hover:bg-violet-100 dark:border-violet-800 dark:bg-violet-950/40 dark:text-violet-300 dark:hover:bg-violet-950/60 whitespace-nowrap shrink-0"
        >
          <Share className="h-3.5 w-3.5" />
          <span>Install / Share Smart Assetz</span>
        </button>
      )}

      {sheetOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Install Smart Assetz App"
          onClick={(e) => {
            if (e.target === e.currentTarget) setSheetOpen(false);
          }}
          className="fixed inset-0 z-[90] flex items-end justify-center bg-slate-950/65 p-3 sm:items-center sm:p-4 backdrop-blur-xs"
        >
          <div className="w-full max-w-md overflow-hidden rounded-3xl border border-slate-200 bg-white shadow-2xl dark:border-slate-800 dark:bg-slate-900">
            {/* App Preview Header — Shows exact icon + "Smart Assetz" label */}
            <div className="relative bg-gradient-to-br from-[#2B064E] via-[#3E0A6E] to-[#5B21B6] px-5 pt-5 pb-4 text-white">
              <button
                type="button"
                onClick={() => setSheetOpen(false)}
                aria-label="Close app install dialog"
                className="absolute top-3.5 right-3.5 flex h-8 w-8 items-center justify-center rounded-full bg-white/15 text-white transition hover:bg-white/25"
              >
                <X className="h-4 w-4" />
              </button>

              <div className="flex items-center gap-3.5 pr-8">
                <div className="flex flex-col items-center gap-1">
                  <img
                    src="/pwa-192x192.png"
                    alt="Smart Assetz app icon"
                    className="h-14 w-14 rounded-2xl shadow-lg ring-2 ring-[#F5A800]/70"
                  />
                </div>
                <div className="min-w-0">
                  <div className="inline-flex items-center gap-1 rounded-full bg-white/15 px-2 py-0.5 text-[10px] font-bold text-[#FDE047]">
                    <PlatformIcon className="h-3 w-3" />
                    <span>{platformBadge.label}</span>
                  </div>
                  <h3 className="mt-1 font-display text-lg font-extrabold tracking-tight text-white">
                    Smart Assetz
                  </h3>
                  <p className="text-[11px] text-purple-100/85">
                    Installs full-screen like a Play Store / App Store app — not a browser bookmark.
                  </p>
                </div>
              </div>
            </div>

            <div className="space-y-4 p-5">
              {/* Native 1-tap OS Install (Android Chrome/Edge/Samsung, Windows Chrome/Edge, macOS Chrome/Edge) */}
              {canInstall ? (
                <div className="space-y-3">
                  <button
                    type="button"
                    disabled={installing}
                    onClick={() => void handleDirectInstall()}
                    className="flex w-full items-center justify-center gap-2 rounded-2xl bg-[#3E0A6E] px-4 py-3 text-sm font-bold text-white shadow-md transition hover:bg-[#5B21B6] disabled:opacity-60"
                  >
                    <Sparkles className="h-4 w-4 text-[#F5A800]" />
                    <span>{installing ? 'Opening Installer...' : 'Install Smart Assetz App'}</span>
                  </button>
                  <p className="text-center text-[11px] text-slate-500 dark:text-slate-400">
                    Adds the <strong>Smart Assetz</strong> icon directly to your{' '}
                    {platform === 'android'
                      ? 'Home Screen & App Drawer'
                      : platform === 'windows'
                        ? 'Windows Start Menu & Taskbar'
                        : platform === 'macos'
                          ? 'Applications & Dock'
                          : 'Device Home Screen & Apps'}
                    .
                  </p>
                </div>
              ) : isIOS ? (
                <div className="rounded-2xl border border-violet-200/80 bg-violet-50/70 p-4 dark:border-violet-800/60 dark:bg-violet-950/30">
                  <div className="text-xs font-extrabold text-[#3E0A6E] dark:text-violet-200">
                    Install on iPhone / iPad (Full-Screen App)
                  </div>
                  <ol className="mt-2.5 space-y-2 text-xs leading-relaxed text-slate-700 dark:text-slate-300">
                    <li className="flex items-start gap-2">
                      <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-[#3E0A6E] text-[10px] font-bold text-white">
                        1
                      </span>
                      <span>
                        Tap the{' '}
                        <span className="inline-flex items-center gap-1 rounded bg-white px-1.5 py-0.5 font-semibold text-[#3E0A6E] shadow-2xs dark:bg-slate-800 dark:text-violet-300">
                          <Share className="h-3 w-3" /> Share
                        </span>{' '}
                        icon in {browser === 'safari' ? 'Safari’s bottom bar' : 'your browser address bar (or open in Safari)'}.
                      </span>
                    </li>
                    <li className="flex items-start gap-2">
                      <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-[#3E0A6E] text-[10px] font-bold text-white">
                        2
                      </span>
                      <span>
                        Scroll down and tap <strong>Add to Home Screen</strong> (not Add Bookmark).
                      </span>
                    </li>
                    <li className="flex items-start gap-2">
                      <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-[#3E0A6E] text-[10px] font-bold text-white">
                        3
                      </span>
                      <span>
                        Tap <strong>Add</strong> — <strong>Smart Assetz</strong> appears on your Home Screen and launches full-screen.
                      </span>
                    </li>
                  </ol>
                </div>
              ) : platform === 'macos' && browser === 'safari' ? (
                <div className="rounded-2xl border border-violet-200/80 bg-violet-50/70 p-4 dark:border-violet-800/60 dark:bg-violet-950/30">
                  <div className="text-xs font-extrabold text-[#3E0A6E] dark:text-violet-200">
                    Install on Mac (Standalone Dock App)
                  </div>
                  <ol className="mt-2 space-y-1.5 text-xs leading-relaxed text-slate-700 dark:text-slate-300">
                    <li>
                      1. Click the <strong>Share</strong> icon in Safari’s toolbar (or <strong>File</strong> in the top menu).
                    </li>
                    <li>
                      2. Choose <strong>Add to Dock</strong> and confirm <strong>Smart Assetz</strong>.
                    </li>
                  </ol>
                </div>
              ) : platform === 'android' ? (
                <div className="rounded-2xl border border-violet-200/80 bg-violet-50/70 p-4 dark:border-violet-800/60 dark:bg-violet-950/30">
                  <div className="text-xs font-extrabold text-[#3E0A6E] dark:text-violet-200">
                    Install on Android (App Drawer &amp; Home Screen)
                  </div>
                  <ol className="mt-2 space-y-1.5 text-xs leading-relaxed text-slate-700 dark:text-slate-300">
                    <li>
                      1. Tap your browser menu (<strong>⋮</strong>) in the top-right corner.
                    </li>
                    <li>
                      2. Tap <strong>Install app</strong> (or <strong>Add to Home screen → Install</strong>) to launch <strong>Smart Assetz</strong> full-screen without browser bars.
                    </li>
                  </ol>
                </div>
              ) : (
                <div className="rounded-2xl border border-violet-200/80 bg-violet-50/70 p-4 dark:border-violet-800/60 dark:bg-violet-950/30">
                  <div className="text-xs font-extrabold text-[#3E0A6E] dark:text-violet-200">
                    Install on {platform === 'windows' ? 'Windows' : 'Desktop'} (Standalone App Window)
                  </div>
                  <ol className="mt-2 space-y-1.5 text-xs leading-relaxed text-slate-700 dark:text-slate-300">
                    <li>
                      1. Click the <strong>Install App</strong> icon at the right edge of your address bar (or open browser menu → <strong>Apps / Cast, save, and share → Install Smart Assetz</strong>).
                    </li>
                    <li>
                      2. Confirm <strong>Install</strong> to pin <strong>Smart Assetz</strong> to your Start Menu, Taskbar, or Dock as a standalone app.
                    </li>
                  </ol>
                </div>
              )}

              {/* App Shell Highlights */}
              <div className="flex items-center gap-2 rounded-xl bg-slate-50 px-3 py-2 text-[11px] text-slate-600 dark:bg-slate-800/60 dark:text-slate-300">
                <ShieldCheck className="h-4 w-4 shrink-0 text-[#059669]" />
                <span>Works offline-ready with instant launch, zero browser bar, and automatic updates.</span>
              </div>

              {/* Clean Share Link Action */}
              <div className="flex items-center gap-2 pt-0.5">
                <button
                  type="button"
                  onClick={() => void handleShareApp()}
                  className="flex flex-1 items-center justify-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-xs font-bold text-slate-800 transition hover:border-[#5B21B6] hover:text-[#5B21B6] dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100 dark:hover:border-violet-400"
                >
                  {copied || sharedFeedback ? (
                    <Check className="h-3.5 w-3.5 text-[#059669]" />
                  ) : typeof navigator !== 'undefined' && typeof navigator.share === 'function' ? (
                    <Share className="h-3.5 w-3.5" />
                  ) : (
                    <Copy className="h-3.5 w-3.5" />
                  )}
                  <span>
                    {copied
                      ? 'App Link Copied'
                      : sharedFeedback
                        ? 'Shared!'
                        : 'Share Smart Assetz'}
                  </span>
                </button>
                <button
                  type="button"
                  onClick={() => setSheetOpen(false)}
                  className="rounded-xl bg-slate-100 px-4 py-2.5 text-xs font-semibold text-slate-700 hover:bg-slate-200 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700"
                >
                  Done
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </>
  );
};
