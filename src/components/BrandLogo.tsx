import React from 'react';

export const APP_BRAND_NAME = 'SMART ASSETZ';

/**
 * Exact original artwork extracted directly from the AY SMART Logo Presentation PDF
 * (zero redesign or redrawn approximations).
 */
export const APP_ICON_SRC = '/brand/ay-smart-icon-square-1024.png';
export const APP_ICON_MASKABLE_SRC = '/brand/ay-smart-icon-maskable-1024.png';
export const APP_ICON_CIRCLE_SRC = '/brand/ay-smart-icon-circle-1024.png';
export const APP_OFFICIAL_BADGE_SRC = '/brand/ay-smart-square-badge-official.png';
export const APP_EMBLEM_LIGHT_BG_SRC = '/brand/ay-smart-emblem-light-bg.png';
export const APP_EMBLEM_DARK_BG_SRC = '/brand/ay-smart-emblem-dark-bg.png';
export const APP_EMBLEM_TRANSPARENT_SRC = APP_EMBLEM_LIGHT_BG_SRC;
export const APP_WORDMARK_DARK_SRC = '/brand/ay-smart-wordmark-dark.png';
export const APP_WORDMARK_LIGHT_SRC = '/brand/ay-smart-wordmark-light.png';
export const APP_WORDMARK_INVESTMENT_SRC = '/brand/ay-smart-wordmark-investment-dark.png';
export const APP_LOCKUP_DARK_SRC = '/brand/ay-smart-full-logo-light.png';
export const APP_LOCKUP_LIGHT_SRC = '/brand/ay-smart-horizontal-lockup.png';
export const BRAND_LOGO_SRC = APP_ICON_SRC;

export const BRAND_ASSET_URLS = {
  iconSquare: APP_ICON_SRC,
  iconMaskable: APP_ICON_MASKABLE_SRC,
  iconCircle: APP_ICON_CIRCLE_SRC,
  officialSquareBadge: APP_OFFICIAL_BADGE_SRC,
  emblemLightBg: APP_EMBLEM_LIGHT_BG_SRC,
  emblemDarkBg: APP_EMBLEM_DARK_BG_SRC,
  emblemTransparent: APP_EMBLEM_LIGHT_BG_SRC,
  wordmarkDark: APP_WORDMARK_DARK_SRC,
  wordmarkLight: APP_WORDMARK_LIGHT_SRC,
  wordmarkInvestmentDark: APP_WORDMARK_INVESTMENT_SRC,
  fullArchLogo: APP_LOCKUP_DARK_SRC,
  horizontalLockup: APP_LOCKUP_LIGHT_SRC,
  lockupDark: APP_LOCKUP_DARK_SRC,
  lockupLight: APP_LOCKUP_LIGHT_SRC,
} as const;

export type BrandLogoVariant = 'full' | 'icon' | 'wordmark';

interface BrandLogoProps {
  size?: 'sm' | 'md' | 'lg';
  showIcon?: boolean;
  variant?: BrandLogoVariant;
  subtitle?: string;
  inverted?: boolean;
}

/**
 * Exact original AY-SMART emblem/icon extracted directly from the brand PDF.
 */
export const AySmartEmblemIcon: React.FC<{
  className?: string;
  surface?: 'square' | 'circle' | 'transparent-light' | 'transparent-dark';
}> = ({ className = 'h-7 w-7', surface = 'square' }) => {
  const src =
    surface === 'circle'
      ? APP_ICON_CIRCLE_SRC
      : surface === 'transparent-light'
        ? APP_EMBLEM_LIGHT_BG_SRC
        : surface === 'transparent-dark'
          ? APP_EMBLEM_DARK_BG_SRC
          : APP_ICON_SRC;

  const shapeClass =
    surface === 'square'
      ? 'rounded-lg object-cover ring-1 ring-white/20 dark:ring-[#F5A800]/30'
      : 'object-contain';

  return (
    <img
      src={src}
      alt="AY-SMART official logo mark"
      decoding="async"
      className={`${className} ${shapeClass}`}
    />
  );
};

/**
 * Standalone SMART ASSETZ Wordmark Text paired with the original AY-SMART icon.
 */
export const BrandWordmarkText: React.FC<{
  size?: 'sm' | 'md' | 'lg';
  subtitle?: string;
  inverted?: boolean;
}> = ({ size = 'sm', subtitle, inverted = false }) => {
  const titleClass =
    size === 'lg'
      ? 'text-lg sm:text-xl leading-none'
      : size === 'md'
        ? 'text-base leading-none'
        : 'text-[13px] sm:text-[15px] leading-none';

  const subTextClass =
    size === 'lg'
      ? 'text-[9px] sm:text-[9.5px]'
      : size === 'md'
        ? 'text-[8px]'
        : 'text-[6.5px] sm:text-[7.5px]';

  return (
    <span className="inline-flex flex-col">
      <span
        className={`font-display font-black tracking-[0.04em] sm:tracking-[0.07em] ${
          inverted ? 'text-white' : 'text-slate-950 dark:text-white'
        } ${titleClass}`}
      >
        SMART{' '}
        <span className={inverted ? 'text-[#F5A800]' : 'text-[#3E0A6E] dark:text-[#E9D5FF]'}>
          <span className="relative inline-block">
            A
            <span
              aria-hidden="true"
              className={`pointer-events-none absolute top-[46%] left-1/2 h-[3.5px] w-[3.5px] -translate-x-1/2 rotate-45 ${
                inverted ? 'bg-white' : 'bg-[#F5A800]'
              }`}
            />
          </span>
          SSETZ
        </span>
      </span>
      <span className="mt-0.5 flex items-center gap-1 sm:gap-1.5">
        <span
          aria-hidden="true"
          className="hidden sm:block h-[2px] w-4 rounded-full bg-gradient-to-r from-[#3E0A6E] to-[#F5A800] dark:from-[#C084FC] dark:to-[#F5A800]"
        />
        <span
          className={`font-display font-bold tracking-[0.1em] sm:tracking-[0.15em] uppercase ${
            inverted ? 'text-purple-100/90' : 'text-slate-800 dark:text-slate-200'
          } ${subTextClass}`}
        >
          BY AY-SMART
        </span>
      </span>
      {subtitle && (
        <span
          className={`mt-0.5 font-mono text-[10px] font-normal ${
            inverted ? 'text-purple-200/75' : 'text-slate-500 dark:text-slate-400'
          }`}
        >
          {subtitle}
        </span>
      )}
    </span>
  );
};

export const BrandLogo: React.FC<BrandLogoProps> = ({
  size = 'sm',
  showIcon = true,
  variant = 'full',
  subtitle,
  inverted = false,
}) => {
  const iconSize =
    size === 'lg'
      ? 'h-10 w-10 sm:h-11 sm:w-11'
      : size === 'md'
        ? 'h-8 w-8 sm:h-9 sm:w-9'
        : 'h-7 w-7 sm:h-8 sm:w-8';

  const renderIcon = variant === 'icon' || (variant === 'full' && showIcon);
  const renderText = variant === 'wordmark' || variant === 'full';

  return (
    <span className="inline-flex items-center gap-1.5 sm:gap-2.5 whitespace-nowrap select-none">
      {renderIcon && <AySmartEmblemIcon className={`${iconSize} shrink-0 shadow-xs`} />}
      {renderText && <BrandWordmarkText size={size} subtitle={subtitle} inverted={inverted} />}
    </span>
  );
};
