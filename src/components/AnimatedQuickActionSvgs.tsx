import React from 'react';

interface SvgIconProps {
  className?: string;
}

/**
 * Animated SVG 1: Land — Isometric surveyed plot with a gently floating golden beacon pin & radar pulse.
 */
export const AnimatedLandSvg: React.FC<SvgIconProps> = ({ className = 'h-7 w-7' }) => (
  <svg
    viewBox="0 0 48 48"
    fill="none"
    xmlns="http://www.w3.org/2000/svg"
    aria-hidden="true"
    className={className}
  >
    {/* Surveyed isometric plot base */}
    <path
      d="M8 31.5L24 24L40 31.5L24 39L8 31.5Z"
      fill="rgba(255,255,255,0.16)"
      stroke="#FFFFFF"
      strokeWidth="2"
      strokeLinejoin="round"
    />
    {/* Boundary survey division lines */}
    <path
      d="M16 27.8L32 35.2M32 27.8L16 35.2"
      stroke="#F5A800"
      strokeWidth="1.4"
      strokeLinecap="round"
      strokeOpacity="0.85"
    />
    {/* Pulsing radar ring on plot center */}
    <ellipse
      cx="24"
      cy="31.5"
      rx="5.5"
      ry="2.6"
      stroke="#F5A800"
      strokeWidth="1.6"
      className="sa-svg-pulse-ring"
    />
    {/* Floating location beacon pin */}
    <g className="sa-svg-float">
      <path
        d="M24 9C19.6 9 16 12.5 16 16.8C16 22.4 24 29.5 24 29.5C24 29.5 32 22.4 32 16.8C32 12.5 28.4 9 24 9Z"
        fill="#F5A800"
        stroke="#FFFFFF"
        strokeWidth="1.8"
        strokeLinejoin="round"
      />
      <circle cx="24" cy="16.5" r="3" fill="#3E0A6E" />
    </g>
  </svg>
);

/**
 * Animated SVG 2: Homes — Architectural residence with glowing golden windows & sparkling roof crest.
 */
export const AnimatedHomesSvg: React.FC<SvgIconProps> = ({ className = 'h-7 w-7' }) => (
  <svg
    viewBox="0 0 48 48"
    fill="none"
    xmlns="http://www.w3.org/2000/svg"
    aria-hidden="true"
    className={className}
  >
    {/* Main architectural silhouette */}
    <path
      d="M10 23.5L24 11.5L38 23.5"
      stroke="#F5A800"
      strokeWidth="2.4"
      strokeLinecap="round"
      strokeLinejoin="round"
    />
    <path
      d="M13 21.5V37.5H35V21.5"
      fill="rgba(255,255,255,0.14)"
      stroke="#FFFFFF"
      strokeWidth="2"
      strokeLinejoin="round"
    />
    {/* Door */}
    <rect
      x="21.5"
      y="29"
      width="5"
      height="8.5"
      rx="1"
      fill="#F5A800"
    />
    {/* Warm animated glowing windows */}
    <g className="sa-svg-glow">
      <rect x="16" y="23.5" width="4.2" height="4.2" rx="0.8" fill="#FDE047" />
      <rect x="27.8" y="23.5" width="4.2" height="4.2" rx="0.8" fill="#FDE047" />
    </g>
    {/* Roof shimmer star */}
    <g className="sa-svg-float">
      <path
        d="M36 9L37 11.5L39.5 12.5L37 13.5L36 16L35 13.5L32.5 12.5L35 11.5L36 9Z"
        fill="#FDE047"
      />
    </g>
  </svg>
);

/**
 * Animated SVG 3: Shortlets — Executive suite key with smooth pendulum sway & golden sparkle.
 */
export const AnimatedShortletsSvg: React.FC<SvgIconProps> = ({ className = 'h-7 w-7' }) => (
  <svg
    viewBox="0 0 48 48"
    fill="none"
    xmlns="http://www.w3.org/2000/svg"
    aria-hidden="true"
    className={className}
  >
    {/* Key ring anchor */}
    <circle cx="17" cy="17" r="4.5" stroke="#FFFFFF" strokeWidth="1.8" strokeOpacity="0.55" />
    {/* Gently swaying luxury key */}
    <g className="sa-svg-sway" style={{ transformOrigin: '17px 17px' }}>
      <circle
        cx="17.5"
        cy="19"
        r="7.5"
        fill="rgba(245,168,0,0.22)"
        stroke="#F5A800"
        strokeWidth="2.3"
      />
      <circle cx="17.5" cy="19" r="2.6" fill="#FFFFFF" />
      <path
        d="M23.5 24.5L36.5 36.5"
        stroke="#FFFFFF"
        strokeWidth="2.6"
        strokeLinecap="round"
      />
      <path
        d="M31.5 32L35 28.5M34.5 34.8L38 31.3"
        stroke="#F5A800"
        strokeWidth="2.4"
        strokeLinecap="round"
      />
    </g>
    {/* Diamond glint */}
    <path
      d="M35 11L36.2 14L39.2 15.2L36.2 16.4L35 19.4L33.8 16.4L30.8 15.2L33.8 14L35 11Z"
      fill="#FDE047"
      className="sa-svg-glow"
    />
  </svg>
);

/**
 * Animated SVG 4: Book Visit — Inspection calendar with animated golden checkmark badge.
 */
export const AnimatedBookVisitSvg: React.FC<SvgIconProps> = ({ className = 'h-7 w-7' }) => (
  <svg
    viewBox="0 0 48 48"
    fill="none"
    xmlns="http://www.w3.org/2000/svg"
    aria-hidden="true"
    className={className}
  >
    {/* Calendar body */}
    <rect
      x="10"
      y="13"
      width="28"
      height="25"
      rx="5"
      fill="rgba(255,255,255,0.14)"
      stroke="#FFFFFF"
      strokeWidth="2"
    />
    {/* Calendar header strip */}
    <path d="M10 20.5H38" stroke="#FFFFFF" strokeWidth="1.8" strokeOpacity="0.85" />
    {/* Binding pins */}
    <path
      d="M17.5 9.5V15.5M30.5 9.5V15.5"
      stroke="#F5A800"
      strokeWidth="2.4"
      strokeLinecap="round"
    />
    {/* Animated verification ring + checkmark */}
    <circle
      cx="24"
      cy="29"
      r="6.2"
      fill="#F5A800"
      className="sa-svg-pulse-ring"
    />
    <path
      d="M21 29.2L23.2 31.4L27.5 26.8"
      stroke="#3E0A6E"
      strokeWidth="2.3"
      strokeLinecap="round"
      strokeLinejoin="round"
      className="sa-svg-float"
    />
  </svg>
);
