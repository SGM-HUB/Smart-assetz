export interface AvatarPreset {
  id: string;
  label: string;
  accent: string;
  dataUri: string;
}

const encodeSvg = (svg: string) =>
  `data:image/svg+xml;utf8,${encodeURIComponent(svg.replace(/\s+/g, ' ').trim())}`;

export const AVATAR_PRESETS: AvatarPreset[] = [
  {
    id: 'violet-exec',
    label: 'Executive Violet',
    accent: '#5B21B6',
    dataUri: encodeSvg(`
      <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 128 128">
        <defs>
          <linearGradient id="g1" x1="0" y1="0" x2="1" y2="1">
            <stop offset="0%" stop-color="#5B21B6"/>
            <stop offset="100%" stop-color="#311068"/>
          </linearGradient>
        </defs>
        <rect width="128" height="128" rx="64" fill="url(#g1)"/>
        <circle cx="64" cy="48" r="22" fill="#FDE68A"/>
        <path d="M24 114c4-22 19-34 40-34s36 12 40 34" fill="#DDD6FE"/>
        <circle cx="96" cy="30" r="10" fill="#10B981"/>
      </svg>
    `),
  },
  {
    id: 'emerald-investor',
    label: 'Emerald Investor',
    accent: '#059669',
    dataUri: encodeSvg(`
      <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 128 128">
        <defs>
          <linearGradient id="g2" x1="0" y1="0" x2="1" y2="1">
            <stop offset="0%" stop-color="#059669"/>
            <stop offset="100%" stop-color="#064E3B"/>
          </linearGradient>
        </defs>
        <rect width="128" height="128" rx="64" fill="url(#g2)"/>
        <circle cx="64" cy="48" r="22" fill="#FEF3C7"/>
        <path d="M24 114c4-22 19-34 40-34s36 12 40 34" fill="#A7F3D0"/>
        <circle cx="96" cy="30" r="10" fill="#7C3AED"/>
      </svg>
    `),
  },
  {
    id: 'gold-landlord',
    label: 'Landlord Gold',
    accent: '#D97706',
    dataUri: encodeSvg(`
      <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 128 128">
        <defs>
          <linearGradient id="g3" x1="0" y1="0" x2="1" y2="1">
            <stop offset="0%" stop-color="#1E1B4B"/>
            <stop offset="100%" stop-color="#4C1D95"/>
          </linearGradient>
        </defs>
        <rect width="128" height="128" rx="64" fill="url(#g3)"/>
        <circle cx="64" cy="48" r="22" fill="#FCD34D"/>
        <path d="M24 114c4-22 19-34 40-34s36 12 40 34" fill="#FDE68A"/>
        <path d="M44 28l20-10 20 10" stroke="#F59E0B" stroke-width="5" fill="none" stroke-linecap="round"/>
      </svg>
    `),
  },
  {
    id: 'campus-scholar',
    label: 'Campus Scholar',
    accent: '#2563EB',
    dataUri: encodeSvg(`
      <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 128 128">
        <defs>
          <linearGradient id="g4" x1="0" y1="0" x2="1" y2="1">
            <stop offset="0%" stop-color="#1D4ED8"/>
            <stop offset="100%" stop-color="#0F172A"/>
          </linearGradient>
        </defs>
        <rect width="128" height="128" rx="64" fill="url(#g4)"/>
        <circle cx="64" cy="50" r="21" fill="#FDBA74"/>
        <path d="M24 114c4-22 19-34 40-34s36 12 40 34" fill="#BFDBFE"/>
        <polygon points="64,14 96,26 64,38 32,26" fill="#38BDF8"/>
      </svg>
    `),
  },
  {
    id: 'hospitality-host',
    label: 'Shortlet & Hotel Host',
    accent: '#0D9488',
    dataUri: encodeSvg(`
      <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 128 128">
        <defs>
          <linearGradient id="g5" x1="0" y1="0" x2="1" y2="1">
            <stop offset="0%" stop-color="#0F766E"/>
            <stop offset="100%" stop-color="#134E4A"/>
          </linearGradient>
        </defs>
        <rect width="128" height="128" rx="64" fill="url(#g5)"/>
        <circle cx="64" cy="48" r="22" fill="#E0F2FE"/>
        <path d="M24 114c4-22 19-34 40-34s36 12 40 34" fill="#99F6E4"/>
        <rect x="86" y="20" width="20" height="20" rx="6" fill="#F59E0B"/>
      </svg>
    `),
  },
  {
    id: 'smart-ride-vip',
    label: 'Smart Ride VIP',
    accent: '#4F46E5',
    dataUri: encodeSvg(`
      <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 128 128">
        <defs>
          <linearGradient id="g6" x1="0" y1="0" x2="1" y2="1">
            <stop offset="0%" stop-color="#0F172A"/>
            <stop offset="100%" stop-color="#3B0764"/>
          </linearGradient>
        </defs>
        <rect width="128" height="128" rx="64" fill="url(#g6)"/>
        <circle cx="64" cy="48" r="22" fill="#F3E8FF"/>
        <path d="M24 114c4-22 19-34 40-34s36 12 40 34" fill="#C4B5FD"/>
        <circle cx="96" cy="96" r="14" fill="#059669"/>
      </svg>
    `),
  },
];

export const DEFAULT_GUEST_AVATAR = AVATAR_PRESETS[0].dataUri;
