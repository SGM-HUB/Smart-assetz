import React from 'react';

interface GlobalLoadingOverlayProps {
  message?: string;
  sublabel?: string;
}

export const GlobalLoadingOverlay: React.FC<GlobalLoadingOverlayProps> = ({
  message = 'Preparing your view',
  sublabel = 'Fetching verified Nigerian real estate & hospitality modules...',
}) => {
  return (
    <div
      role="status"
      aria-live="polite"
      aria-busy="true"
      data-testid="global-loading-overlay"
      className="fixed inset-0 z-50 flex items-center justify-center bg-white/80 px-4 backdrop-blur-md transition-opacity dark:bg-slate-950/85"
    >
      <div className="w-full max-w-sm rounded-2xl border border-slate-200 bg-white p-6 shadow-2xl dark:border-slate-800 dark:bg-slate-900">
        <div className="flex items-center gap-4">
          <div className="relative flex h-12 w-12 shrink-0 items-center justify-center">
            <div className="absolute inset-0 rounded-full border-[3px] border-violet-100 dark:border-violet-950" />
            <div className="h-12 w-12 animate-spin rounded-full border-[3px] border-transparent border-t-[#5B21B6] border-r-[#7C3AED] dark:border-t-[#7C3AED] dark:border-r-violet-400" />
            <span className="absolute h-2.5 w-2.5 rounded-full bg-[#5B21B6] dark:bg-violet-400" />
          </div>

          <div className="min-w-0 flex-1">
            <div className="font-display text-xs font-extrabold tracking-wider text-slate-900 dark:text-white">
              SMART <span className="text-[#5B21B6] dark:text-violet-400">ASSETZ</span>
            </div>
            <p className="mt-0.5 text-sm font-bold text-slate-900 dark:text-white">
              {message}
            </p>
            <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
              {sublabel}
            </p>
          </div>
        </div>

        <div
          aria-hidden="true"
          className="mt-5 h-1.5 w-full overflow-hidden rounded-full bg-violet-100 dark:bg-violet-950/70"
        >
          <div className="sa-loading-bar h-full w-2/5 rounded-full bg-gradient-to-r from-[#5B21B6] via-[#7C3AED] to-violet-400" />
        </div>
      </div>
    </div>
  );
};
