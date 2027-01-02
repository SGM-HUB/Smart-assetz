import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import fs from 'fs';
import path from 'path';
import {defineConfig} from 'vite';
import {VitePWA} from 'vite-plugin-pwa';

export default defineConfig(() => {
  return {
    plugins: [
      react(),
      tailwindcss(),
      VitePWA({
        registerType: 'autoUpdate',
        includeAssets: [
          'favicon.ico',
          'apple-touch-icon.png',
          'pwa-192x192.png',
          'pwa-512x512.png',
          'pwa-maskable-512x512.png',
          'playstore/feature-graphic-1024x500.png',
          'brand/ay-smart-icon-square-1024.png',
          'brand/ay-smart-icon-circle-1024.png',
        ],
        manifest: {
          id: '/',
          name: 'Smart Assetz',
          short_name: 'Smart Assetz',
          description:
            'Verified land, residential & commercial properties, student hostels, serviced shortlets, and hotels across Nigeria.',
          theme_color: '#3E0A6E',
          background_color: '#16042B',
          display: 'standalone',
          display_override: ['standalone', 'window-controls-overlay', 'minimal-ui'],
          orientation: 'any',
          scope: '/',
          start_url: '/',
          dir: 'ltr',
          lang: 'en-NG',
          prefer_related_applications: false,
          launch_handler: {
            client_mode: ['navigate-existing', 'auto'],
          },
          edge_side_panel: {
            preferred_width: 420,
          },
          categories: ['business', 'lifestyle', 'finance'],
          icons: [
            {
              src: '/pwa-192x192.png',
              sizes: '192x192',
              type: 'image/png',
              purpose: 'any',
            },
            {
              src: '/pwa-512x512.png',
              sizes: '512x512',
              type: 'image/png',
              purpose: 'any',
            },
            {
              src: '/pwa-maskable-512x512.png',
              sizes: '512x512',
              type: 'image/png',
              purpose: 'maskable',
            },
          ],
          screenshots: [
            {
              src: '/playstore/feature-graphic-1024x500.png',
              sizes: '1024x500',
              type: 'image/png',
              form_factor: 'wide',
              label: 'Smart Assetz Desktop, Tablet & Web Marketplace',
            },
            {
              src: '/playstore/screenshot-1-home.png',
              sizes: '1080x1920',
              type: 'image/png',
              form_factor: 'narrow',
              label: 'Smart Assetz Home & Quick Services',
            },
            {
              src: '/playstore/screenshot-2-verification.png',
              sizes: '1080x1920',
              type: 'image/png',
              form_factor: 'narrow',
              label: 'GPS, Street View & Title Verification Scorecard',
            },
            {
              src: '/playstore/screenshot-3-booking.png',
              sizes: '1080x1920',
              type: 'image/png',
              form_factor: 'narrow',
              label: 'Escrow-Protected Shortlet, Hotel & Inspection Booking',
            },
            {
              src: '/playstore/screenshot-4-tour.png',
              sizes: '1080x1920',
              type: 'image/png',
              form_factor: 'narrow',
              label: '360° Virtual Tours & Multi-Currency Calculator',
            },
            {
              src: '/playstore/screenshot-5-partner.png',
              sizes: '1080x1920',
              type: 'image/png',
              form_factor: 'narrow',
              label: 'Partner Onboarding, KYC & Paystack Plans',
            },
          ],
          shortcuts: [
            {
              name: 'Shortlets',
              short_name: 'Shortlets',
              url: '/shortlets',
              icons: [{src: '/pwa-192x192.png', sizes: '192x192', type: 'image/png'}],
            },
            {
              name: 'Hotels',
              short_name: 'Hotels',
              url: '/hotels',
              icons: [{src: '/pwa-192x192.png', sizes: '192x192', type: 'image/png'}],
            },
            {
              name: 'Land & Titles',
              short_name: 'Land',
              url: '/land',
              icons: [{src: '/pwa-192x192.png', sizes: '192x192', type: 'image/png'}],
            },
            {
              name: 'Reward Wallet',
              short_name: 'Wallet',
              url: '/wallet',
              icons: [{src: '/pwa-192x192.png', sizes: '192x192', type: 'image/png'}],
            },
          ],
        } as Record<string, unknown>,
        workbox: {
          maximumFileSizeToCacheInBytes: 6 * 1024 * 1024,
          globPatterns: ['**/*.{js,css,html,ico,png,svg,woff2}'],
          globIgnores: ['**/assets/aistudio/**'],
          cleanupOutdatedCaches: true,
          clientsClaim: true,
          skipWaiting: true,
          navigateFallback: 'index.html',
          navigateFallbackDenylist: [/^\/api\//, /^\/\.well-known\//, /^\/assets\//, /^\/firebase-messaging-sw\.js$/, /\.[a-zA-Z0-9]+$/],
          runtimeCaching: [
            {
              urlPattern: /^https:\/\/fonts\.googleapis\.com\/.*/i,
              handler: 'CacheFirst',
              options: {
                cacheName: 'google-fonts-cache',
                expiration: {maxEntries: 10, maxAgeSeconds: 60 * 60 * 24 * 365},
                cacheableResponse: {statuses: [0, 200]},
              },
            },
            {
              urlPattern: /^https:\/\/fonts\.gstatic\.com\/.*/i,
              handler: 'CacheFirst',
              options: {
                cacheName: 'gstatic-fonts-cache',
                expiration: {maxEntries: 10, maxAgeSeconds: 60 * 60 * 24 * 365},
                cacheableResponse: {statuses: [0, 200]},
              },
            },
            {
              urlPattern: /\/(?:assets|src\/assets)\/.*\.(?:png|jpe?g|webp|svg)$/i,
              handler: 'StaleWhileRevalidate',
              options: {
                cacheName: 'smart-assetz-media-cache',
                expiration: {maxEntries: 60, maxAgeSeconds: 60 * 60 * 24 * 30},
                cacheableResponse: {statuses: [0, 200]},
              },
            },
          ],
        },
        devOptions: {
          enabled: true,
          type: 'module',
        },
      }),
      // Copies src/assets into dist/ so root-relative URLs like
      // "/src/assets/images/..." (e.g. generate_image output) still resolve
      // in production builds. Do not remove.
      {
        name: 'copy-unbundled-src-assets',
        apply: 'build',
        closeBundle(error?: Error): void {
          if (error) {
            return;
          }
          const rootDir = import.meta.dirname || __dirname;
          const distDir = path.resolve(rootDir, 'dist');
          const srcAssets = path.resolve(rootDir, 'src/assets');
          const distAssets = path.resolve(distDir, 'src/assets');
          if (fs.existsSync(distDir) && fs.existsSync(srcAssets)) {
            fs.cpSync(srcAssets, distAssets, {recursive: true, force: true});
          }
          // Prune unused chat-upload attachments from dist/assets/aistudio so Cloudflare Pages
          // stays well under the 25 MiB per-file limit and never publishes private chat screenshots.
          const allowedAiStudioAssets = new Set([
            'A500F4A4-FF84-4A8E-884D-6A0D29538C34_e064ba1a.jpeg',
          ]);
          const distAiStudioDir = path.resolve(distDir, 'assets/aistudio');
          if (fs.existsSync(distAiStudioDir)) {
            for (const entry of fs.readdirSync(distAiStudioDir)) {
              if (!allowedAiStudioAssets.has(entry)) {
                fs.rmSync(path.join(distAiStudioDir, entry), {recursive: true, force: true});
              }
            }
          }
        },
      },
    ],
    resolve: {
      alias: {
        '@': path.resolve(import.meta.dirname || __dirname, '.'),
      },
    },
    optimizeDeps: {
      include: [
        'react',
        'react-dom',
        'react-dom/client',
        'lucide-react',
        'firebase/app',
        'firebase/auth',
        'firebase/firestore',
        'firebase/messaging',
        'firebase/storage',
        'firebase/analytics',
      ],
    },
    server: {
      host: '0.0.0.0',
      port: 3000,
      allowedHosts: true as const,
      // HMR is disabled in AI Studio via DISABLE_HMR env var.
      // Do not modify—file watching is disabled to prevent flickering during agent edits.
      hmr: process.env.DISABLE_HMR !== 'true',
      // Disable file watching when DISABLE_HMR is true to save CPU during agent edits.
      watch: process.env.DISABLE_HMR === 'true' ? null : {},
    },
  };
});
