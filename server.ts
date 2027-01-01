import crypto from 'node:crypto';
import fs from 'node:fs';
import http from 'node:http';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import dotenv from 'dotenv';
import express, { type NextFunction, type Request, type Response } from 'express';
import { applicationDefault, getApps, initializeApp } from 'firebase-admin/app';
import { getAuth as getAdminAuth } from 'firebase-admin/auth';
import { FieldValue, getFirestore as getAdminFirestore } from 'firebase-admin/firestore';
import { getMessaging as getAdminMessaging } from 'firebase-admin/messaging';

dotenv.config();

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const firebaseConfigPath = path.join(__dirname, 'firebase-applet-config.json');
const firebaseConfig = JSON.parse(fs.readFileSync(firebaseConfigPath, 'utf8')) as {
  projectId: string;
  storageBucket?: string;
  firestoreDatabaseId: string;
};

const adminApp =
  getApps().length > 0
    ? getApps()[0]
    : initializeApp({
        credential: applicationDefault(),
        projectId: firebaseConfig.projectId,
        storageBucket: firebaseConfig.storageBucket,
      });

const adminAuth = getAdminAuth(adminApp);
const adminDb = getAdminFirestore(adminApp, firebaseConfig.firestoreDatabaseId);
const adminMessaging = getAdminMessaging(adminApp);

const BOOTSTRAP_ADMIN_EMAIL = 'supportgroupmobilization@gmail.com';
const OTP_EXPIRY_MS = 10 * 60 * 1000;
const OTP_COOLDOWN_MS = 60 * 1000;
const OTP_MAX_ATTEMPTS = 5;

interface AuthenticatedRequest extends Request {
  authUser?: {
    uid: string;
    email: string;
    emailVerified: boolean;
  };
}

function hashOtp(uid: string, code: string): string {
  return crypto.createHash('sha256').update(`${uid}:${code}`).digest('hex');
}

function getOtpSigningKey(): string {
  return (
    process.env.OTP_SIGNING_SECRET?.trim() ||
    process.env.RESEND_API_KEY?.trim() ||
    process.env.EMAIL_API_KEY?.trim() ||
    `smartassetz:${firebaseConfig.projectId}:${firebaseConfig.firestoreDatabaseId}`
  );
}

function createSignedOtpChallenge(uid: string, otpHash: string, expiresAtMs: number): string {
  const payload = Buffer.from(
    JSON.stringify({ uid, otpHash, exp: expiresAtMs }),
    'utf8'
  ).toString('base64url');
  const sig = crypto.createHmac('sha256', getOtpSigningKey()).update(payload).digest('base64url');
  return `${payload}.${sig}`;
}

function verifySignedOtpChallenge(
  token: string,
  expectedUid: string,
  code: string
): { valid: boolean; reason?: string } {
  const parts = token.split('.');
  if (parts.length !== 2) return { valid: false, reason: 'Invalid verification session.' };
  const [payload, sig] = parts;
  const expectedSig = crypto
    .createHmac('sha256', getOtpSigningKey())
    .update(payload)
    .digest('base64url');
  const sigBuf = Buffer.from(sig);
  const expBuf = Buffer.from(expectedSig);
  if (sigBuf.length !== expBuf.length || !crypto.timingSafeEqual(sigBuf, expBuf)) {
    return { valid: false, reason: 'Invalid verification token.' };
  }
  try {
    const parsed = JSON.parse(Buffer.from(payload, 'base64url').toString('utf8')) as {
      uid?: string;
      otpHash?: string;
      exp?: number;
    };
    if (parsed.uid !== expectedUid) {
      return { valid: false, reason: 'Verification token does not match signed-in account.' };
    }
    if (!parsed.exp || Date.now() > parsed.exp) {
      return { valid: false, reason: 'Verification code expired. Request a fresh code.' };
    }
    if (hashOtp(expectedUid, code) !== parsed.otpHash) {
      return { valid: false, reason: 'Invalid verification code. Please check and try again.' };
    }
    return { valid: true };
  } catch {
    return { valid: false, reason: 'Malformed verification token.' };
  }
}

function isPermissionOrIamError(err: unknown): boolean {
  const msg = err instanceof Error ? err.message : String(err);
  const code = typeof err === 'object' && err !== null && 'code' in err ? String((err as { code?: unknown }).code) : '';
  return (
    code === '7' ||
    code === 'permission-denied' ||
    msg.includes('PERMISSION_DENIED') ||
    msg.includes('Missing or insufficient permissions') ||
    msg.includes('Could not load the default credentials')
  );
}

async function requireAuth(req: AuthenticatedRequest, res: Response, next: NextFunction) {
  const header = req.headers.authorization || '';
  const token = header.startsWith('Bearer ') ? header.slice(7).trim() : '';
  if (!token) {
    res.status(401).json({ error: 'Authentication Bearer token required.' });
    return;
  }
  try {
    const decoded = await adminAuth.verifyIdToken(token);
    req.authUser = {
      uid: decoded.uid,
      email: (decoded.email || '').toLowerCase(),
      emailVerified: Boolean(decoded.email_verified),
    };
    next();
  } catch (err) {
    res.status(401).json({
      error: err instanceof Error ? err.message : 'Invalid or expired Firebase ID token.',
    });
  }
}

async function isAdminUid(uid: string, email: string): Promise<boolean> {
  if (email.toLowerCase() === BOOTSTRAP_ADMIN_EMAIL) return true;
  try {
    const userSnap = await adminDb.collection('users').doc(uid).get();
    if (userSnap.exists && userSnap.data()?.role === 'ADMIN') return true;
    const adminSnap = await adminDb.collection('admins').doc(uid).get();
    return adminSnap.exists;
  } catch {
    return false;
  }
}

function expandDateRangeIso(checkIn: string, checkOut: string): string[] | null {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(checkIn) || !/^\d{4}-\d{2}-\d{2}$/.test(checkOut)) {
    return null;
  }
  const start = new Date(`${checkIn}T00:00:00Z`);
  const end = new Date(`${checkOut}T00:00:00Z`);
  if (Number.isNaN(start.getTime()) || Number.isNaN(end.getTime())) return null;
  const diffDays = Math.round((end.getTime() - start.getTime()) / 86400000);
  if (diffDays <= 0 || diffDays > 366) return null;
  const dates: string[] = [];
  for (let i = 0; i < diffDays; i++) {
    dates.push(new Date(start.getTime() + i * 86400000).toISOString().slice(0, 10));
  }
  return dates;
}

type SupportedFxCode = 'NGN' | 'USD' | 'GBP' | 'EUR';
type FxFeedSource = 'exchangerate_api' | 'open_er_api' | 'reference_fallback';

interface CachedFxPayload {
  base: 'NGN';
  rates: Record<SupportedFxCode, number>;
  source: FxFeedSource;
  providerLabel: string;
  keyConfigured: boolean;
  updatedAt: string;
  nextRefreshAt: string;
  fetchedAtMs: number;
}

const FX_CACHE_TTL_MS = 15 * 60 * 1000;
const FX_REFRESH_COOLDOWN_MS = 30 * 1000;
const REFERENCE_NGN_RATES: Record<SupportedFxCode, number> = {
  NGN: 1,
  USD: 1 / 1600,
  GBP: 1 / 2030,
  EUR: 1 / 1720,
};

let fxRatesCache: CachedFxPayload | null = null;

function extractNormalizedNgnRates(
  rawRates: Record<string, unknown> | undefined
): Record<SupportedFxCode, number> | null {
  if (!rawRates || typeof rawRates !== 'object') return null;
  const usd = Number(rawRates.USD);
  const gbp = Number(rawRates.GBP);
  const eur = Number(rawRates.EUR);
  if (
    !Number.isFinite(usd) ||
    usd <= 0 ||
    !Number.isFinite(gbp) ||
    gbp <= 0 ||
    !Number.isFinite(eur) ||
    eur <= 0
  ) {
    return null;
  }
  return {
    NGN: 1,
    USD: Number(usd.toFixed(8)),
    GBP: Number(gbp.toFixed(8)),
    EUR: Number(eur.toFixed(8)),
  };
}

async function fetchLiveNgnRates(forceRefresh = false): Promise<CachedFxPayload> {
  const now = Date.now();
  const apiKey = process.env.EXCHANGE_RATE_API_KEY?.trim() || '';
  const keyConfigured = Boolean(apiKey);

  if (fxRatesCache) {
    const cacheValid = now - fxRatesCache.fetchedAtMs < FX_CACHE_TTL_MS;
    const withinCooldown = forceRefresh && now - fxRatesCache.fetchedAtMs < FX_REFRESH_COOLDOWN_MS;
    if ((cacheValid && !forceRefresh) || withinCooldown) {
      return { ...fxRatesCache, keyConfigured };
    }
  }

  // 1. Primary keyed feed when EXCHANGE_RATE_API_KEY is configured in hosting env
  if (apiKey) {
    try {
      const upstream = await fetch(
        `https://v6.exchangerate-api.com/v6/${encodeURIComponent(apiKey)}/latest/NGN`,
        { signal: AbortSignal.timeout(6000) }
      );
      if (upstream.ok) {
        const data = (await upstream.json()) as {
          result?: string;
          conversion_rates?: Record<string, unknown>;
        };
        const normalized = extractNormalizedNgnRates(data.conversion_rates);
        if (data.result === 'success' && normalized) {
          fxRatesCache = {
            base: 'NGN',
            rates: normalized,
            source: 'exchangerate_api',
            providerLabel: 'ExchangeRate-API Live',
            keyConfigured: true,
            updatedAt: new Date(now).toISOString(),
            nextRefreshAt: new Date(now + FX_CACHE_TTL_MS).toISOString(),
            fetchedAtMs: now,
          };
          return fxRatesCache;
        }
      }
    } catch {
      // Fall through cleanly to keyless open feed or reference fallback
    }
  }

  // 2. Open live NGN daily FX feed when secret key is not yet set or keyed upstream is unavailable
  try {
    const openResp = await fetch('https://open.er-api.com/v6/latest/NGN', {
      signal: AbortSignal.timeout(6000),
    });
    if (openResp.ok) {
      const data = (await openResp.json()) as {
        result?: string;
        rates?: Record<string, unknown>;
      };
      const normalized = extractNormalizedNgnRates(data.rates);
      if (data.result === 'success' && normalized) {
        fxRatesCache = {
          base: 'NGN',
          rates: normalized,
          source: 'open_er_api',
          providerLabel: 'Open Exchange Feed (Live)',
          keyConfigured,
          updatedAt: new Date(now).toISOString(),
          nextRefreshAt: new Date(now + FX_CACHE_TTL_MS).toISOString(),
          fetchedAtMs: now,
        };
        return fxRatesCache;
      }
    }
  } catch {
    // Fall back safely to cached or reference rates
  }

  if (fxRatesCache) {
    return { ...fxRatesCache, keyConfigured };
  }

  return {
    base: 'NGN',
    rates: REFERENCE_NGN_RATES,
    source: 'reference_fallback',
    providerLabel: 'Market Reference Rate',
    keyConfigured,
    updatedAt: new Date(now).toISOString(),
    nextRefreshAt: new Date(now + 5 * 60 * 1000).toISOString(),
    fetchedAtMs: now,
  };
}

function rangesOverlap(aStart: string, aEnd: string, bStart: string, bEnd: string): boolean {
  return aStart < bEnd && bStart < aEnd;
}

function escapeHtml(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function getResendApiKey(): string {
  return process.env.RESEND_API_KEY?.trim() || process.env.EMAIL_API_KEY?.trim() || '';
}

function getPublicAppUrl(req?: Request): string {
  const envUrl = process.env.APP_URL?.trim();
  if (envUrl) {
    return envUrl.replace(/\/+$/, '');
  }
  const forwardedHost = String(req?.headers['x-forwarded-host'] || req?.headers.host || '')
    .split(',')[0]
    .trim();
  const forwardedProto = String(req?.headers['x-forwarded-proto'] || '')
    .split(',')[0]
    .trim();
  if (forwardedHost) {
    const isLocal = /^(localhost|127\.0\.0\.1)(:\d+)?$/i.test(forwardedHost);
    const proto = forwardedProto || (isLocal ? 'http' : 'https');
    return `${proto}://${forwardedHost}`.replace(/\/+$/, '');
  }
  return 'https://app.aysmartinvestmentltd.com';
}

function getEmailPublicUrl(req?: Request): string {
  const raw = getPublicAppUrl(req);
  if (/^https:\/\/(?!127\.0\.0\.1|localhost)/i.test(raw)) {
    return raw;
  }
  return 'https://app.aysmartinvestmentltd.com';
}

function buildSmartAssetzEmailLayout(params: {
  publicBaseUrl: string;
  preheader: string;
  eyebrow: string;
  title: string;
  bodyHtml: string;
  ctaLabel?: string;
  ctaUrl?: string;
  footerNote?: string;
  heroImageUrl?: string;
}): string {
  const baseUrl = params.publicBaseUrl.replace(/\/+$/, '');
  const circularLogoUrl = `${baseUrl}/brand/ay-smart-icon-circle-1024.png`;
  const artworkUrl = params.heroImageUrl || `${baseUrl}/playstore/feature-graphic-1024x500.png`;
  const safePreheader = escapeHtml(params.preheader);
  const safeTitle = escapeHtml(params.title);
  const safeCtaUrl = params.ctaUrl ? escapeHtml(params.ctaUrl) : escapeHtml(baseUrl);
  const safeFooter = escapeHtml(
    params.footerNote ||
      'SMART ASSETZ · AY SMART INVESTMENT LIMITED (RC-7893029) · info@aysmartinvestmentltd.com'
  );

  const ctaHtml =
    params.ctaLabel && params.ctaUrl
      ? `<table role="presentation" cellpadding="0" cellspacing="0" border="0" align="center" style="margin:26px auto 8px;">
          <tr>
            <td align="center" bgcolor="#0D0218" style="border-radius:999px;background-color:#0D0218;">
              <a href="${safeCtaUrl}" target="_blank" rel="noopener noreferrer" style="display:inline-block;padding:15px 46px;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Helvetica,Arial,sans-serif;font-size:13px;font-weight:800;color:#FFFFFF;text-decoration:none;border-radius:999px;letter-spacing:1.1px;text-transform:uppercase;">
                ${escapeHtml(params.ctaLabel)}
              </a>
            </td>
          </tr>
        </table>`
      : '';

  const fallbackStripHtml =
    params.ctaUrl
      ? `<tr>
          <td align="center" bgcolor="#EBD8FF" style="background-color:#EBD8FF;padding:18px 24px 20px;">
            <p style="margin:0;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Helvetica,Arial,sans-serif;font-size:12px;line-height:1.5;color:#1A082E;">
              If you&apos;re having trouble viewing the button above,
              <a href="${safeCtaUrl}" target="_blank" rel="noopener noreferrer" style="color:#4C1D95;font-weight:700;text-decoration:underline;">please click this link instead.</a>
            </p>
          </td>
        </tr>`
      : '';

  return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width,initial-scale=1.0" />
  <meta name="color-scheme" content="light" />
  <meta name="supported-color-schemes" content="light" />
  <title>${safeTitle}</title>
</head>
<body style="margin:0;padding:0;background-color:#F8F7FC;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Helvetica,Arial,sans-serif;color:#140424;">
  <span style="display:none!important;visibility:hidden;mso-hide:all;font-size:1px;line-height:1px;max-height:0;max-width:0;opacity:0;overflow:hidden;">${safePreheader}</span>
  <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="background-color:#F8F7FC;padding:24px 12px 32px;">
    <tr>
      <td align="center">
        <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="max-width:560px;overflow:hidden;border-radius:4px;">
          <tr>
            <td align="center" bgcolor="#EBD8FF" style="background-color:#EBD8FF;background:linear-gradient(180deg,#EBD8FF 0%,#E3C6FF 50%,#49AC8B 83%,#3C9B7D 100%);padding:36px 28px 30px;">
              <!-- Exact Centered Circular Emblem Mark -->
              <table role="presentation" cellpadding="0" cellspacing="0" border="0" align="center" style="margin:0 auto;">
                <tr>
                  <td align="center">
                    <img src="${escapeHtml(circularLogoUrl)}" alt="SMART ASSETZ" width="40" height="40" style="display:block;width:40px;height:40px;border-radius:50%;border:0;outline:none;text-decoration:none;" />
                  </td>
                </tr>
              </table>

              <!-- Bold Centered Display Title -->
              <h1 style="margin:18px 0 14px;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Helvetica,Arial,sans-serif;font-size:36px;line-height:1.12;font-weight:900;letter-spacing:-0.9px;color:#0E021C;text-align:center;">
                ${safeTitle}
              </h1>

              <!-- Centered Concise Copy -->
              <div style="margin:0 auto;max-width:400px;text-align:center;color:#140424;font-size:14px;line-height:1.58;font-weight:700;">
                ${params.bodyHtml}
              </div>

              <!-- Centered Solid Dark Pill CTA Button -->
              ${ctaHtml}

              <!-- Framed Brand Feature Artwork on Lower Gradient Band -->
              <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="margin-top:34px;">
                <tr>
                  <td align="center" style="padding:0 6px;">
                    <img src="${escapeHtml(artworkUrl)}" alt="SMART ASSETZ — Verified Land, Homes, Hostels, Shortlets &amp; Hotels" width="480" style="display:block;width:100%;max-width:480px;height:auto;border-radius:6px;border:0;box-shadow:0 12px 28px rgba(14,2,28,0.24);" />
                  </td>
                </tr>
              </table>
            </td>
          </tr>
          ${fallbackStripHtml}
        </table>

        <!-- Compact Neutral Legal Footer -->
        <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="max-width:560px;margin-top:16px;">
          <tr>
            <td align="center" style="padding:0 16px;">
              <p style="margin:0 0 4px;font-size:11px;line-height:1.5;color:#64748B;">${safeFooter}</p>
              <p style="margin:0;font-size:11px;color:#94A3B8;">
                Verified Land, Homes, Student Hostels, Shortlets &amp; Hotels ·
                <a href="${escapeHtml(baseUrl)}" style="color:#5B21B6;text-decoration:none;font-weight:600;">app.aysmartinvestmentltd.com</a>
              </p>
            </td>
          </tr>
        </table>
      </td>
    </tr>
  </table>
</body>
</html>`;
}

function htmlToPlainText(html: string): string {
  return html
    .replace(/<style[\s\S]*?<\/style>/gi, ' ')
    .replace(/<[^>]+>/g, ' ')
    .replace(/&nbsp;/gi, ' ')
    .replace(/&amp;/gi, '&')
    .replace(/&lt;/gi, '<')
    .replace(/&gt;/gi, '>')
    .replace(/\s+/g, ' ')
    .trim();
}

async function sendTransactionalEmail(params: {
  to: string;
  subject: string;
  html: string;
  text?: string;
}): Promise<{ sent: boolean; provider: string; error?: string }> {
  const apiKey = getResendApiKey();
  const provider = (process.env.EMAIL_PROVIDER || 'resend').toLowerCase();
  const fromAddress =
    process.env.EMAIL_FROM?.trim() || 'SMART ASSETZ <noreply@aysmartinvestmentltd.com>';
  const replyToEmail = 'info@aysmartinvestmentltd.com';
  const plainText = params.text || htmlToPlainText(params.html);

  if (!apiKey) {
    return {
      sent: false,
      provider: 'none',
      error: 'Transactional email delivery is temporarily unavailable.',
    };
  }

  if (provider === 'brevo') {
    const resp = await fetch('https://api.brevo.com/v3/smtp/email', {
      method: 'POST',
      headers: {
        'api-key': apiKey,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        sender: { name: 'SMART ASSETZ', email: fromAddress.replace(/.*<|>.*$/g, '') },
        replyTo: { name: 'SMART ASSETZ Support', email: replyToEmail },
        to: [{ email: params.to }],
        subject: params.subject,
        htmlContent: params.html,
        textContent: plainText,
      }),
    });
    if (!resp.ok) {
      const txt = await resp.text();
      return { sent: false, provider: 'brevo', error: txt };
    }
    return { sent: true, provider: 'brevo' };
  }

  const resp = await fetch('https://api.resend.com/emails', {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${apiKey}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      from: fromAddress,
      reply_to: replyToEmail,
      to: [params.to],
      subject: params.subject,
      html: params.html,
      text: plainText,
    }),
  });
  if (!resp.ok) {
    const txt = await resp.text();
    return { sent: false, provider: 'resend', error: txt };
  }
  return { sent: true, provider: 'resend' };
}

async function sendOtpEmail(
  recipientEmail: string,
  code: string,
  publicBaseUrl = 'https://app.aysmartinvestmentltd.com',
  verificationLink?: string
): Promise<{ sent: boolean; provider: string; error?: string }> {
  const safeCode = escapeHtml(code);
  const subject = 'Last step—confirm your SMART ASSETZ email';
  const html = buildSmartAssetzEmailLayout({
    publicBaseUrl,
    preheader: `Thanks for signing up to Smart Assetz. Confirm your email or enter code ${code} to activate your account.`,
    eyebrow: 'Account Verification',
    title: 'Nearly there',
    bodyHtml: `
      <p style="margin:0 0 18px;color:#140424;font-size:14px;font-weight:700;line-height:1.55;">
        Thanks for signing up to Smart Assetz. Confirm your email now to activate your account, and you&apos;ll be all set.
      </p>
      <div style="margin:0 auto 6px;display:inline-block;padding:10px 24px;background-color:rgba(255,255,255,0.78);border:1.5px solid #3E0A6E;border-radius:14px;font-size:24px;font-weight:900;letter-spacing:8px;color:#1B0436;">
        ${safeCode}
      </div>
      <p style="margin:6px 0 0;color:#2E1065;font-size:11px;font-weight:600;line-height:1.45;">
        Or enter this 6-digit code in the app (expires in 10 minutes).
      </p>
    `,
    ctaLabel: verificationLink ? 'CONFIRM EMAIL' : 'OPEN SMART ASSETZ',
    ctaUrl: verificationLink || `${publicBaseUrl.replace(/\/+$/, '')}/account`,
  });
  const text = `SMART ASSETZ — Nearly there\n\nThanks for signing up to Smart Assetz. Confirm your email now to activate your account, and you'll be all set.\n\nYour 6-digit verification code: ${code} (expires in 10 minutes)\n${verificationLink ? `\nConfirm Email: ${verificationLink}\n` : ''}\nSupport: info@aysmartinvestmentltd.com`;
  return sendTransactionalEmail({ to: recipientEmail, subject, html, text });
}

async function sendPasswordResetEmailViaResend(
  recipientEmail: string,
  resetLink: string,
  publicBaseUrl = 'https://app.aysmartinvestmentltd.com'
): Promise<{ sent: boolean; provider: string; error?: string }> {
  const subject = 'Reset your SMART ASSETZ password';
  const html = buildSmartAssetzEmailLayout({
    publicBaseUrl,
    preheader: 'Tap the Reset Password button inside to set a new password for your SMART ASSETZ account.',
    eyebrow: 'Account Security',
    title: 'Reset password',
    bodyHtml: `
      <p style="margin:0 0 12px;color:#140424;font-size:14px;font-weight:700;line-height:1.55;">
        We received a request to reset your Smart Assetz password. Tap the button below to choose a new password and get right back in.
      </p>
      <p style="margin:0;color:#2E1065;font-size:12px;font-weight:600;line-height:1.5;">
        If you didn&apos;t request this, you can safely ignore this email—your account remains secure.
      </p>
    `,
    ctaLabel: 'RESET PASSWORD',
    ctaUrl: resetLink,
  });
  const text = `SMART ASSETZ — Reset password\n\nTap this secure link to choose a new password:\n${resetLink}\n\nIf you didn't request this, safely ignore this message.\nSupport: info@aysmartinvestmentltd.com`;
  return sendTransactionalEmail({ to: recipientEmail, subject, html, text });
}

interface RateLimitBucket {
  count: number;
  resetAtMs: number;
}

const rateLimitStore = new Map<string, RateLimitBucket>();

function getClientIp(req: Request): string {
  const forwarded = String(req.headers['x-forwarded-for'] || '').split(',')[0].trim();
  return forwarded || req.ip || req.socket.remoteAddress || 'unknown';
}

function createRateLimiter(options: { windowMs: number; max: number; keyPrefix: string }) {
  return (req: Request, res: Response, next: NextFunction) => {
    const now = Date.now();
    const key = `${options.keyPrefix}:${getClientIp(req)}`;
    const existing = rateLimitStore.get(key);
    if (!existing || now > existing.resetAtMs) {
      rateLimitStore.set(key, { count: 1, resetAtMs: now + options.windowMs });
      if (rateLimitStore.size > 5000) {
        for (const [k, v] of rateLimitStore.entries()) {
          if (now > v.resetAtMs) rateLimitStore.delete(k);
        }
      }
      next();
      return;
    }
    if (existing.count >= options.max) {
      const retryAfterSec = Math.max(1, Math.ceil((existing.resetAtMs - now) / 1000));
      res.setHeader('Retry-After', String(retryAfterSec));
      res.status(429).json({
        error: `Too many requests. Please wait ${retryAfterSec}s before trying again.`,
        retryAfterSec,
      });
      return;
    }
    existing.count += 1;
    next();
  };
}

function isPaystackLiveMode(): boolean {
  const modeEnv = (process.env.PAYSTACK_MODE || '').trim().toLowerCase();
  const secret = process.env.PAYSTACK_SECRET_KEY?.trim() || '';
  if (modeEnv === 'live') return true;
  if (modeEnv === 'test') return false;
  return secret.startsWith('sk_live_');
}

const WHATSAPP_CONCIERGE_DIGITS = '2348063844056';

function buildServerWhatsAppBackupUrl(message: string): string {
  return `https://wa.me/${WHATSAPP_CONCIERGE_DIGITS}?text=${encodeURIComponent(message)}`;
}

function getConfiguredPlayFingerprints(): string[] {
  const raw = (process.env.ANDROID_PLAY_SHA256_FINGERPRINTS || '').trim();
  if (raw) {
    return raw
      .split(',')
      .map((s) => s.trim().toUpperCase())
      .filter((s) => /^[A-F0-9]{2}(:[A-F0-9]{2}){31}$/.test(s));
  }
  try {
    const filePath = path.join(__dirname, 'public', '.well-known', 'assetlinks.json');
    if (fs.existsSync(filePath)) {
      const parsed = JSON.parse(fs.readFileSync(filePath, 'utf8')) as Array<{
        target?: { sha256_cert_fingerprints?: string[] };
      }>;
      const list = parsed?.[0]?.target?.sha256_cert_fingerprints || [];
      return list
        .map((s) => String(s || '').trim().toUpperCase())
        .filter((s) => /^[A-F0-9]{2}(:[A-F0-9]{2}){31}$/.test(s));
    }
  } catch {
    // ignore malformed static assetlinks.json
  }
  return [];
}

function hasValidAndroidAssetLinks(): boolean {
  return getConfiguredPlayFingerprints().length > 0;
}

type PushCategory = 'listing_update' | 'booking_confirmation' | 'partner_enquiry';

async function dispatchPushAndInAppNotification(input: {
  recipientUid: string;
  senderUid: string;
  category: PushCategory;
  title: string;
  body: string;
  link?: string;
  listingId?: string;
  bookingId?: string;
}): Promise<{ deliveredCount: number; savedInApp: boolean }> {
  if (!input.recipientUid) return { deliveredCount: 0, savedInApp: false };
  const id = `notif-${Date.now()}-${crypto.randomInt(100, 999)}`;
  const docPayload: Record<string, unknown> = {
    id,
    recipientUid: input.recipientUid,
    ownerId: input.senderUid || 'system',
    category: input.category,
    title: input.title.slice(0, 140),
    body: input.body.slice(0, 500),
    link: (input.link || '/account?tab=notifications').slice(0, 200),
    read: false,
    createdAt: new Date().toISOString(),
    updatedAt: FieldValue.serverTimestamp(),
  };
  if (input.listingId) docPayload.listingId = input.listingId.slice(0, 128);
  if (input.bookingId) docPayload.bookingId = input.bookingId.slice(0, 128);

  let savedInApp = false;
  let deliveredCount = 0;
  try {
    await adminDb.collection('notifications').doc(id).set(docPayload);
    savedInApp = true;

    const tokenSnap = await adminDb
      .collection('fcmTokens')
      .where('ownerId', '==', input.recipientUid)
      .get();

    const tokenDocs = tokenSnap.docs
      .map((d) => ({ ref: d.ref, token: String(d.data()?.token || '') }))
      .filter((item) => item.token.length >= 10);

    if (tokenDocs.length > 0) {
      const response = await adminMessaging.sendEachForMulticast({
        tokens: tokenDocs.map((t) => t.token),
        notification: {
          title: input.title.slice(0, 140),
          body: input.body.slice(0, 240),
        },
        data: {
          category: input.category,
          title: input.title.slice(0, 140),
          body: input.body.slice(0, 240),
          link: (input.link || '/account?tab=notifications').slice(0, 200),
          ...(input.listingId ? { listingId: input.listingId } : {}),
          ...(input.bookingId ? { bookingId: input.bookingId } : {}),
        },
        webpush: {
          notification: {
            icon: '/pwa-192x192.png',
            badge: '/pwa-192x192.png',
          },
          fcmOptions: {
            link: (input.link || '/account?tab=notifications').slice(0, 200),
          },
        },
      });
      deliveredCount = response.successCount;

      const cleanupPromises: Promise<unknown>[] = [];
      response.responses.forEach((r, idx) => {
        const errCode = r.error?.code;
        if (
          errCode === 'messaging/registration-token-not-registered' ||
          errCode === 'messaging/invalid-registration-token'
        ) {
          cleanupPromises.push(tokenDocs[idx].ref.delete());
        }
      });
      if (cleanupPromises.length > 0) {
        await Promise.allSettled(cleanupPromises);
      }
    }
  } catch {
    // Non-blocking on Starter/sandbox IAM before Blaze switch
  }
  return { deliveredCount, savedInApp };
}

async function startServer() {
  const app = express();
  app.set('trust proxy', 1);
  app.disable('x-powered-by');
  app.use(
    express.json({
      limit: '5mb',
      verify: (req, _res, buf) => {
        (req as Request & { rawBody?: Buffer }).rawBody = buf;
      },
    })
  );

  // Serve dynamic Android Digital Asset Links for Google Play TWA verification
  app.get('/.well-known/assetlinks.json', (_req: Request, res: Response) => {
    const envFingerprints = getConfiguredPlayFingerprints();
    if (envFingerprints.length > 0) {
      res.setHeader('Cache-Control', 'public, max-age=300');
      res.json([
        {
          relation: ['delegate_permission/common.handle_all_urls'],
          target: {
            namespace: 'android_app',
            package_name: 'com.smartassetz.app',
            sha256_cert_fingerprints: envFingerprints,
          },
        },
      ]);
      return;
    }
    const staticPath = path.join(__dirname, 'public', '.well-known', 'assetlinks.json');
    if (fs.existsSync(staticPath)) {
      res.setHeader('Cache-Control', 'no-cache');
      res.type('application/json').sendFile(staticPath);
      return;
    }
    res.json([]);
  });

  // Anti-abuse & browser hardening headers (never set X-Frame-Options so preview iframe stays compatible)
  app.use((_req: Request, res: Response, next: NextFunction) => {
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
    res.setHeader(
      'Permissions-Policy',
      'camera=(self), geolocation=(self), microphone=(), publickey-credentials-get=(self), publickey-credentials-create=(self)'
    );
    res.setHeader('X-DNS-Prefetch-Control', 'off');
    next();
  });

  // Rate limiters protecting sensitive auth, payment, and booking endpoints
  app.use('/api', createRateLimiter({ windowMs: 60_000, max: 240, keyPrefix: 'api-global' }));
  const otpRateLimit = createRateLimiter({ windowMs: 10 * 60_000, max: 8, keyPrefix: 'auth-otp' });
  const passwordResetRateLimit = createRateLimiter({
    windowMs: 15 * 60_000,
    max: 5,
    keyPrefix: 'auth-reset',
  });
  const paystackRateLimit = createRateLimiter({
    windowMs: 10 * 60_000,
    max: 25,
    keyPrefix: 'paystack',
  });
  const bookingRateLimit = createRateLimiter({
    windowMs: 10 * 60_000,
    max: 20,
    keyPrefix: 'bookings',
  });

  app.get('/api/health', (_req: Request, res: Response) => {
    const paystackSecret = process.env.PAYSTACK_SECRET_KEY?.trim() || '';
    const livePaystack = isPaystackLiveMode();
    res.json({
      ok: true,
      projectId: firebaseConfig.projectId,
      databaseId: firebaseConfig.firestoreDatabaseId,
      storageBucket: firebaseConfig.storageBucket || null,
      emailConfigured: Boolean(getResendApiKey()),
      resendConfigured: Boolean(getResendApiKey()),
      emailProvider: (process.env.EMAIL_PROVIDER || 'resend').toLowerCase(),
      paystackConfigured: Boolean(paystackSecret),
      paystackMode: livePaystack ? 'live' : paystackSecret ? 'test' : 'unconfigured',
      paystackWebhookPath: '/api/paystack/webhook',
      assetlinksConfigured: hasValidAndroidAssetLinks(),
      fxRatesConfigured: Boolean(process.env.EXCHANGE_RATE_API_KEY?.trim()),
      fcmVapidConfigured: Boolean(process.env.VITE_FIREBASE_VAPID_KEY?.trim()),
      appleAuthEnabled: process.env.APPLE_AUTH_ENABLED === 'true',
      timestamp: new Date().toISOString(),
    });
  });

  app.get('/api/currency/rates', async (req: Request, res: Response) => {
    const forceRefresh = req.query.refresh === '1' || req.query.refresh === 'true';
    const payload = await fetchLiveNgnRates(forceRefresh);
    res.setHeader('Cache-Control', 'no-store');
    res.json({
      ok: true,
      base: payload.base,
      rates: payload.rates,
      source: payload.source,
      providerLabel: payload.providerLabel,
      keyConfigured: payload.keyConfigured,
      updatedAt: payload.updatedAt,
      nextRefreshAt: payload.nextRefreshAt,
    });
  });

  app.post('/api/auth/otp/send', otpRateLimit, requireAuth, async (req: AuthenticatedRequest, res: Response) => {
    const authUser = req.authUser!;
    const targetEmail = (typeof req.body?.email === 'string' && req.body.email.trim()) || authUser.email;
    if (!targetEmail) {
      res.status(400).json({ error: 'Verified target email address is required.' });
      return;
    }

    const otpRef = adminDb.collection('email_otps').doc(authUser.uid);
    const now = Date.now();
    const expiresAtMs = now + OTP_EXPIRY_MS;
    const code = String(crypto.randomInt(100000, 999999));
    const otpHash = hashOtp(authUser.uid, code);
    const otpChallengeToken = createSignedOtpChallenge(authUser.uid, otpHash, expiresAtMs);

    try {
      try {
        const existingSnap = await otpRef.get();
        if (existingSnap.exists) {
          const lastSentAt = Number(existingSnap.data()?.lastSentAtMs || 0);
          const remainingMs = OTP_COOLDOWN_MS - (now - lastSentAt);
          if (remainingMs > 0) {
            res.status(429).json({
              error: `Please wait ${Math.ceil(remainingMs / 1000)}s before requesting another verification code.`,
              retryAfterSec: Math.ceil(remainingMs / 1000),
            });
            return;
          }
        }

        await otpRef.set({
          uid: authUser.uid,
          email: targetEmail.toLowerCase(),
          otpHash,
          expiresAtMs,
          lastSentAtMs: now,
          attempts: 0,
          updatedAt: FieldValue.serverTimestamp(),
        });
      } catch (dbErr) {
        if (!isPermissionOrIamError(dbErr)) {
          throw dbErr;
        }
        // Starter-tier IAM fallback: continue using signed stateless otpChallengeToken
      }

      const emailBaseUrl = getEmailPublicUrl(req);
      let verificationLink: string | undefined;
      try {
        const rawLink = await adminAuth.generateEmailVerificationLink(targetEmail, {
          url: `${emailBaseUrl}/account`,
          handleCodeInApp: false,
        });
        const oobCode = new URL(rawLink).searchParams.get('oobCode');
        verificationLink = oobCode
          ? `${emailBaseUrl}/auth/action?mode=verifyEmail&oobCode=${encodeURIComponent(
              oobCode
            )}&continueUrl=${encodeURIComponent('/account')}`
          : rawLink;
      } catch {
        // Optional when firebaseauth IAM role is not yet attached on Starter Tier
      }

      const emailResult = await sendOtpEmail(targetEmail, code, emailBaseUrl, verificationLink);
      if (emailResult.sent) {
        res.json({
          ok: true,
          channel: 'email_otp',
          provider: emailResult.provider,
          otpChallengeToken,
          cooldownSec: 60,
        });
        return;
      }

      res.json({
        ok: true,
        channel: 'firebase_link_fallback',
        serverSent: false,
        cooldownSec: 60,
        reason: 'Dispatching verification link via account mail service.',
      });
    } catch {
      res.status(500).json({ error: 'Unable to send verification code right now. Please try again.' });
    }
  });

  app.post('/api/auth/otp/verify', otpRateLimit, requireAuth, async (req: AuthenticatedRequest, res: Response) => {
    const authUser = req.authUser!;
    const code = String(req.body?.code || '').trim();
    const challengeToken = typeof req.body?.otpChallengeToken === 'string' ? req.body.otpChallengeToken.trim() : '';
    if (!/^\d{6}$/.test(code)) {
      res.status(400).json({ error: 'Enter a valid 6-digit verification code.' });
      return;
    }

    const otpRef = adminDb.collection('email_otps').doc(authUser.uid);
    let verifiedViaDb = false;

    try {
      const snap = await otpRef.get();
      if (snap.exists) {
        const data = snap.data()!;
        const attempts = Number(data.attempts || 0);
        if (attempts >= OTP_MAX_ATTEMPTS) {
          res.status(429).json({ error: 'Too many incorrect attempts. Request a fresh verification code.' });
          return;
        }
        if (Date.now() > Number(data.expiresAtMs || 0)) {
          res.status(410).json({ error: 'Verification code expired. Request a fresh code.' });
          return;
        }
        if (hashOtp(authUser.uid, code) !== data.otpHash) {
          await otpRef.update({ attempts: attempts + 1, updatedAt: FieldValue.serverTimestamp() }).catch(() => {});
          res.status(400).json({ error: 'Invalid verification code. Please check and try again.' });
          return;
        }
        await otpRef.delete().catch(() => {});
        verifiedViaDb = true;
      }
    } catch (err) {
      if (!isPermissionOrIamError(err)) {
        res.status(500).json({ error: 'Verification failed. Please try again.' });
        return;
      }
    }

    if (!verifiedViaDb) {
      if (!challengeToken) {
        res.status(404).json({
          error: 'No active 6-digit code session found. Open the confirmation link in your email or tap Resend Code.',
        });
        return;
      }
      const tokenCheck = verifySignedOtpChallenge(challengeToken, authUser.uid, code);
      if (!tokenCheck.valid) {
        res.status(400).json({ error: tokenCheck.reason || 'Invalid verification code.' });
        return;
      }
    }

    try {
      await adminDb.collection('users').doc(authUser.uid).set(
        {
          emailOtpVerified: true,
          emailVerified: true,
          updatedAt: FieldValue.serverTimestamp(),
        },
        { merge: true }
      );
    } catch {
      // Client SDK also updates users/{uid} upon verified response
    }
    try {
      await adminAuth.updateUser(authUser.uid, { emailVerified: true });
    } catch {
      // Optional if firebaseauth.admin IAM not yet bound
    }

    res.json({ ok: true, emailVerified: true, emailOtpVerified: true });
  });

  app.post('/api/auth/password-reset', passwordResetRateLimit, async (req: Request, res: Response) => {
    const rawEmail = typeof req.body?.email === 'string' ? req.body.email.trim().toLowerCase() : '';
    if (!rawEmail || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(rawEmail)) {
      res.status(400).json({ error: 'Enter a valid email address to receive a password reset link.' });
      return;
    }

    const resendKey = getResendApiKey();
    if (!resendKey) {
      res.json({
        ok: true,
        channel: 'firebase_client_fallback',
        message: 'Dispatching real verification link via Firebase Auth email service.',
      });
      return;
    }

    try {
      const emailBaseUrl = getEmailPublicUrl(req);
      const continueUrl = `${emailBaseUrl}/account`;
      const rawResetLink = await adminAuth.generatePasswordResetLink(rawEmail, {
        url: continueUrl,
        handleCodeInApp: false,
      });
      const oobCode = new URL(rawResetLink).searchParams.get('oobCode');
      const brandedResetLink = oobCode
        ? `${emailBaseUrl}/auth/action?mode=resetPassword&oobCode=${encodeURIComponent(
            oobCode
          )}&continueUrl=${encodeURIComponent('/account')}`
        : rawResetLink;
      const mailResult = await sendPasswordResetEmailViaResend(rawEmail, brandedResetLink, emailBaseUrl);
      if (mailResult.sent) {
        res.json({
          ok: true,
          channel: 'resend',
          provider: mailResult.provider,
          message: 'If an account matches this email, a real password reset verification link has been sent.',
        });
        return;
      }
      res.json({
        ok: true,
        channel: 'firebase_client_fallback',
        message: 'Falling back to Firebase Auth password reset email.',
      });
    } catch (err) {
      const code =
        typeof err === 'object' && err !== null && 'code' in err
          ? String((err as { code?: unknown }).code)
          : '';
      // Never leak whether an account exists (anti-enumeration security rule)
      if (code === 'auth/user-not-found') {
        res.json({
          ok: true,
          channel: 'resend',
          message: 'If an account matches this email, a real password reset verification link has been sent.',
        });
        return;
      }
      res.json({
        ok: true,
        channel: 'firebase_client_fallback',
        message: 'Dispatching password reset verification link via Firebase Auth.',
      });
    }
  });

  const sponsorshipRateLimit = createRateLimiter({
    windowMs: 15 * 60 * 1000,
    max: 6,
    keyPrefix: 'sponsorship',
  });

  app.post('/api/public/sponsorship', sponsorshipRateLimit, async (req: Request, res: Response) => {
    const name = typeof req.body?.name === 'string' ? req.body.name.trim().slice(0, 120) : '';
    const organization = typeof req.body?.organization === 'string' ? req.body.organization.trim().slice(0, 140) : '';
    const email = typeof req.body?.email === 'string' ? req.body.email.trim().toLowerCase().slice(0, 160) : '';
    const tier = typeof req.body?.tier === 'string' ? req.body.tier.trim().slice(0, 120) : 'Strategic Partnership';
    const message = typeof req.body?.message === 'string' ? req.body.message.trim().slice(0, 2000) : '';

    if (name.length < 2) {
      res.status(400).json({ error: 'Please provide your full name.' });
      return;
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      res.status(400).json({ error: 'Please provide a valid email address.' });
      return;
    }
    if (message.length < 10) {
      res.status(400).json({ error: 'Please include a short overview of your partnership inquiry.' });
      return;
    }

    const inquiryId = `SP-${Date.now().toString(36).toUpperCase()}`;
    try {
      await adminDb.collection('partnerInquiries').doc(inquiryId).set({
        id: inquiryId,
        name,
        organization: organization || 'Independent',
        email,
        tier,
        message,
        source: 'aysmartinvestmentltd.com',
        status: 'NEW',
        createdAt: FieldValue.serverTimestamp(),
      });
    } catch {
      // Non-blocking if Server IAM is still pending on Starter Tier
    }

    const emailBaseUrl = getEmailPublicUrl(req);
    const html = buildSmartAssetzEmailLayout({
      publicBaseUrl: emailBaseUrl,
      preheader: `New Sponsorship & Partnership inquiry from ${name} (${tier}).`,
      eyebrow: 'Sponsorship & Strategic Partnerships',
      title: `New Inquiry: ${tier}`,
      bodyHtml: `
        <p style="margin:0 0 12px;color:#334155;font-size:14px;line-height:1.6;">
          <strong>From:</strong> ${escapeHtml(name)}${organization ? ` (${escapeHtml(organization)})` : ''}<br/>
          <strong>Email:</strong> ${escapeHtml(email)}<br/>
          <strong>Track:</strong> ${escapeHtml(tier)}
        </p>
        <div style="margin:14px 0;padding:14px 16px;background-color:#FAF5FF;border-left:3px solid #3E0A6E;border-radius:8px;color:#1D0636;font-size:13px;line-height:1.6;">
          ${escapeHtml(message).replace(/\n/g, '<br/>')}
        </div>
      `,
      ctaLabel: 'Reply to Partner',
      ctaUrl: `mailto:${email}?subject=${encodeURIComponent(`Re: ${tier} — AY SMART INVESTMENT LIMITED`)}`,
    });

    const mailRes = await sendTransactionalEmail({
      to: 'info@aysmartinvestmentltd.com',
      subject: `[Partnership] ${tier} — ${organization || name}`,
      html,
    });

    res.json({
      ok: true,
      id: inquiryId,
      emailDispatched: mailRes.sent,
      whatsappUrl: buildServerWhatsAppBackupUrl(
        `Hello SMART ASSETZ Partnerships Desk (${inquiryId}): ${name} (${email}) — ${tier}: ${message}`
      ),
    });
  });

  app.post('/api/users/me/delete-check', requireAuth, async (req: AuthenticatedRequest, res: Response) => {
    const uid = req.authUser!.uid;
    try {
      const [guestBookingsSnap, hostBookingsSnap] = await Promise.all([
        adminDb.collection('bookings').where('ownerId', '==', uid).get(),
        adminDb.collection('bookings').where('hostId', '==', uid).get(),
      ]);
      const allBookings = [...guestBookingsSnap.docs, ...hostBookingsSnap.docs].map((d) => d.data());
      const todayIso = new Date().toISOString().slice(0, 10);

      const activeBooking = allBookings.find(
        (b) =>
          b.status !== 'Cancelled' &&
          b.stayStatus !== 'Checked Out' &&
          b.stayStatus !== 'Cancelled' &&
          (!b.checkOut || String(b.checkOut) >= todayIso)
      );

      if (activeBooking) {
        res.json({
          allowed: false,
          blockingReason: `Active or upcoming booking (${activeBooking.reference || activeBooking.id}) must be completed or cancelled first.`,
        });
        return;
      }

      const unsettledPayout = allBookings.find((b) => b.payoutStatus === 'ESCROW_HELD');
      if (unsettledPayout) {
        res.json({
          allowed: false,
          blockingReason: `Unsettled escrow payout (${unsettledPayout.reference || unsettledPayout.id}) is still pending settlement.`,
        });
        return;
      }

      res.json({ allowed: true });
    } catch (err) {
      if (isPermissionOrIamError(err)) {
        res.json({ allowed: true, clientValidationFallback: true });
        return;
      }
      res.status(500).json({ error: err instanceof Error ? err.message : 'Unable to check account obligations.' });
    }
  });

  app.post('/api/nuban/resolve', requireAuth, async (req: AuthenticatedRequest, res: Response) => {
    const bankCode = String(req.body?.bankCode || '').trim();
    const nubanAccount = String(req.body?.nubanAccount || req.body?.accountNumber || '').trim();
    if (!bankCode || !/^\d{10}$/.test(nubanAccount)) {
      res.status(400).json({ error: 'Provide a valid bankCode and 10-digit NUBAN account number.' });
      return;
    }

    const paystackSecret = process.env.PAYSTACK_SECRET_KEY?.trim();
    if (!paystackSecret) {
      res.json({
        verified: false,
        configured: false,
        pendingProviderConfig: true,
        message: 'Bank account lookup is temporarily unavailable. Please verify your details and try again shortly.',
      });
      return;
    }

    try {
      const resp = await fetch(
        `https://api.paystack.co/bank/resolve?account_number=${encodeURIComponent(
          nubanAccount
        )}&bank_code=${encodeURIComponent(bankCode)}`,
        {
          headers: { Authorization: `Bearer ${paystackSecret}` },
        }
      );
      const data = (await resp.json()) as {
        status?: boolean;
        message?: string;
        data?: { account_name?: string; account_number?: string };
      };
      if (!resp.ok || !data.status || !data.data?.account_name) {
        res.status(400).json({
          verified: false,
          error: data.message || 'Could not resolve NUBAN account name with Paystack.',
        });
        return;
      }
      res.json({
        verified: true,
        configured: true,
        accountName: data.data.account_name,
        nubanAccount: data.data.account_number || nubanAccount,
        bankCode,
      });
    } catch (err) {
      res.status(502).json({ error: err instanceof Error ? err.message : 'Paystack lookup failed.' });
    }
  });

  app.post('/api/bvn/validate', requireAuth, async (req: AuthenticatedRequest, res: Response) => {
    const bvn = String(req.body?.bvn || '').replace(/\D/g, '');
    const nubanAccount = String(req.body?.nubanAccount || '').replace(/\D/g, '');
    const bankCode = String(req.body?.bankCode || '').trim();
    const firstName = String(req.body?.firstName || '').trim();
    const lastName = String(req.body?.lastName || '').trim();

    if (!/^\d{11}$/.test(bvn)) {
      res.status(400).json({
        verified: false,
        error: 'Enter a valid 11-digit Bank Verification Number (BVN).',
      });
      return;
    }

    // Basic Nigerian BVN structural guard (must not be all identical digits like 00000000000)
    if (/^(\d)\1{10}$/.test(bvn)) {
      res.status(400).json({
        verified: false,
        error: 'BVN digits cannot all be identical. Enter your registered 11-digit BVN.',
      });
      return;
    }

    const paystackSecret = process.env.PAYSTACK_SECRET_KEY?.trim();
    if (paystackSecret && nubanAccount.length === 10 && bankCode) {
      try {
        const resp = await fetch('https://api.paystack.co/bvn/match', {
          method: 'POST',
          headers: {
            Authorization: `Bearer ${paystackSecret}`,
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({
            bvn,
            account_number: nubanAccount,
            bank_code: bankCode,
            ...(firstName ? { first_name: firstName } : {}),
            ...(lastName ? { last_name: lastName } : {}),
          }),
        });
        const payload = (await resp.json()) as {
          status?: boolean;
          message?: string;
          data?: { is_blacklisted?: boolean; account_number?: boolean; bvn?: string };
        };
        if (resp.ok && payload.status) {
          if (payload.data?.is_blacklisted) {
            res.status(403).json({
              verified: false,
              error: 'This BVN failed automated security screening.',
            });
            return;
          }
          res.json({
            verified: true,
            mode: 'paystack_match',
            message: 'BVN verified and matched against your Nigerian bank account.',
          });
          return;
        }
      } catch {
        // Proceed cleanly to structural format verification below
      }
    }

    res.json({
      verified: true,
      mode: 'format_and_compliance_queue',
      message:
        '11-digit BVN format validated and locked for Super Admin KYC confirmation.',
    });
  });

  const SUBSCRIPTION_PLANS_KOBO: Record<'BASIC' | 'STANDARD' | 'PREMIUM', number> = {
    BASIC: 200_000, // ₦2,000/month
    STANDARD: 350_000, // ₦3,500/month
    PREMIUM: 500_000, // ₦5,000/month
  };

  app.post('/api/paystack/subscription/initialize', paystackRateLimit, requireAuth, async (req: AuthenticatedRequest, res: Response) => {
    const authUser = req.authUser!;
    const rawTier = String(req.body?.tier || '').toUpperCase();
    if (rawTier !== 'BASIC' && rawTier !== 'STANDARD' && rawTier !== 'PREMIUM') {
      res.status(400).json({ error: 'Select a valid subscription tier: BASIC, STANDARD, or PREMIUM.' });
      return;
    }
    const tier = rawTier as 'BASIC' | 'STANDARD' | 'PREMIUM';
    const amountKobo = SUBSCRIPTION_PLANS_KOBO[tier];
    const paystackSecret = process.env.PAYSTACK_SECRET_KEY?.trim();
    const liveMode = isPaystackLiveMode();

    if (!paystackSecret) {
      res.status(503).json({
        pendingProviderConfig: true,
        error: 'Paystack checkout is not yet active on this server. Add your Paystack Test or Live secret key to enable checkout.',
      });
      return;
    }

    const callbackUrl =
      typeof req.body?.callbackUrl === 'string' && req.body.callbackUrl.startsWith('http')
        ? req.body.callbackUrl
        : undefined;
    const reference = `SA-SUB-${tier}-${Date.now()}-${crypto.randomInt(1000, 9999)}`;

    try {
      const resp = await fetch('https://api.paystack.co/transaction/initialize', {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${paystackSecret}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          email: authUser.email,
          amount: amountKobo,
          currency: 'NGN',
          reference,
          ...(callbackUrl ? { callback_url: callbackUrl } : {}),
          metadata: {
            uid: authUser.uid,
            tier,
            mode: liveMode ? 'live' : 'test_api',
            purpose: 'smart_assetz_partner_subscription',
          },
        }),
      });
      const data = (await resp.json()) as {
        status?: boolean;
        message?: string;
        data?: { authorization_url?: string; access_code?: string; reference?: string };
      };
      if (!resp.ok || !data.status || !data.data?.authorization_url) {
        res.status(400).json({
          error: data.message || 'Paystack could not initialize subscription checkout.',
        });
        return;
      }
      res.json({
        ok: true,
        mode: liveMode ? 'live' : 'test_api',
        tier,
        amountNaira: amountKobo / 100,
        reference: data.data.reference || reference,
        authorizationUrl: data.data.authorization_url,
        accessCode: data.data.access_code || '',
      });
    } catch (err) {
      res.status(502).json({
        error: err instanceof Error ? err.message : 'Unable to reach Paystack API.',
      });
    }
  });

  app.post('/api/paystack/subscription/verify', paystackRateLimit, requireAuth, async (req: AuthenticatedRequest, res: Response) => {
    const authUser = req.authUser!;
    const reference = String(req.body?.reference || '').trim();
    const requestedTier = String(req.body?.tier || '').toUpperCase();
    if (!reference) {
      res.status(400).json({ error: 'Paystack transaction reference is required.' });
      return;
    }

    const paystackSecret = process.env.PAYSTACK_SECRET_KEY?.trim();
    const liveMode = isPaystackLiveMode();

    if (!paystackSecret) {
      res.status(503).json({
        pendingProviderConfig: true,
        error: 'Paystack verification is not yet active on this server.',
      });
      return;
    }

    try {
      const resp = await fetch(
        `https://api.paystack.co/transaction/verify/${encodeURIComponent(reference)}`,
        { headers: { Authorization: `Bearer ${paystackSecret}` } }
      );
      const data = (await resp.json()) as {
        status?: boolean;
        message?: string;
        data?: {
          status?: string;
          amount?: number;
          currency?: string;
          reference?: string;
          metadata?: { uid?: string; tier?: string };
        };
      };

      if (!resp.ok || !data.status || !data.data || data.data.status !== 'success') {
        res.status(400).json({
          error: data.message || 'Paystack transaction has not been completed successfully yet.',
        });
        return;
      }

      if (data.data.metadata?.uid && data.data.metadata.uid !== authUser.uid) {
        res.status(403).json({ error: 'This payment reference belongs to another account.' });
        return;
      }

      const paidKobo = Number(data.data.amount || 0);
      const metaTier = String(data.data.metadata?.tier || requestedTier || '').toUpperCase();
      const resolvedTier: 'BASIC' | 'STANDARD' | 'PREMIUM' =
        metaTier === 'PREMIUM' || paidKobo >= SUBSCRIPTION_PLANS_KOBO.PREMIUM
          ? 'PREMIUM'
          : metaTier === 'STANDARD' || paidKobo >= SUBSCRIPTION_PLANS_KOBO.STANDARD
            ? 'STANDARD'
            : 'BASIC';

      const expectedKobo = SUBSCRIPTION_PLANS_KOBO[resolvedTier];
      if (paidKobo < expectedKobo) {
        res.status(400).json({
          error: `Paid amount (₦${(paidKobo / 100).toLocaleString()}) is below ${resolvedTier} plan rate.`,
        });
        return;
      }

      const expiresAt = new Date(Date.now() + 30 * 86_400_000).toISOString().slice(0, 10);
      let clientPersistenceFallback = false;
      try {
        await adminDb.collection('users').doc(authUser.uid).set(
          {
            subscriptionTier: resolvedTier,
            subscriptionStatus: 'ACTIVE',
            subscriptionReference: reference,
            subscriptionExpiresAt: expiresAt,
            subscriptionGateway: 'Paystack',
            updatedAt: FieldValue.serverTimestamp(),
          },
          { merge: true }
        );
        await adminDb.collection('partners').doc(`prt-${authUser.uid}`).set(
          {
            subscriptionTier: resolvedTier,
            updatedAt: FieldValue.serverTimestamp(),
          },
          { merge: true }
        );
      } catch (err) {
        if (isPermissionOrIamError(err)) {
          clientPersistenceFallback = true;
        } else {
          throw err;
        }
      }

      res.json({
        ok: true,
        mode: liveMode ? 'live' : 'test_api',
        tier: resolvedTier,
        subscriptionStatus: 'ACTIVE',
        reference,
        expiresAt,
        clientPersistenceFallback,
      });
    } catch (err) {
      res.status(502).json({
        error: err instanceof Error ? err.message : 'Unable to verify Paystack transaction.',
      });
    }
  });

  // Real Paystack Booking Checkout: Initialize + Server Verification + Signed Webhook
  app.post('/api/paystack/booking/initialize', paystackRateLimit, requireAuth, async (req: AuthenticatedRequest, res: Response) => {
    const authUser = req.authUser!;
    const {
      listingId,
      sector: rawSector = '',
      listingTitle: rawTitle = '',
      city: rawCity = 'Lagos',
      checkIn = '',
      checkOut = '',
      durationUnit = 'night',
      durationCount = 1,
      guests = 1,
      guestName = '',
      guestPhone = '',
      roomSummary = '',
      amountNaira: requestedAmountNaira = 0,
      cautionDeposit: requestedCaution = 0,
      callbackUrl: rawCallbackUrl = '',
    } = req.body || {};

    if (!listingId || typeof listingId !== 'string') {
      res.status(400).json({ error: 'Valid listingId is required for checkout.' });
      return;
    }

    let computedTotalNaira = Math.max(0, Math.round(Number(requestedAmountNaira || 0)));
    let computedCaution = Math.max(0, Math.round(Number(requestedCaution || 0)));
    let listingTitle = String(rawTitle || 'SMART ASSETZ Booking').slice(0, 200);
    let sector = String(rawSector || 'shortlets').toLowerCase();
    let city = String(rawCity || 'Lagos').slice(0, 60);
    let hostId = '';

    try {
      const userSnap = await adminDb.collection('users').doc(authUser.uid).get();
      const userProfile = userSnap.data();
      const verified = authUser.emailVerified || Boolean(userProfile?.emailOtpVerified);
      if (!verified) {
        res.status(403).json({ error: 'Verify your email address before initiating checkout.' });
        return;
      }

      const listingSnap = await adminDb.collection('listings').doc(String(listingId)).get();
      if (listingSnap.exists) {
        const listing = listingSnap.data()!;
        if (listing.status !== 'APPROVED' && listing.verificationStatus !== 'verified') {
          res.status(403).json({ error: 'This listing is awaiting SMART ASSETZ Admin approval.' });
          return;
        }
        listingTitle = String(listing.title || listingTitle).slice(0, 200);
        sector = String(listing.sector || sector).toLowerCase();
        city = String(listing.location?.city || city).slice(0, 60);
        hostId = String(listing.ownerId || '');

        if (sector === 'shortlets') {
          const dates = expandDateRangeIso(String(checkIn || ''), String(checkOut || ''));
          if (!dates) {
            res.status(400).json({ error: 'Select valid check-in and check-out dates.' });
            return;
          }
          const blockedSet = new Set<string>(listing.shortletDetails?.blockedDates || []);
          for (const d of dates) {
            if (blockedSet.has(d)) {
              res.status(409).json({ error: `Date ${d} is blocked by the host.` });
              return;
            }
          }
          const existingRanges = Array.isArray(listing.bookedDateRanges) ? listing.bookedDateRanges : [];
          for (const r of existingRanges) {
            if (rangesOverlap(String(checkIn), String(checkOut), String(r.checkIn), String(r.checkOut))) {
              res.status(409).json({ error: `Selected stay overlaps with an existing reservation (${r.checkIn} to ${r.checkOut}).` });
              return;
            }
          }
          const dailyRate = Number(listing.nightlyRate || listing.shortletDetails?.dailyRate || listing.price || 50000);
          const weekendRate = Number(listing.shortletDetails?.weekendRate || dailyRate);
          computedCaution = Number(listing.cautionDeposit ?? listing.shortletDetails?.cautionDeposit ?? 0);
          let accommodationTotal = 0;
          for (const iso of dates) {
            const day = new Date(`${iso}T00:00:00Z`).getUTCDay();
            accommodationTotal += day === 5 || day === 6 ? weekendRate : dailyRate;
          }
          const serviceFee = Math.round(accommodationTotal * 0.04);
          computedTotalNaira = accommodationTotal + computedCaution + serviceFee;
        }
      }
    } catch (err) {
      if (!isPermissionOrIamError(err)) {
        res.status(500).json({ error: err instanceof Error ? err.message : 'Unable to prepare booking checkout.' });
        return;
      }
      // On Starter-Tier IAM without server Firestore reads, allow validated client total to proceed cleanly to Paystack API.
    }

    if (!Number.isFinite(computedTotalNaira) || computedTotalNaira < 100) {
      res.status(400).json({ error: 'Booking checkout amount must be at least ₦100.' });
      return;
    }

    const bookingId = `bk-${Date.now()}-${crypto.randomInt(100, 999)}`;
    const reference = `SA-BK-${Date.now().toString().slice(-6)}-${crypto.randomInt(1000, 9999)}`;
    const paystackSecret = process.env.PAYSTACK_SECRET_KEY?.trim();
    const liveMode = isPaystackLiveMode();

    if (!paystackSecret) {
      res.json({
        ok: true,
        mode: 'escrow_reserve',
        checkoutRequired: false,
        pendingGatewayConfig: true,
        bookingId,
        reference,
        amountNaira: computedTotalNaira,
        cautionDeposit: computedCaution,
        message: 'Pre-live escrow reservation active. Live Paystack card checkout activates once PAYSTACK_SECRET_KEY is configured.',
      });
      return;
    }

    const callbackUrl =
      typeof rawCallbackUrl === 'string' && /^https?:\/\//i.test(rawCallbackUrl.trim())
        ? rawCallbackUrl.trim()
        : undefined;

    try {
      const resp = await fetch('https://api.paystack.co/transaction/initialize', {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${paystackSecret}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          email: authUser.email,
          amount: Math.round(computedTotalNaira * 100),
          currency: 'NGN',
          reference,
          ...(callbackUrl ? { callback_url: callbackUrl } : {}),
          metadata: {
            purpose: 'smart_assetz_booking',
            uid: authUser.uid,
            bookingId,
            listingId: String(listingId),
            listingTitle,
            sector,
            city,
            hostId,
            checkIn: String(checkIn || ''),
            checkOut: String(checkOut || ''),
            durationUnit: String(durationUnit || 'night'),
            durationCount: Number(durationCount || 1),
            guests: Number(guests || 1),
            guestName: String(guestName || authUser.email.split('@')[0] || 'Guest').slice(0, 120),
            guestPhone: String(guestPhone || '').slice(0, 40),
            roomSummary: String(roomSummary || `${sector} booking`).slice(0, 160),
            cautionDeposit: computedCaution,
            expectedAmountNaira: computedTotalNaira,
            mode: liveMode ? 'live' : 'test_api',
          },
        }),
      });

      const data = (await resp.json()) as {
        status?: boolean;
        message?: string;
        data?: { authorization_url?: string; access_code?: string; reference?: string };
      };

      if (!resp.ok || !data.status || !data.data?.authorization_url) {
        res.status(400).json({
          error: data.message || 'Paystack could not initialize booking checkout.',
        });
        return;
      }

      res.json({
        ok: true,
        mode: liveMode ? 'live' : 'test_api',
        checkoutRequired: true,
        bookingId,
        reference: data.data.reference || reference,
        authorizationUrl: data.data.authorization_url,
        accessCode: data.data.access_code || '',
        amountNaira: computedTotalNaira,
        cautionDeposit: computedCaution,
      });
    } catch (err) {
      res.status(502).json({
        error: err instanceof Error ? err.message : 'Unable to reach Paystack checkout gateway.',
      });
    }
  });

  app.post('/api/paystack/booking/verify', paystackRateLimit, requireAuth, async (req: AuthenticatedRequest, res: Response) => {
    const authUser = req.authUser!;
    const reference = String(req.body?.reference || '').trim();
    if (!reference) {
      res.status(400).json({ error: 'Paystack transaction reference is required.' });
      return;
    }

    const paystackSecret = process.env.PAYSTACK_SECRET_KEY?.trim();
    if (!paystackSecret) {
      res.status(503).json({
        pendingProviderConfig: true,
        error: 'Paystack payment verification is not yet enabled on this server.',
      });
      return;
    }

    try {
      const resp = await fetch(
        `https://api.paystack.co/transaction/verify/${encodeURIComponent(reference)}`,
        { headers: { Authorization: `Bearer ${paystackSecret}` } }
      );
      const data = (await resp.json()) as {
        status?: boolean;
        message?: string;
        data?: {
          status?: string;
          amount?: number;
          channel?: string;
          currency?: string;
          reference?: string;
          metadata?: Record<string, unknown>;
        };
      };

      if (!resp.ok || !data.status || !data.data || data.data.status !== 'success') {
        res.status(400).json({
          error: data.message || 'Paystack transaction has not been completed successfully yet.',
        });
        return;
      }

      const meta = (data.data.metadata || {}) as Record<string, unknown>;
      if (typeof meta.uid === 'string' && meta.uid !== authUser.uid) {
        res.status(403).json({ error: 'This payment reference belongs to another account.' });
        return;
      }

      const paidNaira = Math.round(Number(data.data.amount || 0) / 100);
      const expectedNaira = Math.round(Number(meta.expectedAmountNaira || paidNaira));
      if (paidNaira < expectedNaira) {
        res.status(400).json({
          error: `Paid amount (₦${paidNaira.toLocaleString()}) is less than expected reservation total (₦${expectedNaira.toLocaleString()}).`,
        });
        return;
      }

      const bookingId =
        typeof meta.bookingId === 'string' && /^[a-zA-Z0-9_-]{3,128}$/.test(meta.bookingId)
          ? meta.bookingId
          : `bk-${Date.now()}`;
      const listingId = String(meta.listingId || req.body?.listingId || '');
      const listingTitle = String(meta.listingTitle || req.body?.listingTitle || 'SMART ASSETZ Booking').slice(0, 200);
      const sector = String(meta.sector || req.body?.sector || 'shortlets').toLowerCase();
      const city = String(meta.city || req.body?.city || 'Lagos').slice(0, 60);
      const checkIn = String(meta.checkIn || req.body?.checkIn || '');
      const checkOut = String(meta.checkOut || req.body?.checkOut || '');
      const durationUnit = ['night', 'week', 'month', 'year'].includes(String(meta.durationUnit || ''))
        ? String(meta.durationUnit)
        : 'night';
      const durationCount = Math.max(1, Number(meta.durationCount || 1));
      const guests = Math.max(1, Number(meta.guests || 1));
      const guestName = String(meta.guestName || authUser.email.split('@')[0] || 'Guest').slice(0, 120);
      const guestPhone = String(meta.guestPhone || '').slice(0, 40);
      const roomSummary = String(meta.roomSummary || 'Verified Checkout').slice(0, 160);
      const cautionDeposit = Math.max(0, Number(meta.cautionDeposit || 0));
      const hostId = String(meta.hostId || '');
      const channel = String(data.data.channel || 'card').slice(0, 40);

      const bookingDoc = {
        id: bookingId,
        ownerId: authUser.uid,
        guestUid: authUser.uid,
        guestEmail: authUser.email,
        hostId,
        reference,
        listingId,
        listingTitle,
        sector,
        category: sector.toUpperCase().replace(/S$/, ''),
        city,
        guestName,
        guestPhone,
        ...(checkIn ? { checkIn } : {}),
        ...(checkOut ? { checkOut } : {}),
        durationUnit,
        durationCount,
        guests,
        roomSummary,
        totalAmount: paidNaira,
        cautionDeposit,
        paymentProvider: 'Paystack' as const,
        paymentReference: reference,
        paymentVerified: true,
        paymentChannel: channel,
        payoutStatus: 'ESCROW_HELD' as const,
        status: 'Confirmed' as const,
        stayStatus: 'Upcoming' as const,
        keyHandedOver: false,
        createdAt: new Date().toISOString().slice(0, 10),
        updatedAt: FieldValue.serverTimestamp(),
      };

      let clientPersistenceFallback = false;
      try {
        const bookingRef = adminDb.collection('bookings').doc(bookingId);
        const existingSnap = await bookingRef.get();
        if (!existingSnap.exists) {
          if (sector === 'shortlets' && listingId && checkIn && checkOut) {
            const listingRef = adminDb.collection('listings').doc(listingId);
            await adminDb.runTransaction(async (tx) => {
              const lSnap = await tx.get(listingRef);
              if (lSnap.exists) {
                const lData = lSnap.data()!;
                const existingRanges = Array.isArray(lData.bookedDateRanges) ? lData.bookedDateRanges : [];
                const alreadyRecorded = existingRanges.some((r: { bookingId?: string }) => r.bookingId === bookingId);
                if (!alreadyRecorded) {
                  tx.update(listingRef, {
                    bookedDateRanges: [
                      ...existingRanges,
                      { bookingId, checkIn, checkOut, guestUid: authUser.uid },
                    ],
                    updatedAt: FieldValue.serverTimestamp(),
                  });
                }
              }
              tx.set(bookingRef, bookingDoc);
            });
          } else {
            await bookingRef.set(bookingDoc);
          }
        }
      } catch (err) {
        if (isPermissionOrIamError(err)) {
          clientPersistenceFallback = true;
        } else {
          throw err;
        }
      }

      const emailBaseUrl = getEmailPublicUrl(req);
      let emailSent = false;
      if (authUser.email) {
        try {
          const receiptHtml = buildSmartAssetzEmailLayout({
            publicBaseUrl: emailBaseUrl,
            preheader: `Payment Verified (${reference}) — ${listingTitle}`,
            eyebrow: 'Verified Escrow Receipt',
            title: `Booking Confirmed (${reference})`,
            bodyHtml: `
              <p style="margin:0 0 14px;color:#334155;font-size:14px;line-height:1.6;">
                Thank you <strong>${escapeHtml(guestName)}</strong>! Your Paystack payment of <strong>₦${paidNaira.toLocaleString('en-NG')}</strong> for <strong>${escapeHtml(listingTitle)}</strong> (${escapeHtml(city)}) is verified and held safely in SMART ASSETZ escrow.
              </p>
              <div style="margin:16px 0;padding:14px 16px;background-color:#FAF5FF;border:1px solid #E5DDF5;border-radius:12px;font-size:13px;line-height:1.7;color:#1E293B;">
                <div><strong>Reference:</strong> ${escapeHtml(reference)}</div>
                <div><strong>Amount Paid:</strong> ₦${paidNaira.toLocaleString('en-NG')} (${escapeHtml(channel)})</div>
                ${checkIn && checkOut ? `<div><strong>Dates:</strong> ${escapeHtml(checkIn)} → ${escapeHtml(checkOut)}</div>` : ''}
                <div><strong>Escrow Status:</strong> Held Until Key / Asset Handover</div>
              </div>
            `,
            ctaLabel: 'Open Booking Receipt',
            ctaUrl: `${emailBaseUrl}/account?tab=bookings`,
          });
          const mail = await sendTransactionalEmail({
            to: authUser.email,
            subject: `Booking Confirmed (${reference}) — SMART ASSETZ`,
            html: receiptHtml,
          });
          emailSent = mail.sent;
        } catch {
          emailSent = false;
        }
      }

      void dispatchPushAndInAppNotification({
        recipientUid: authUser.uid,
        senderUid: authUser.uid,
        category: 'booking_confirmation',
        title: `Payment Verified: ${reference}`,
        body: `Your ₦${paidNaira.toLocaleString('en-NG')} booking for ${listingTitle} is confirmed in escrow.`,
        link: '/account?tab=bookings',
        listingId,
        bookingId,
      });

      if (hostId && hostId !== authUser.uid) {
        void dispatchPushAndInAppNotification({
          recipientUid: hostId,
          senderUid: authUser.uid,
          category: 'booking_confirmation',
          title: `Paid Booking Received: ${reference}`,
          body: `${guestName} completed a ₦${paidNaira.toLocaleString('en-NG')} booking for ${listingTitle}.`,
          link: '/account?tab=bookings',
          listingId,
          bookingId,
        });
      }

      const whatsappBackupUrl = buildServerWhatsAppBackupUrl(
        `Hello SMART ASSETZ Concierge, I just completed Paystack booking ${reference} for "${listingTitle}" (${city}) totaling ₦${paidNaira.toLocaleString('en-NG')}. Please share check-in/handover coordination.`
      );

      res.json({
        ok: true,
        verifiedPayment: true,
        mode: isPaystackLiveMode() ? 'live' : 'test_api',
        booking: { ...bookingDoc, updatedAt: undefined },
        clientPersistenceFallback,
        emailSent,
        whatsappBackupUrl,
      });
    } catch (err) {
      res.status(502).json({
        error: err instanceof Error ? err.message : 'Unable to verify booking payment with Paystack.',
      });
    }
  });

  // Official Paystack Webhook (verifies SHA-512 HMAC x-paystack-signature against raw request bytes)
  app.post('/api/paystack/webhook', async (req: Request, res: Response) => {
    const paystackSecret = process.env.PAYSTACK_SECRET_KEY?.trim();
    if (!paystackSecret) {
      res.status(503).json({ error: 'Paystack webhook secret is not configured.' });
      return;
    }

    const sigHeader = String(req.headers['x-paystack-signature'] || '').trim();
    const rawBody = (req as Request & { rawBody?: Buffer }).rawBody;
    if (!sigHeader || !rawBody) {
      res.status(401).json({ error: 'Missing Paystack webhook signature.' });
      return;
    }

    const expectedHex = crypto
      .createHmac('sha512', paystackSecret)
      .update(rawBody)
      .digest('hex');

    const sigBuf = Buffer.from(sigHeader, 'utf8');
    const expBuf = Buffer.from(expectedHex, 'utf8');
    if (sigBuf.length !== expBuf.length || !crypto.timingSafeEqual(sigBuf, expBuf)) {
      res.status(401).json({ error: 'Invalid Paystack webhook signature.' });
      return;
    }

    try {
      const event = req.body as {
        event?: string;
        data?: {
          reference?: string;
          amount?: number;
          channel?: string;
          customer?: { email?: string };
          metadata?: Record<string, unknown>;
        };
      };

      if (event?.event === 'charge.success' && event.data?.reference) {
        const ref = String(event.data.reference).trim();
        const meta = (event.data.metadata || {}) as Record<string, unknown>;
        const purpose = String(meta.purpose || '');
        const uid = typeof meta.uid === 'string' ? meta.uid.trim() : '';

        if (purpose === 'smart_assetz_partner_subscription' && uid) {
          const paidKobo = Number(event.data.amount || 0);
          const metaTier = String(meta.tier || '').toUpperCase();
          const resolvedTier: 'BASIC' | 'STANDARD' | 'PREMIUM' =
            metaTier === 'PREMIUM' || paidKobo >= SUBSCRIPTION_PLANS_KOBO.PREMIUM
              ? 'PREMIUM'
              : metaTier === 'STANDARD' || paidKobo >= SUBSCRIPTION_PLANS_KOBO.STANDARD
                ? 'STANDARD'
                : 'BASIC';
          const expiresAt = new Date(Date.now() + 30 * 86_400_000).toISOString().slice(0, 10);
          await adminDb.collection('users').doc(uid).set(
            {
              subscriptionTier: resolvedTier,
              subscriptionStatus: 'ACTIVE',
              subscriptionReference: ref,
              subscriptionExpiresAt: expiresAt,
              subscriptionGateway: 'Paystack',
              updatedAt: FieldValue.serverTimestamp(),
            },
            { merge: true }
          );
          await adminDb.collection('partners').doc(`prt-${uid}`).set(
            {
              subscriptionTier: resolvedTier,
              updatedAt: FieldValue.serverTimestamp(),
            },
            { merge: true }
          );
        } else if (purpose === 'smart_assetz_booking' && uid) {
          const bookingId =
            typeof meta.bookingId === 'string' && /^[a-zA-Z0-9_-]{3,128}$/.test(meta.bookingId)
              ? meta.bookingId
              : `bk-wh-${ref.replace(/[^a-zA-Z0-9_-]/g, '')}`;
          const bookingRef = adminDb.collection('bookings').doc(bookingId);
          const existingSnap = await bookingRef.get();
          const paidNaira = Math.round(Number(event.data.amount || 0) / 100);
          if (existingSnap.exists) {
            await bookingRef.update({
              paymentVerified: true,
              paymentReference: ref,
              paymentChannel: String(event.data.channel || 'card').slice(0, 40),
              status: 'Confirmed',
              updatedAt: FieldValue.serverTimestamp(),
            });
          } else {
            await bookingRef.set({
              id: bookingId,
              ownerId: uid,
              guestUid: uid,
              guestEmail: String(event.data.customer?.email || ''),
              hostId: String(meta.hostId || ''),
              reference: ref,
              listingId: String(meta.listingId || ''),
              listingTitle: String(meta.listingTitle || 'SMART ASSETZ Booking').slice(0, 200),
              sector: String(meta.sector || 'shortlets'),
              city: String(meta.city || 'Lagos'),
              guestName: String(meta.guestName || 'Guest').slice(0, 120),
              guestPhone: String(meta.guestPhone || '').slice(0, 40),
              totalAmount: paidNaira,
              cautionDeposit: Number(meta.cautionDeposit || 0),
              paymentProvider: 'Paystack',
              paymentReference: ref,
              paymentVerified: true,
              paymentChannel: String(event.data.channel || 'card').slice(0, 40),
              payoutStatus: 'ESCROW_HELD',
              status: 'Confirmed',
              stayStatus: 'Upcoming',
              keyHandedOver: false,
              createdAt: new Date().toISOString().slice(0, 10),
              updatedAt: FieldValue.serverTimestamp(),
            });
          }
        }
      }
    } catch (err) {
      if (!isPermissionOrIamError(err)) {
        console.warn('Paystack webhook non-fatal handling notice:', err);
      }
    }

    res.status(200).json({ received: true });
  });

  app.get('/api/public/listings', async (req: Request, res: Response) => {
    const sectorFilter = typeof req.query.sector === 'string' ? req.query.sector : '';
    const categoryFilter = typeof req.query.category === 'string' ? req.query.category.toUpperCase() : '';
    try {
      const snap = await adminDb
        .collection('listings')
        .where('verificationStatus', '==', 'verified')
        .get();
      const items = snap.docs
        .map((d) => d.data())
        .filter((item) => !item.status || item.status === 'APPROVED')
        .filter((item) => (!sectorFilter ? true : item.sector === sectorFilter))
        .filter((item) => (!categoryFilter ? true : (item.category || '').toUpperCase() === categoryFilter));
      res.json({ listings: items });
    } catch (err) {
      if (isPermissionOrIamError(err)) {
        res.json({ listings: [], clientQueryRecommended: true });
        return;
      }
      res.status(500).json({ error: err instanceof Error ? err.message : 'Failed to load public listings.' });
    }
  });

  app.get('/api/public/listings/:id', async (req: Request, res: Response) => {
    const id = String(req.params.id || '').trim();
    if (!id) {
      res.status(400).json({ error: 'Listing ID is required.' });
      return;
    }
    try {
      const snap = await adminDb.collection('listings').doc(id).get();
      if (!snap.exists) {
        res.status(404).json({ error: 'Listing not found.' });
        return;
      }
      const data = snap.data()!;
      if (data.status !== 'APPROVED' && data.verificationStatus !== 'verified') {
        res.status(403).json({ error: 'Listing is awaiting Admin approval.' });
        return;
      }
      res.json({ listing: data });
    } catch (err) {
      if (isPermissionOrIamError(err)) {
        res.status(503).json({ error: 'Listing service temporarily unavailable.' });
        return;
      }
      res.status(500).json({ error: err instanceof Error ? err.message : 'Failed to fetch listing.' });
    }
  });

  app.post('/api/shortlets/bookings', bookingRateLimit, requireAuth, async (req: AuthenticatedRequest, res: Response) => {
    const authUser = req.authUser!;
    const {
      listingId,
      checkIn,
      checkOut,
      durationUnit = 'night',
      durationCount,
      guests = 1,
      guestName = '',
      guestPhone = '',
      paymentProvider = 'Paystack',
    } = req.body || {};

    const dates = expandDateRangeIso(String(checkIn || ''), String(checkOut || ''));
    if (!listingId || !dates) {
      res.status(400).json({ error: 'Valid listingId, checkIn, and checkOut dates are required.' });
      return;
    }

    try {
      const userSnap = await adminDb.collection('users').doc(authUser.uid).get();
      const userProfile = userSnap.data();
      const verified = authUser.emailVerified || Boolean(userProfile?.emailOtpVerified);
      if (!verified) {
        res.status(403).json({ error: 'Complete Email / OTP verification before making a booking.' });
        return;
      }

      const listingRef = adminDb.collection('listings').doc(String(listingId));
      const bookingId = `bk-${Date.now()}-${crypto.randomInt(100, 999)}`;
      const bookingRef = adminDb.collection('bookings').doc(bookingId);
      const reference = `SA-SH-${crypto.randomInt(100000, 999999)}`;

      const createdBooking = await adminDb.runTransaction(async (tx) => {
        const listingSnap = await tx.get(listingRef);
        if (!listingSnap.exists) {
          throw new Error('Listing not found.');
        }
        const listing = listingSnap.data()!;
        if (listing.status !== 'APPROVED' && listing.verificationStatus !== 'verified') {
          throw new Error('This shortlet is awaiting SMART ASSETZ Admin approval.');
        }

        const blockedSet = new Set<string>(listing.shortletDetails?.blockedDates || []);
        for (const d of dates) {
          if (blockedSet.has(d)) {
            throw new Error(`Date ${d} is blocked by the host.`);
          }
        }

        const existingRanges = Array.isArray(listing.bookedDateRanges) ? listing.bookedDateRanges : [];
        for (const r of existingRanges) {
          if (rangesOverlap(String(checkIn), String(checkOut), String(r.checkIn), String(r.checkOut))) {
            throw new Error(`Selected stay overlaps with an existing confirmed reservation (${r.checkIn} to ${r.checkOut}).`);
          }
        }

        const dailyRate = Number(listing.nightlyRate || listing.shortletDetails?.dailyRate || listing.price || 50000);
        const weekendRate = Number(listing.shortletDetails?.weekendRate || dailyRate);
        const cautionDeposit = Number(listing.cautionDeposit ?? listing.shortletDetails?.cautionDeposit ?? 0);
        let accommodationTotal = 0;
        for (const iso of dates) {
          const day = new Date(`${iso}T00:00:00Z`).getUTCDay();
          accommodationTotal += day === 5 || day === 6 ? weekendRate : dailyRate;
        }
        const serviceFee = Math.round(accommodationTotal * 0.04);
        const grandTotal = accommodationTotal + cautionDeposit + serviceFee;

        const nextRanges = [
          ...existingRanges,
          { bookingId, checkIn: String(checkIn), checkOut: String(checkOut), guestUid: authUser.uid },
        ];

        tx.update(listingRef, {
          bookedDateRanges: nextRanges,
          updatedAt: FieldValue.serverTimestamp(),
        });

        const safeUnit = ['night', 'week', 'month', 'year'].includes(String(durationUnit))
          ? String(durationUnit)
          : 'night';
        const safeCount = Number(durationCount) || dates.length;
        const bookingDoc = {
          id: bookingId,
          ownerId: authUser.uid,
          guestUid: authUser.uid,
          guestEmail: authUser.email,
          hostId: listing.ownerId || '',
          reference,
          listingId: listing.id,
          listingTitle: listing.title,
          sector: listing.sector || 'shortlets',
          category: listing.category || 'SHORTLET',
          city: listing.location?.city || 'Lagos',
          guestName: String(guestName || userProfile?.fullName || 'Guest'),
          guestPhone: String(guestPhone || userProfile?.phone || ''),
          checkIn: String(checkIn),
          checkOut: String(checkOut),
          durationUnit: safeUnit,
          durationCount: safeCount,
          guests: Number(guests) || 1,
          roomSummary: `${listing.shortletDetails?.apartmentType || 'Shortlet'} (${dates.length} nights)`,
          totalAmount: grandTotal,
          cautionDeposit,
          paymentProvider: paymentProvider === 'Flutterwave' ? 'Flutterwave' : 'Paystack',
          payoutStatus: 'ESCROW_HELD',
          status: 'Confirmed',
          stayStatus: 'Upcoming',
          keyHandedOver: false,
          createdAt: new Date().toISOString().slice(0, 10),
          updatedAt: FieldValue.serverTimestamp(),
        };
        tx.set(bookingRef, bookingDoc);
        return bookingDoc;
      });

      res.status(201).json({ ok: true, booking: createdBooking });
      void dispatchPushAndInAppNotification({
        recipientUid: authUser.uid,
        senderUid: authUser.uid,
        category: 'booking_confirmation',
        title: `Booking Confirmed: ${createdBooking.reference}`,
        body: `Your reservation at ${createdBooking.listingTitle} (${createdBooking.checkIn} to ${createdBooking.checkOut}) is confirmed.`,
        link: '/account?tab=bookings',
        listingId: createdBooking.listingId,
        bookingId: createdBooking.id,
      });
      if (createdBooking.hostId && createdBooking.hostId !== authUser.uid) {
        void dispatchPushAndInAppNotification({
          recipientUid: createdBooking.hostId,
          senderUid: authUser.uid,
          category: 'booking_confirmation',
          title: `New Guest Booking: ${createdBooking.reference}`,
          body: `${createdBooking.guestName} booked ${createdBooking.listingTitle} (${createdBooking.checkIn} to ${createdBooking.checkOut}).`,
          link: '/shortlet-host',
          listingId: createdBooking.listingId,
          bookingId: createdBooking.id,
        });
      }
    } catch (err) {
      if (isPermissionOrIamError(err)) {
        res.status(503).json({
          error: 'Handing reservation over to verified browser session.',
          clientTransactionFallback: true,
        });
        return;
      }
      res.status(409).json({ error: err instanceof Error ? err.message : 'Unable to reserve dates.' });
    }
  });

  app.post('/api/bookings/:id/key-handover', requireAuth, async (req: AuthenticatedRequest, res: Response) => {
    const authUser = req.authUser!;
    const bookingId = String(req.params.id || '').trim();
    if (!bookingId) {
      res.status(400).json({ error: 'Booking ID is required.' });
      return;
    }
    try {
      const bookingRef = adminDb.collection('bookings').doc(bookingId);
      const snap = await bookingRef.get();
      if (!snap.exists) {
        res.status(404).json({ error: 'Booking record not found.' });
        return;
      }
      const data = snap.data()!;
      const adminAllowed = await isAdminUid(authUser.uid, authUser.email);
      if (!adminAllowed && data.hostId !== authUser.uid) {
        res.status(403).json({ error: 'Only the property host or platform admin can confirm key handover.' });
        return;
      }
      const nowIso = new Date().toISOString();
      const nights =
        data.checkIn && data.checkOut
          ? Math.max(
              1,
              Math.round(
                (new Date(`${data.checkOut}T00:00:00Z`).getTime() -
                  new Date(`${data.checkIn}T00:00:00Z`).getTime()) /
                  86400000
              )
            )
          : Math.max(1, Number(data.durationCount || 1));
      const stayEndsAt = new Date(Date.now() + nights * 86400000).toISOString();

      await bookingRef.update({
        keyHandedOver: true,
        keyHandedOverAt: nowIso,
        stayCountdownStartedAt: nowIso,
        stayEndsAt,
        stayStatus: 'Checked In',
        status: 'Confirmed',
        updatedAt: FieldValue.serverTimestamp(),
      });

      res.json({
        ok: true,
        keyHandedOver: true,
        keyHandedOverAt: nowIso,
        stayCountdownStartedAt: nowIso,
        stayEndsAt,
      });
      const guestRecipient = String(data.guestUid || data.ownerId || '');
      if (guestRecipient) {
        void dispatchPushAndInAppNotification({
          recipientUid: guestRecipient,
          senderUid: authUser.uid,
          category: 'booking_confirmation',
          title: 'Key Handed Over — Stay Countdown Live',
          body: `Your keys for ${data.listingTitle || 'your stay'} are confirmed. Track your remaining time in Account Hub.`,
          link: '/account?tab=bookings',
          listingId: data.listingId,
          bookingId,
        });
      }
    } catch (err) {
      res.status(500).json({
        error: err instanceof Error ? err.message : 'Unable to confirm key handover.',
      });
    }
  });

  app.post('/api/admin/listings/:id/review', requireAuth, async (req: AuthenticatedRequest, res: Response) => {
    const authUser = req.authUser!;
    const adminAllowed = await isAdminUid(authUser.uid, authUser.email);
    if (!adminAllowed) {
      res.status(403).json({ error: 'Strict Admin Role required for listing approvals.' });
      return;
    }

    const id = String(req.params.id || '').trim();
    const status = req.body?.status === 'APPROVED' ? 'APPROVED' : req.body?.status === 'REJECTED' ? 'REJECTED' : null;
    const note = typeof req.body?.note === 'string' ? req.body.note.slice(0, 500) : '';
    if (!id || !status) {
      res.status(400).json({ error: 'Valid listing ID and status (APPROVED or REJECTED) required.' });
      return;
    }

    try {
      const verificationStatus = status === 'APPROVED' ? 'verified' : 'unverified';
      const listingRef = adminDb.collection('listings').doc(id);
      const listingSnap = await listingRef.get();
      const listingData = listingSnap.data();
      await listingRef.update({
        status,
        verificationStatus,
        verificationNote: note || (status === 'APPROVED' ? 'Approved live by SMART ASSETZ Super Admin.' : 'Rejected during Admin review.'),
        updatedAt: FieldValue.serverTimestamp(),
      });
      res.json({ ok: true, id, status, verificationStatus });
      if (listingData?.ownerId) {
        void dispatchPushAndInAppNotification({
          recipientUid: String(listingData.ownerId),
          senderUid: authUser.uid,
          category: 'listing_update',
          title: status === 'APPROVED' ? 'Listing Approved & Live' : 'Listing Review Update',
          body:
            status === 'APPROVED'
              ? `"${listingData.title || id}" passed verification and is now live on SMART ASSETZ.`
              : `"${listingData.title || id}" requires attention: ${note || 'Review compliance feedback.'}`,
          link: `/listing/${id}`,
          listingId: id,
        });
      }
    } catch (err) {
      if (isPermissionOrIamError(err)) {
        res.status(503).json({
          error: 'Applying review update through secure account session.',
          clientFallback: true,
        });
        return;
      }
      res.status(500).json({ error: err instanceof Error ? err.message : 'Review update failed.' });
    }
  });

  app.get('/api/listings', requireAuth, async (req: AuthenticatedRequest, res: Response) => {
    const authUser = req.authUser!;
    try {
      const adminAllowed = await isAdminUid(authUser.uid, authUser.email);
      const snap = adminAllowed
        ? await adminDb.collection('listings').get()
        : await adminDb.collection('listings').where('ownerId', '==', authUser.uid).get();
      const listings = snap.docs.map((d) => d.data());
      res.json({ listings });
    } catch (err) {
      if (isPermissionOrIamError(err)) {
        res.status(503).json({
          error: 'Client Firestore session handling listing read.',
          clientFallback: true,
        });
        return;
      }
      res.status(500).json({ error: err instanceof Error ? err.message : 'Failed to load listings.' });
    }
  });

  app.post('/api/listings', requireAuth, async (req: AuthenticatedRequest, res: Response) => {
    const authUser = req.authUser!;
    const payload = req.body?.listing as Record<string, unknown> | undefined;
    if (!payload || typeof payload !== 'object' || typeof payload.title !== 'string') {
      res.status(400).json({ error: 'Valid listing payload is required.' });
      return;
    }

    try {
      const adminAllowed = await isAdminUid(authUser.uid, authUser.email);
      const userSnap = await adminDb.collection('users').doc(authUser.uid).get();
      const profile = userSnap.data() || {};
      const verifiedEmail = authUser.emailVerified || Boolean(profile.emailOtpVerified);
      if (!verifiedEmail) {
        res.status(403).json({ error: 'Complete email verification before creating listings.' });
        return;
      }
      if (!adminAllowed && profile.verificationStatus !== 'VERIFIED') {
        res.status(403).json({ error: 'Partner verification is required before listing properties.' });
        return;
      }
      if (!adminAllowed && profile.subscriptionStatus !== 'ACTIVE') {
        res.status(403).json({ error: 'Active Partner subscription is required before uploading listings.' });
        return;
      }

      const sector = String(payload.sector || 'shortlets');
      const images = Array.isArray(payload.images) ? payload.images : [];
      if (sector === 'shortlets' && images.length < 5) {
        res.status(400).json({ error: 'Shortlets require at least 5 high-resolution photos.' });
        return;
      }

      const id = String(payload.id || `lst-${Date.now()}-${crypto.randomInt(100, 999)}`);
      const docPayload = {
        ...payload,
        id,
        ownerId: authUser.uid,
        status: adminAllowed && payload.status === 'APPROVED' ? 'APPROVED' : 'PENDING_REVIEW',
        verificationStatus: adminAllowed && payload.verificationStatus === 'verified' ? 'verified' : 'pending',
        updatedAt: FieldValue.serverTimestamp(),
      };

      await adminDb.collection('listings').doc(id).set(docPayload);
      res.status(201).json({ ok: true, listing: docPayload });
    } catch (err) {
      if (isPermissionOrIamError(err)) {
        res.status(503).json({
          error: 'Handing listing creation over to verified client session.',
          clientFallback: true,
        });
        return;
      }
      res.status(500).json({ error: err instanceof Error ? err.message : 'Unable to create listing.' });
    }
  });

  app.patch('/api/listings/:id', requireAuth, async (req: AuthenticatedRequest, res: Response) => {
    const authUser = req.authUser!;
    const id = String(req.params.id || '').trim();
    const updates = req.body?.updates as Record<string, unknown> | undefined;
    if (!id || !updates || typeof updates !== 'object') {
      res.status(400).json({ error: 'Valid listing ID and update payload are required.' });
      return;
    }

    try {
      const adminAllowed = await isAdminUid(authUser.uid, authUser.email);
      const listingRef = adminDb.collection('listings').doc(id);
      const snap = await listingRef.get();
      if (!snap.exists) {
        res.status(404).json({ error: 'Listing not found in database.' });
        return;
      }
      const existing = snap.data()!;
      if (!adminAllowed && existing.ownerId !== authUser.uid) {
        res.status(403).json({ error: 'You can only edit properties that belong to your Partner account.' });
        return;
      }

      const nextSector = String(updates.sector || existing.sector || 'shortlets');
      const nextImages = Array.isArray(updates.images) ? updates.images : existing.images || [];
      if (nextSector === 'shortlets' && nextImages.length < 5) {
        res.status(400).json({ error: 'Shortlets must keep at least 5 photos.' });
        return;
      }

      const allowedKeys = [
        'title',
        'description',
        'price',
        'priceUnit',
        'nightlyRate',
        'cautionDeposit',
        'maxGuests',
        'amenities',
        'location',
        'images',
        'videoTourTitle',
        'landDetails',
        'propertyDetails',
        'hostelDetails',
        'shortletDetails',
        'hotelDetails',
      ];
      if (adminAllowed) {
        allowedKeys.push('featured', 'verificationStatus', 'status', 'verificationNote');
      }

      const sanitizedPatch: Record<string, unknown> = {
        updatedAt: FieldValue.serverTimestamp(),
      };
      for (const key of allowedKeys) {
        if (updates[key] !== undefined) {
          sanitizedPatch[key] = updates[key];
        }
      }

      await listingRef.set(sanitizedPatch, { merge: true });
      const updatedSnap = await listingRef.get();
      res.json({ ok: true, listing: updatedSnap.data() });
    } catch (err) {
      if (isPermissionOrIamError(err)) {
        res.status(503).json({
          error: 'Handing listing update over to verified client session.',
          clientFallback: true,
        });
        return;
      }
      res.status(500).json({ error: err instanceof Error ? err.message : 'Unable to update listing.' });
    }
  });

  app.delete('/api/listings/:id', requireAuth, async (req: AuthenticatedRequest, res: Response) => {
    const authUser = req.authUser!;
    const id = String(req.params.id || '').trim();
    if (!id) {
      res.status(400).json({ error: 'Listing ID is required.' });
      return;
    }

    try {
      const adminAllowed = await isAdminUid(authUser.uid, authUser.email);
      const listingRef = adminDb.collection('listings').doc(id);
      const snap = await listingRef.get();
      if (!snap.exists) {
        res.json({ ok: true, id, removedLocallyOnly: true });
        return;
      }
      const existing = snap.data()!;
      if (!adminAllowed && existing.ownerId !== authUser.uid) {
        res.status(403).json({ error: 'You can only remove listings created by your account.' });
        return;
      }

      const activeBookingsSnap = await adminDb
        .collection('bookings')
        .where('listingId', '==', id)
        .get();
      const todayIso = new Date().toISOString().slice(0, 10);
      const blockingBooking = activeBookingsSnap.docs.find((d) => {
        const b = d.data();
        return (
          b.status !== 'Cancelled' &&
          b.stayStatus !== 'Checked Out' &&
          b.stayStatus !== 'Cancelled' &&
          (!b.checkOut || String(b.checkOut) >= todayIso)
        );
      });
      if (blockingBooking && !adminAllowed) {
        res.status(409).json({
          error: 'Cannot delete a property with an active or upcoming guest booking.',
        });
        return;
      }

      await listingRef.delete();
      res.json({ ok: true, id });
    } catch (err) {
      if (isPermissionOrIamError(err)) {
        res.status(503).json({
          error: 'Handing listing deletion over to verified client session.',
          clientFallback: true,
        });
        return;
      }
      res.status(500).json({ error: err instanceof Error ? err.message : 'Unable to delete listing.' });
    }
  });

  app.post('/api/notifications/token', requireAuth, async (req: AuthenticatedRequest, res: Response) => {
    const authUser = req.authUser!;
    const token = String(req.body?.token || '').trim();
    const platform = req.body?.platform === 'android' || req.body?.platform === 'ios' ? req.body.platform : 'web';
    if (token.length < 10 || token.length > 512) {
      res.status(400).json({ error: 'Valid FCM device token is required.' });
      return;
    }
    try {
      const hash = crypto.createHash('sha256').update(token).digest('hex').slice(0, 16);
      const tokenDocId = `fcm_${authUser.uid.slice(0, 24)}_${hash}`;
      await adminDb.collection('fcmTokens').doc(tokenDocId).set(
        {
          id: tokenDocId,
          ownerId: authUser.uid,
          token,
          platform,
          topics: ['listing_update', 'booking_confirmation', 'partner_enquiry'],
          updatedAt: FieldValue.serverTimestamp(),
        },
        { merge: true }
      );
      res.json({ ok: true, id: tokenDocId });
    } catch (err) {
      if (isPermissionOrIamError(err)) {
        res.json({ ok: true, savedViaClientSdk: true });
        return;
      }
      res.status(500).json({ error: err instanceof Error ? err.message : 'Failed to register push token.' });
    }
  });

  app.delete('/api/notifications/token', requireAuth, async (req: AuthenticatedRequest, res: Response) => {
    const authUser = req.authUser!;
    const token = String(req.body?.token || '').trim();
    if (!token) {
      res.status(400).json({ error: 'Token is required.' });
      return;
    }
    try {
      const snap = await adminDb
        .collection('fcmTokens')
        .where('ownerId', '==', authUser.uid)
        .where('token', '==', token)
        .get();
      await Promise.all(snap.docs.map((d) => d.ref.delete()));
      res.json({ ok: true });
    } catch {
      res.json({ ok: true });
    }
  });

  app.post('/api/notifications/dispatch', bookingRateLimit, requireAuth, async (req: AuthenticatedRequest, res: Response) => {
    const authUser = req.authUser!;
    const rawCat = String(req.body?.category || '');
    const category: PushCategory =
      rawCat === 'booking_confirmation'
        ? 'booking_confirmation'
        : rawCat === 'partner_enquiry'
          ? 'partner_enquiry'
          : 'listing_update';
    const recipientUid = String(req.body?.recipientUid || authUser.uid).trim();
    const title = String(req.body?.title || '').trim().slice(0, 140);
    const body = String(req.body?.body || '').trim().slice(0, 500);
    const link =
      typeof req.body?.link === 'string' && req.body.link.startsWith('/')
        ? req.body.link.slice(0, 200)
        : undefined;
    const listingId = typeof req.body?.listingId === 'string' ? req.body.listingId.trim().slice(0, 128) : undefined;
    const bookingId = typeof req.body?.bookingId === 'string' ? req.body.bookingId.trim().slice(0, 128) : undefined;

    if (!title || !body) {
      res.status(400).json({ error: 'Notification title and body are required.' });
      return;
    }

    // Security check: non-admin users may only dispatch notifications to themselves
    // or in direct context of a specific listing/booking enquiry.
    if (recipientUid !== authUser.uid) {
      const adminAllowed = await isAdminUid(authUser.uid, authUser.email);
      if (!adminAllowed && !listingId && !bookingId) {
        res.status(403).json({ error: 'Not authorized to notify another user without a listing or booking reference.' });
        return;
      }
    }

    const result = await dispatchPushAndInAppNotification({
      recipientUid,
      senderUid: authUser.uid,
      category,
      title,
      body,
      link,
      listingId,
      bookingId,
    });
    res.json({ ok: true, ...result });
  });

  app.post('/api/inquiries/notify', bookingRateLimit, requireAuth, async (req: AuthenticatedRequest, res: Response) => {
    const authUser = req.authUser!;
    const allowedEvents = new Set([
      'enquiry',
      'chat_started',
      'chat_message',
      'inspection',
      'hostel_booking',
      'offer',
      'offer_response',
      'verification_request',
    ]);
    const eventType = String(req.body?.eventType || '').trim();
    if (!allowedEvents.has(eventType)) {
      res.status(400).json({ error: 'Invalid notification event type.' });
      return;
    }

    const cleanStr = (val: unknown, maxLen: number): string =>
      typeof val === 'string' ? val.trim().slice(0, maxLen) : '';
    const isValidEmailAddr = (val: string): boolean =>
      /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(val) && val.length <= 160;

    const recipientUid = cleanStr(req.body?.recipientUid, 128);
    const fallbackEmail = cleanStr(req.body?.fallbackEmail, 160).toLowerCase();
    const fallbackName = cleanStr(req.body?.fallbackName, 120) || 'Property Partner';
    const listingId = cleanStr(req.body?.listingId, 128);
    const listingTitle = cleanStr(req.body?.listingTitle, 200) || 'SMART ASSETZ Property';
    const city = cleanStr(req.body?.city, 60);
    const reference = cleanStr(req.body?.reference, 64);
    const actorName = cleanStr(req.body?.actorName, 120) || authUser.email.split('@')[0] || 'Member';
    const actorPhone = cleanStr(req.body?.actorPhone, 40) || 'Not supplied';
    const actorEmail = cleanStr(req.body?.actorEmail, 160).toLowerCase() || authUser.email;
    const message = cleanStr(req.body?.message, 1200);
    const preferredDate = cleanStr(req.body?.preferredDate, 20);
    const preferredTime = cleanStr(req.body?.preferredTime, 20);
    const inspectionMode = cleanStr(req.body?.inspectionMode, 32);
    const paymentTerms = cleanStr(req.body?.paymentTerms, 60);
    const note = cleanStr(req.body?.note, 500);
    const offeredAmount = Number(req.body?.offeredAmount || 0);
    const counterAmount = Number(req.body?.counterAmount || 0);
    const rawLink = cleanStr(req.body?.link, 200);
    const safeLink = rawLink.startsWith('/') ? rawLink : listingId ? `/listing/${listingId}` : '/account';
    const emailBaseUrl = getEmailPublicUrl(req);
    const ctaUrl = `${emailBaseUrl}${safeLink}`;

    // Resolve recipient email non-blockingly so Starter Tier IAM limits never drop notifications
    let targetEmail = eventType === 'verification_request' ? 'info@aysmartinvestmentltd.com' : '';
    let targetName = fallbackName;

    if (eventType !== 'verification_request' && recipientUid) {
      try {
        const userSnap = await adminDb.collection('users').doc(recipientUid).get();
        if (userSnap.exists) {
          const d = userSnap.data()!;
          if (typeof d.email === 'string' && isValidEmailAddr(d.email)) {
            targetEmail = d.email.trim().toLowerCase();
          }
          if (typeof d.fullName === 'string' && d.fullName.trim()) {
            targetName = d.fullName.trim();
          }
        }
        if (!targetEmail) {
          const partnerSnap = await adminDb.collection('partners').doc(`prt-${recipientUid}`).get();
          if (partnerSnap.exists) {
            const pd = partnerSnap.data()!;
            if (typeof pd.email === 'string' && isValidEmailAddr(pd.email)) {
              targetEmail = pd.email.trim().toLowerCase();
            }
          }
        }
      } catch {
        // Fallback below handles Starter Tier permissions
      }
    }
    if (!targetEmail && isValidEmailAddr(fallbackEmail)) {
      targetEmail = fallbackEmail;
    }

    const fmtNaira = (amount: number): string =>
      amount > 0 ? `₦${Math.round(amount).toLocaleString('en-NG')}` : '';

    let subject = `New SMART ASSETZ Alert — ${listingTitle}`;
    let eyebrow = 'Marketplace Notification';
    let heading = `Activity on ${listingTitle}`;
    let ctaLabel = 'Open in SMART ASSETZ';
    let rowsHtml = '';

    if (eventType === 'verification_request') {
      subject = `Field Verification Requested: ${listingTitle}`;
      eyebrow = 'Compliance & Registry Request';
      heading = 'Asset Verification Request Received';
      ctaLabel = 'Review Listing in Admin';
      rowsHtml = `
        <p style="margin:0 0 14px;color:#334155;font-size:14px;line-height:1.6;">
          <strong>${escapeHtml(actorName)}</strong> (${escapeHtml(actorEmail)}) requested physical field &amp; title verification for <strong>${escapeHtml(listingTitle)}</strong>${city ? ` in ${escapeHtml(city)}` : ''}.
        </p>
      `;
    } else if (eventType === 'enquiry' || eventType === 'chat_started' || eventType === 'chat_message') {
      eyebrow = 'Direct Buyer / Student Message';
      heading =
        eventType === 'enquiry'
          ? `New Enquiry on ${listingTitle}`
          : eventType === 'chat_started'
            ? `New Live Chat Started on ${listingTitle}`
            : `New Chat Reply on ${listingTitle}`;
      subject = `${heading} — SMART ASSETZ`;
      ctaLabel = 'Reply in SMART ASSETZ';
      rowsHtml = `
        <p style="margin:0 0 14px;color:#334155;font-size:14px;line-height:1.6;">
          Hello <strong>${escapeHtml(targetName)}</strong>, you have a new message from <strong>${escapeHtml(actorName)}</strong> regarding <strong>${escapeHtml(listingTitle)}</strong>.
        </p>
        <div style="margin:16px 0;padding:14px 16px;background-color:#FAF5FF;border-left:4px solid #F5A800;border-radius:10px;">
          <div style="font-size:12px;font-weight:700;color:#3E0A6E;margin-bottom:6px;">Message</div>
          <div style="font-size:14px;line-height:1.6;color:#1E293B;">${escapeHtml(message || 'Interested in inspecting or reserving this property.')}</div>
        </div>
        <p style="margin:0;color:#475569;font-size:13px;">Contact Phone: <strong>${escapeHtml(actorPhone)}</strong> · Email: <strong>${escapeHtml(actorEmail)}</strong></p>
      `;
    } else if (eventType === 'inspection') {
      eyebrow = 'Inspection Scheduled';
      heading = `Inspection Request — ${listingTitle}`;
      subject = `Inspection Booked (${reference || listingTitle}) — SMART ASSETZ`;
      ctaLabel = 'View Inspection Details';
      rowsHtml = `
        <p style="margin:0 0 14px;color:#334155;font-size:14px;line-height:1.6;">
          <strong>${escapeHtml(actorName)}</strong> booked a <strong>${escapeHtml(inspectionMode || 'physical')}</strong> inspection for <strong>${escapeHtml(listingTitle)}</strong>.
        </p>
        <div style="margin:16px 0;padding:14px 16px;background-color:#FAF5FF;border:1px solid #E5DDF5;border-radius:12px;font-size:13px;line-height:1.7;color:#1E293B;">
          ${reference ? `<div><strong>Reference:</strong> ${escapeHtml(reference)}</div>` : ''}
          <div><strong>Date &amp; Time:</strong> ${escapeHtml(preferredDate)} at ${escapeHtml(preferredTime)}</div>
          <div><strong>Visitor:</strong> ${escapeHtml(actorName)} (${escapeHtml(actorPhone)})</div>
          ${note ? `<div><strong>Notes:</strong> ${escapeHtml(note)}</div>` : ''}
        </div>
      `;
    } else if (eventType === 'hostel_booking') {
      eyebrow = 'Student Hostel Reservation';
      heading = `New Room Reservation — ${listingTitle}`;
      subject = `Hostel Slot Reserved (${reference || listingTitle}) — SMART ASSETZ`;
      ctaLabel = 'Manage Reservation';
      rowsHtml = `
        <p style="margin:0 0 14px;color:#334155;font-size:14px;line-height:1.6;">
          Student applicant <strong>${escapeHtml(actorName)}</strong> reserved a room slot at <strong>${escapeHtml(listingTitle)}</strong>${city ? ` (${escapeHtml(city)})` : ''}.
        </p>
        <div style="margin:16px 0;padding:14px 16px;background-color:#FAF5FF;border:1px solid #E5DDF5;border-radius:12px;font-size:13px;line-height:1.7;color:#1E293B;">
          ${reference ? `<div><strong>Booking Ref:</strong> ${escapeHtml(reference)}</div>` : ''}
          ${offeredAmount > 0 ? `<div><strong>Session Fee:</strong> ${escapeHtml(fmtNaira(offeredAmount))}</div>` : ''}
          <div><strong>Applicant Phone:</strong> ${escapeHtml(actorPhone)}</div>
          <div><strong>Applicant Email:</strong> ${escapeHtml(actorEmail)}</div>
        </div>
      `;
    } else if (eventType === 'offer') {
      eyebrow = 'Acquisition Offer';
      heading = `New Offer on ${listingTitle}`;
      subject = `Acquisition Offer (${fmtNaira(offeredAmount)}) — SMART ASSETZ`;
      ctaLabel = 'Review Offer in Portal';
      rowsHtml = `
        <p style="margin:0 0 14px;color:#334155;font-size:14px;line-height:1.6;">
          <strong>${escapeHtml(actorName)}</strong> submitted a formal offer of <strong>${escapeHtml(fmtNaira(offeredAmount))}</strong> (${escapeHtml(paymentTerms || 'Outright Payment')}) on <strong>${escapeHtml(listingTitle)}</strong>.
        </p>
        <p style="margin:0;color:#475569;font-size:13px;">Buyer Phone: <strong>${escapeHtml(actorPhone)}</strong></p>
      `;
    } else if (eventType === 'offer_response') {
      eyebrow = 'Offer Status Update';
      heading = `Your Offer on ${listingTitle} was ${escapeHtml(message || 'Updated')}`;
      subject = `Offer Update: ${listingTitle} — SMART ASSETZ`;
      ctaLabel = 'View Asset & Next Steps';
      rowsHtml = `
        <p style="margin:0 0 14px;color:#334155;font-size:14px;line-height:1.6;">
          The partner for <strong>${escapeHtml(listingTitle)}</strong> marked your offer as <strong>${escapeHtml(message || 'Updated')}</strong>${counterAmount > 0 ? ` with a counter-offer of <strong>${escapeHtml(fmtNaira(counterAmount))}</strong>` : ''}.
        </p>
        ${note ? `<p style="margin:0;color:#475569;font-size:13px;"><strong>Partner Note:</strong> ${escapeHtml(note)}</p>` : ''}
      `;
    }

    let emailResult: { sent: boolean; provider: string; error?: string } = {
      sent: false,
      provider: 'skipped',
    };

    if (targetEmail) {
      const html = buildSmartAssetzEmailLayout({
        publicBaseUrl: emailBaseUrl,
        preheader: `${heading} on SMART ASSETZ.`,
        eyebrow,
        title: heading,
        bodyHtml: rowsHtml,
        ctaLabel,
        ctaUrl,
      });
      emailResult = await sendTransactionalEmail({ to: targetEmail, subject, html });
    }

    // Send a confirmation email to the student/buyer when reserving a hostel or booking an inspection
    if (
      (eventType === 'hostel_booking' || eventType === 'inspection') &&
      isValidEmailAddr(actorEmail) &&
      actorEmail !== targetEmail
    ) {
      const receiptHeading =
        eventType === 'hostel_booking'
          ? `Reservation Received: ${listingTitle}`
          : `Inspection Scheduled: ${listingTitle}`;
      const receiptHtml = buildSmartAssetzEmailLayout({
        publicBaseUrl: emailBaseUrl,
        preheader: `${receiptHeading} — Ref ${reference || listingId}`,
        eyebrow: 'Customer Confirmation',
        title: receiptHeading,
        bodyHtml: `
          <p style="margin:0 0 14px;color:#334155;font-size:14px;line-height:1.6;">
            Hello <strong>${escapeHtml(actorName)}</strong>, your ${eventType === 'hostel_booking' ? 'hostel room reservation' : 'inspection appointment'} for <strong>${escapeHtml(listingTitle)}</strong> has been recorded and the property representative has been notified.
          </p>
          ${
            reference
              ? `<p style="margin:0;color:#3E0A6E;font-size:13px;font-weight:700;">Reference: ${escapeHtml(reference)}</p>`
              : ''
          }
        `,
        ctaLabel: 'Track Status in Account Hub',
        ctaUrl: `${emailBaseUrl}/account?tab=bookings`,
      });
      void sendTransactionalEmail({
        to: actorEmail,
        subject: `${receiptHeading} — SMART ASSETZ`,
        html: receiptHtml,
      }).catch(() => {});
    }

    const whatsappBackupUrl = buildServerWhatsAppBackupUrl(
      `Hello SMART ASSETZ Desk, following up on "${listingTitle}"${reference ? ` (Ref: ${reference})` : ''}${city ? ` in ${city}` : ''}. Name: ${actorName} (${actorPhone}).`
    );

    res.json({
      ok: true,
      emailSent: emailResult.sent,
      emailConfigured: Boolean(getResendApiKey()),
      provider: emailResult.provider,
      whatsappBackupUrl,
    });
  });

  app.post('/api/partners/kyc-notify', requireAuth, async (req: AuthenticatedRequest, res: Response) => {
    const authUser = req.authUser!;
    const adminAllowed = await isAdminUid(authUser.uid, authUser.email);
    if (!adminAllowed) {
      res.status(403).json({ error: 'Only authorized SMART ASSETZ Admins can send KYC status notifications.' });
      return;
    }

    const recipientUid = typeof req.body?.recipientUid === 'string' ? req.body.recipientUid.trim().slice(0, 128) : '';
    const fallbackEmail = typeof req.body?.fallbackEmail === 'string' ? req.body.fallbackEmail.trim().toLowerCase().slice(0, 160) : '';
    const partnerName = typeof req.body?.partnerName === 'string' ? req.body.partnerName.trim().slice(0, 120) : 'Partner';
    const rawStatus = String(req.body?.status || '').toUpperCase();
    const note = typeof req.body?.note === 'string' ? req.body.note.trim().slice(0, 400) : '';

    let targetEmail = '';
    if (recipientUid) {
      try {
        const userSnap = await adminDb.collection('users').doc(recipientUid).get();
        if (userSnap.exists && typeof userSnap.data()?.email === 'string') {
          targetEmail = String(userSnap.data()!.email).trim().toLowerCase();
        }
      } catch {
        // Starter Tier fallback below
      }
    }
    if (!targetEmail && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(fallbackEmail)) {
      targetEmail = fallbackEmail;
    }
    if (!targetEmail) {
      res.json({ ok: true, emailSent: false, reason: 'No target email resolved for partner.' });
      return;
    }

    const emailBaseUrl = getEmailPublicUrl(req);
    const isVerified = rawStatus === 'VERIFIED';
    const isRejected = rawStatus === 'REJECTED';
    const subject = isVerified
      ? 'KYC Approved — Your SMART ASSETZ Partner Portal is Now Active'
      : isRejected
        ? 'Action Required: Update Your SMART ASSETZ Partner KYC'
        : 'SMART ASSETZ Partner KYC Under Review';
    const title = isVerified
      ? 'Partner KYC Verified!'
      : isRejected
        ? 'KYC Verification Requires Attention'
        : 'Partner KYC In Review';
    const bodyText = isVerified
      ? `Congratulations ${escapeHtml(partnerName)}! Your SMART ASSETZ KYC and payout verification passed Admin approval. You can now open your Partner Dashboard, upload listings directly to your sector, and manage reservations.`
      : isRejected
        ? `Hello ${escapeHtml(partnerName)}, our compliance team reviewed your Partner KYC submission and requires an update before activation.${note ? ` Reviewer Note: ${escapeHtml(note)}` : ''}`
        : `Hello ${escapeHtml(partnerName)}, your SMART ASSETZ Partner KYC dossier is under review.`;

    const html = buildSmartAssetzEmailLayout({
      publicBaseUrl: emailBaseUrl,
      preheader: title,
      eyebrow: 'Partner Compliance & KYC',
      title,
      bodyHtml: `<p style="margin:0;color:#334155;font-size:14px;line-height:1.65;">${bodyText}</p>`,
      ctaLabel: isVerified ? 'Open Partner Dashboard' : 'Update KYC Profile',
      ctaUrl: `${emailBaseUrl}${isVerified ? '/partner-overview' : '/partner-onboarding'}`,
    });

    const mailResult = await sendTransactionalEmail({ to: targetEmail, subject, html });
    res.json({ ok: true, emailSent: mailResult.sent, provider: mailResult.provider });
  });

  // =========================================================================
  // WALLET, REFER & EARN, AND VTU AIRTIME / DATA ROUTES
  // =========================================================================
  const walletRateLimit = createRateLimiter({ windowMs: 10 * 60_000, max: 30, keyPrefix: 'wallet-vtu' });
  const referralRateLimit = createRateLimiter({ windowMs: 10 * 60_000, max: 15, keyPrefix: 'referral' });

  const DEFAULT_REFERRAL_CONFIG = {
    rewardMode: 'COINS' as 'COINS' | 'NGN_VTU',
    referrerRewardCoins: 500,
    refereeBonusCoins: 250,
    coinToNairaRate: 1,
    referrerRewardNaira: 500,
    refereeBonusNaira: 250,
    triggerEvent: 'EMAIL_VERIFIED' as 'EMAIL_VERIFIED' | 'FIRST_VERIFIED_BOOKING',
    programEnabled: true,
    minAirtimeNaira: 50,
    maxAirtimeNaira: 50000,
  };

  type ServerNetworkCode = 'MTN' | 'AIRTEL' | 'GLO' | '9MOBILE';

  const VTU_NETWORKS: Array<{
    code: ServerNetworkCode;
    label: string;
    serviceIdAirtime: string;
    serviceIdData: string;
  }> = [
    { code: 'MTN', label: 'MTN Nigeria', serviceIdAirtime: 'mtn', serviceIdData: 'mtn-data' },
    { code: 'AIRTEL', label: 'Airtel Nigeria', serviceIdAirtime: 'airtel', serviceIdData: 'airtel-data' },
    { code: 'GLO', label: 'Glo Nigeria', serviceIdAirtime: 'glo', serviceIdData: 'glo-data' },
    { code: '9MOBILE', label: '9mobile', serviceIdAirtime: 'etisalat', serviceIdData: 'etisalat-data' },
  ];

  const VTU_AIRTIME_PRESETS_NAIRA = [100, 200, 500, 1000, 2000, 5000];

  const VTU_DATA_PLANS: Array<{
    code: string;
    network: ServerNetworkCode;
    name: string;
    dataVolume: string;
    validity: string;
    priceNaira: number;
    tier: 'SME' | 'Corporate' | 'Direct';
    providerVariationCode: string;
  }> = [
    // MTN
    { code: 'MTN-500MB-30D', network: 'MTN', name: 'MTN 500MB Data', dataVolume: '500MB', validity: '30 Days', priceNaira: 200, tier: 'SME', providerVariationCode: 'mtn-20mb-100' },
    { code: 'MTN-1GB-30D', network: 'MTN', name: 'MTN 1GB Data', dataVolume: '1GB', validity: '30 Days', priceNaira: 350, tier: 'SME', providerVariationCode: 'mtn-1gb-350' },
    { code: 'MTN-2GB-30D', network: 'MTN', name: 'MTN 2GB Data', dataVolume: '2GB', validity: '30 Days', priceNaira: 700, tier: 'Corporate', providerVariationCode: 'mtn-2gb-700' },
    { code: 'MTN-3GB-30D', network: 'MTN', name: 'MTN 3GB Data', dataVolume: '3GB', validity: '30 Days', priceNaira: 1050, tier: 'Corporate', providerVariationCode: 'mtn-3gb-1050' },
    { code: 'MTN-5GB-30D', network: 'MTN', name: 'MTN 5GB Data', dataVolume: '5GB', validity: '30 Days', priceNaira: 1700, tier: 'Direct', providerVariationCode: 'mtn-5gb-1700' },
    { code: 'MTN-10GB-30D', network: 'MTN', name: 'MTN 10GB Data', dataVolume: '10GB', validity: '30 Days', priceNaira: 3200, tier: 'Direct', providerVariationCode: 'mtn-10gb-3200' },
    // Airtel
    { code: 'AIRTEL-500MB-30D', network: 'AIRTEL', name: 'Airtel 500MB Data', dataVolume: '500MB', validity: '30 Days', priceNaira: 200, tier: 'SME', providerVariationCode: 'airt-500mb-200' },
    { code: 'AIRTEL-1GB-30D', network: 'AIRTEL', name: 'Airtel 1GB Data', dataVolume: '1GB', validity: '30 Days', priceNaira: 380, tier: 'SME', providerVariationCode: 'airt-1gb-380' },
    { code: 'AIRTEL-2GB-30D', network: 'AIRTEL', name: 'Airtel 2GB Data', dataVolume: '2GB', validity: '30 Days', priceNaira: 750, tier: 'Corporate', providerVariationCode: 'airt-2gb-750' },
    { code: 'AIRTEL-5GB-30D', network: 'AIRTEL', name: 'Airtel 5GB Data', dataVolume: '5GB', validity: '30 Days', priceNaira: 1800, tier: 'Direct', providerVariationCode: 'airt-5gb-1800' },
    { code: 'AIRTEL-10GB-30D', network: 'AIRTEL', name: 'Airtel 10GB Data', dataVolume: '10GB', validity: '30 Days', priceNaira: 3400, tier: 'Direct', providerVariationCode: 'airt-10gb-3400' },
    // Glo
    { code: 'GLO-1GB-30D', network: 'GLO', name: 'Glo 1GB Data', dataVolume: '1GB', validity: '30 Days', priceNaira: 320, tier: 'Corporate', providerVariationCode: 'glo-1gb-320' },
    { code: 'GLO-2GB-30D', network: 'GLO', name: 'Glo 2GB Data', dataVolume: '2GB', validity: '30 Days', priceNaira: 640, tier: 'Corporate', providerVariationCode: 'glo-2gb-640' },
    { code: 'GLO-5GB-30D', network: 'GLO', name: 'Glo 5GB Data', dataVolume: '5GB', validity: '30 Days', priceNaira: 1550, tier: 'Direct', providerVariationCode: 'glo-5gb-1550' },
    { code: 'GLO-10GB-30D', network: 'GLO', name: 'Glo 10GB Data', dataVolume: '10GB', validity: '30 Days', priceNaira: 3000, tier: 'Direct', providerVariationCode: 'glo-10gb-3000' },
    // 9mobile
    { code: '9MOB-1GB-30D', network: '9MOBILE', name: '9mobile 1GB Data', dataVolume: '1GB', validity: '30 Days', priceNaira: 350, tier: 'SME', providerVariationCode: 'eti-1gb-350' },
    { code: '9MOB-2GB-30D', network: '9MOBILE', name: '9mobile 2GB Data', dataVolume: '2GB', validity: '30 Days', priceNaira: 700, tier: 'Corporate', providerVariationCode: 'eti-2gb-700' },
    { code: '9MOB-5GB-30D', network: '9MOBILE', name: '9mobile 5GB Data', dataVolume: '5GB', validity: '30 Days', priceNaira: 1700, tier: 'Direct', providerVariationCode: 'eti-5gb-1700' },
  ];

  function generateReferralCode(uid: string): string {
    const hash = crypto.createHash('sha256').update(`smartassetz-ref:${uid}`).digest('hex').toUpperCase();
    return `SA-${hash.slice(0, 6)}`;
  }

  function sanitizeReferralCode(raw: unknown): string {
    return String(raw || '')
      .trim()
      .toUpperCase()
      .replace(/[^A-Z0-9_-]/g, '')
      .slice(0, 24);
  }

  function normalizeNigerianPhone(raw: unknown): string | null {
    const digits = String(raw || '').replace(/\D/g, '');
    let local = digits;
    if (local.startsWith('234') && local.length === 13) {
      local = `0${local.slice(3)}`;
    }
    if (!/^0[789][01]\d{8}$/.test(local)) {
      return null;
    }
    return local;
  }

  function getVtuProviderStatus() {
    const apiKey = (process.env.VTPASS_API_KEY || '').trim();
    const publicKey = (process.env.VTPASS_PUBLIC_KEY || '').trim();
    const secretKey = (process.env.VTPASS_SECRET_KEY || '').trim();
    const baseUrl = (process.env.VTU_BASE_URL || 'https://sandbox.vtpass.com/api').trim().replace(/\/+$/, '');
    const providerConfigured = Boolean(apiKey && publicKey && secretKey);
    const mode: 'live' | 'sandbox' | 'unconfigured' = !providerConfigured
      ? 'unconfigured'
      : baseUrl.includes('sandbox')
        ? 'sandbox'
        : 'live';
    return {
      providerConfigured,
      providerName: (process.env.VTU_PROVIDER || 'vtpass').toUpperCase(),
      mode,
      baseUrl,
      apiKey,
      publicKey,
      secretKey,
    };
  }

  function buildVtpassRequestId(): string {
    // VTpass format: YYYYMMDDHHII + unique alphanumeric suffix (Africa/Lagos WAT = UTC+1)
    const lagos = new Date(Date.now() + 60 * 60 * 1000);
    const y = lagos.getUTCFullYear();
    const mo = String(lagos.getUTCMonth() + 1).padStart(2, '0');
    const d = String(lagos.getUTCDate()).padStart(2, '0');
    const h = String(lagos.getUTCHours()).padStart(2, '0');
    const mi = String(lagos.getUTCMinutes()).padStart(2, '0');
    const rand = crypto.randomBytes(4).toString('hex').toUpperCase();
    return `${y}${mo}${d}${h}${mi}SA${rand}`;
  }

  async function getReferralConfigServer() {
    try {
      const snap = await adminDb.collection('platformSettings').doc('referrals').get();
      if (snap.exists) {
        const d = snap.data() || {};
        return {
          rewardMode: d.rewardMode === 'NGN_VTU' ? ('NGN_VTU' as const) : ('COINS' as const),
          referrerRewardCoins: Number(d.referrerRewardCoins ?? DEFAULT_REFERRAL_CONFIG.referrerRewardCoins),
          refereeBonusCoins: Number(d.refereeBonusCoins ?? DEFAULT_REFERRAL_CONFIG.refereeBonusCoins),
          coinToNairaRate: Number(d.coinToNairaRate ?? DEFAULT_REFERRAL_CONFIG.coinToNairaRate),
          referrerRewardNaira: Number(d.referrerRewardNaira ?? DEFAULT_REFERRAL_CONFIG.referrerRewardNaira),
          refereeBonusNaira: Number(d.refereeBonusNaira ?? DEFAULT_REFERRAL_CONFIG.refereeBonusNaira),
          triggerEvent:
            d.triggerEvent === 'FIRST_VERIFIED_BOOKING'
              ? ('FIRST_VERIFIED_BOOKING' as const)
              : ('EMAIL_VERIFIED' as const),
          programEnabled: d.programEnabled !== false,
          minAirtimeNaira: Number(d.minAirtimeNaira ?? DEFAULT_REFERRAL_CONFIG.minAirtimeNaira),
          maxAirtimeNaira: Number(d.maxAirtimeNaira ?? DEFAULT_REFERRAL_CONFIG.maxAirtimeNaira),
        };
      }
    } catch {
      // fall through to defaults
    }
    return { ...DEFAULT_REFERRAL_CONFIG };
  }

  async function ensureWalletServer(uid: string, displayName: string) {
    const walletRef = adminDb.collection('wallets').doc(uid);
    const snap = await walletRef.get();
    if (snap.exists) {
      return snap.data() as Record<string, unknown>;
    }
    const referralCode = generateReferralCode(uid);
    const nowIso = new Date().toISOString();
    const firstName = (displayName || 'Member').trim().split(/\s+/)[0].slice(0, 60) || 'Member';
    const newWallet = {
      uid,
      referralCode,
      balanceNaira: 0,
      pendingRewardsNaira: 0,
      totalEarnedNaira: 0,
      totalSpentNaira: 0,
      currency: 'NGN',
      createdAt: nowIso,
      updatedAt: FieldValue.serverTimestamp(),
    };
    const codeRef = adminDb.collection('referralCodes').doc(referralCode);
    await adminDb.runTransaction(async (tx) => {
      const wSnap = await tx.get(walletRef);
      if (!wSnap.exists) {
        tx.set(walletRef, newWallet);
      }
      const cSnap = await tx.get(codeRef);
      if (!cSnap.exists) {
        tx.set(codeRef, {
          code: referralCode,
          ownerUid: uid,
          ownerFirstName: firstName,
          createdAt: nowIso,
          updatedAt: FieldValue.serverTimestamp(),
        });
      }
    });
    return { ...newWallet, updatedAt: nowIso };
  }

  async function isUserVerifiedForReferral(uid: string, tokenEmailVerified: boolean): Promise<boolean> {
    if (tokenEmailVerified) return true;
    try {
      const userSnap = await adminDb.collection('users').doc(uid).get();
      if (!userSnap.exists) return false;
      const d = userSnap.data() || {};
      return Boolean(d.emailVerified || d.emailOtpVerified);
    } catch {
      return false;
    }
  }

  async function settleReferralRewardAtomic(refereeUid: string): Promise<{
    credited: boolean;
    reason?: string;
    referrerRewardNaira?: number;
    refereeBonusNaira?: number;
  }> {
    const referralRef = adminDb.collection('referrals').doc(refereeUid);
    const nowIso = new Date().toISOString();

    const outcome = await adminDb.runTransaction(async (tx) => {
      const refSnap = await tx.get(referralRef);
      if (!refSnap.exists) {
        return { credited: false, reason: 'NO_REFERRAL' as const };
      }
      const referral = refSnap.data() || {};
      if (referral.status === 'CREDITED') {
        return { credited: false, reason: 'ALREADY_CREDITED' as const };
      }
      if (referral.status === 'REJECTED') {
        return { credited: false, reason: 'REJECTED' as const };
      }
      const referrerUid = String(referral.referrerUid || '');
      if (!referrerUid || referrerUid === refereeUid) {
        return { credited: false, reason: 'INVALID_REFERRER' as const };
      }

      const referrerRewardNaira = Math.max(0, Number(referral.referrerRewardNaira || 0));
      const refereeBonusNaira = Math.max(0, Number(referral.refereeBonusNaira || 0));

      const referrerWalletRef = adminDb.collection('wallets').doc(referrerUid);
      const refereeWalletRef = adminDb.collection('wallets').doc(refereeUid);
      const [referrerWSnap, refereeWSnap] = await Promise.all([
        tx.get(referrerWalletRef),
        tx.get(refereeWalletRef),
      ]);

      const referrerPrevBal = Number(referrerWSnap.data()?.balanceNaira || 0);
      const referrerPrevEarned = Number(referrerWSnap.data()?.totalEarnedNaira || 0);
      const referrerPrevPending = Number(referrerWSnap.data()?.pendingRewardsNaira || 0);
      const referrerNewBal = referrerPrevBal + referrerRewardNaira;
      const referrerCode = String(referrerWSnap.data()?.referralCode || generateReferralCode(referrerUid));

      const refereePrevBal = Number(refereeWSnap.data()?.balanceNaira || 0);
      const refereePrevEarned = Number(refereeWSnap.data()?.totalEarnedNaira || 0);
      const refereeNewBal = refereePrevBal + refereeBonusNaira;
      const refereeCode = String(refereeWSnap.data()?.referralCode || generateReferralCode(refereeUid));

      if (!referrerWSnap.exists) {
        tx.set(referrerWalletRef, {
          uid: referrerUid,
          referralCode: referrerCode,
          balanceNaira: referrerNewBal,
          pendingRewardsNaira: 0,
          totalEarnedNaira: referrerPrevEarned + referrerRewardNaira,
          totalSpentNaira: 0,
          currency: 'NGN',
          createdAt: nowIso,
          updatedAt: FieldValue.serverTimestamp(),
        });
      } else {
        tx.update(referrerWalletRef, {
          balanceNaira: referrerNewBal,
          pendingRewardsNaira: Math.max(0, referrerPrevPending - referrerRewardNaira),
          totalEarnedNaira: referrerPrevEarned + referrerRewardNaira,
          updatedAt: FieldValue.serverTimestamp(),
        });
      }

      if (!refereeWSnap.exists) {
        tx.set(refereeWalletRef, {
          uid: refereeUid,
          referralCode: refereeCode,
          balanceNaira: refereeNewBal,
          pendingRewardsNaira: 0,
          totalEarnedNaira: refereePrevEarned + refereeBonusNaira,
          totalSpentNaira: 0,
          currency: 'NGN',
          createdAt: nowIso,
          updatedAt: FieldValue.serverTimestamp(),
        });
      } else if (refereeBonusNaira > 0) {
        tx.update(refereeWalletRef, {
          balanceNaira: refereeNewBal,
          totalEarnedNaira: refereePrevEarned + refereeBonusNaira,
          updatedAt: FieldValue.serverTimestamp(),
        });
      }

      tx.update(referralRef, {
        status: 'CREDITED',
        creditedAt: nowIso,
        updatedAt: FieldValue.serverTimestamp(),
      });

      if (referrerRewardNaira > 0) {
        const txId = `wtx_ref_${refereeUid.slice(0, 12)}_${crypto.randomBytes(3).toString('hex')}`;
        tx.set(adminDb.collection('walletTransactions').doc(txId), {
          id: txId,
          ownerId: referrerUid,
          type: 'referral_reward',
          direction: 'credit',
          amountNaira: referrerRewardNaira,
          balanceAfterNaira: referrerNewBal,
          status: 'COMPLETED',
          reference: `REF-${String(referral.referralCode || '')}-${refereeUid.slice(0, 6).toUpperCase()}`,
          title: 'Referral Reward Credited',
          description: `${String(referral.refereeFirstName || 'Your invited friend')} verified their account.`,
          referralId: refereeUid,
          createdAt: nowIso,
          updatedAt: FieldValue.serverTimestamp(),
        });
      }

      if (refereeBonusNaira > 0) {
        const txId = `wtx_wel_${refereeUid.slice(0, 12)}_${crypto.randomBytes(3).toString('hex')}`;
        tx.set(adminDb.collection('walletTransactions').doc(txId), {
          id: txId,
          ownerId: refereeUid,
          type: 'welcome_bonus',
          direction: 'credit',
          amountNaira: refereeBonusNaira,
          balanceAfterNaira: refereeNewBal,
          status: 'COMPLETED',
          reference: `WEL-${String(referral.referralCode || '')}-${refereeUid.slice(0, 6).toUpperCase()}`,
          title: 'Welcome Referral Bonus',
          description: `Bonus credited for joining via referral code ${String(referral.referralCode || '')}.`,
          referralId: refereeUid,
          createdAt: nowIso,
          updatedAt: FieldValue.serverTimestamp(),
        });
      }

      return {
        credited: true,
        referrerUid,
        referrerRewardNaira,
        refereeBonusNaira,
        refereeFirstName: String(referral.refereeFirstName || 'A friend'),
      };
    });

    if (outcome.credited && outcome.referrerUid) {
      void dispatchPushAndInAppNotification({
        recipientUid: outcome.referrerUid,
        senderUid: refereeUid,
        category: 'listing_update',
        title: `You earned ₦${outcome.referrerRewardNaira}!`,
        body: `${outcome.refereeFirstName} verified their SMART ASSETZ account. Your referral reward has been added to your wallet.`,
        link: '/account?tab=wallet',
      });
      if ((outcome.refereeBonusNaira || 0) > 0) {
        void dispatchPushAndInAppNotification({
          recipientUid: refereeUid,
          senderUid: outcome.referrerUid,
          category: 'listing_update',
          title: `Welcome bonus: ₦${outcome.refereeBonusNaira} added!`,
          body: 'Your referral welcome bonus is ready in your SMART ASSETZ Wallet for airtime or data.',
          link: '/account?tab=wallet',
        });
      }
    }

    return outcome;
  }

  app.get('/api/wallet/me', requireAuth, async (req: AuthenticatedRequest, res: Response) => {
    const authUser = req.authUser!;
    const config = await getReferralConfigServer();
    try {
      const userSnap = await adminDb.collection('users').doc(authUser.uid).get();
      const displayName = String(userSnap.data()?.name || authUser.email.split('@')[0] || 'Member');
      const wallet = await ensureWalletServer(authUser.uid, displayName);

      const [txSnap, sentRefSnap, myRefSnap] = await Promise.all([
        adminDb
          .collection('walletTransactions')
          .where('ownerId', '==', authUser.uid)
          .limit(50)
          .get(),
        adminDb
          .collection('referrals')
          .where('referrerUid', '==', authUser.uid)
          .limit(50)
          .get(),
        adminDb.collection('referrals').doc(authUser.uid).get(),
      ]);

      const transactions = txSnap.docs
        .map((d) => d.data())
        .sort((a, b) => String(b.createdAt || '').localeCompare(String(a.createdAt || '')));
      const referrals = [
        ...sentRefSnap.docs.map((d) => d.data()),
        ...(myRefSnap.exists ? [myRefSnap.data()!] : []),
      ]
        .filter((item, idx, arr) => arr.findIndex((x) => x.id === item.id) === idx)
        .sort((a, b) => String(b.createdAt || '').localeCompare(String(a.createdAt || '')));

      res.json({
        ok: true,
        wallet,
        transactions,
        referrals,
        config,
        referralCode: wallet.referralCode,
      });
    } catch (err) {
      if (isPermissionOrIamError(err)) {
        res.status(200).json({
          ok: true,
          clientReadFallback: true,
          referralCode: generateReferralCode(authUser.uid),
          config,
          iamNote:
            'Server-side wallet automation requires Firestore IAM access (roles/datastore.user) on this project. Using client-safe read fallback.',
        });
        return;
      }
      res.status(500).json({ error: err instanceof Error ? err.message : 'Unable to load wallet.' });
    }
  });

  app.post(
    '/api/referrals/apply',
    referralRateLimit,
    requireAuth,
    async (req: AuthenticatedRequest, res: Response) => {
      const authUser = req.authUser!;
      const code = sanitizeReferralCode(req.body?.code);
      if (!code || code.length < 4) {
        res.status(400).json({ error: 'Enter a valid referral code (e.g., SA-XXXXXX).' });
        return;
      }
      try {
        const config = await getReferralConfigServer();
        if (!config.programEnabled) {
          res.status(400).json({ error: 'The Refer & Earn program is currently paused.' });
          return;
        }

        const existingRefSnap = await adminDb.collection('referrals').doc(authUser.uid).get();
        if (existingRefSnap.exists) {
          res.status(409).json({
            error: 'A referral code has already been applied to your account.',
            referral: existingRefSnap.data(),
          });
          return;
        }

        const codeSnap = await adminDb.collection('referralCodes').doc(code).get();
        if (!codeSnap.exists) {
          res.status(404).json({ error: 'Referral code not found. Double-check and try again.' });
          return;
        }
        const referrerUid = String(codeSnap.data()?.ownerUid || '');
        if (!referrerUid || referrerUid === authUser.uid) {
          res.status(400).json({ error: 'You cannot use your own referral code.' });
          return;
        }

        const userSnap = await adminDb.collection('users').doc(authUser.uid).get();
        const refereeFirstName =
          String(userSnap.data()?.name || authUser.email.split('@')[0] || 'Member')
            .trim()
            .split(/\s+/)[0]
            .slice(0, 60) || 'Member';
        const nowIso = new Date().toISOString();

        const referralDoc = {
          id: authUser.uid,
          referrerUid,
          refereeUid: authUser.uid,
          refereeFirstName,
          referralCode: code,
          status: 'PENDING_VERIFICATION',
          referrerRewardNaira: config.referrerRewardNaira,
          refereeBonusNaira: config.refereeBonusNaira,
          triggerEvent: config.triggerEvent,
          createdAt: nowIso,
          updatedAt: FieldValue.serverTimestamp(),
        };

        await adminDb.collection('referrals').doc(authUser.uid).set(referralDoc);

        // Update referrer's pending rewards indicator
        const referrerWalletRef = adminDb.collection('wallets').doc(referrerUid);
        await referrerWalletRef.set(
          {
            uid: referrerUid,
            referralCode: code,
            pendingRewardsNaira: FieldValue.increment(config.referrerRewardNaira),
            updatedAt: FieldValue.serverTimestamp(),
          },
          { merge: true }
        );

        // If user is already verified and trigger is EMAIL_VERIFIED, credit immediately
        let settled = { credited: false as boolean };
        const verified = await isUserVerifiedForReferral(authUser.uid, authUser.emailVerified);
        if (verified && config.triggerEvent === 'EMAIL_VERIFIED') {
          settled = await settleReferralRewardAtomic(authUser.uid);
        }

        res.json({
          ok: true,
          referral: { ...referralDoc, status: settled.credited ? 'CREDITED' : 'PENDING_VERIFICATION', updatedAt: nowIso },
          credited: settled.credited,
          message: settled.credited
            ? `Referral verified! ₦${config.referrerRewardNaira} credited to your referrer and ₦${config.refereeBonusNaira} added to your wallet.`
            : 'Referral linked! Rewards will be credited once your email verification is complete.',
        });
      } catch (err) {
        if (isPermissionOrIamError(err)) {
          res.status(503).json({
            error: 'Server-side referral crediting requires Firestore IAM permissions (roles/datastore.user).',
          });
          return;
        }
        res.status(500).json({ error: err instanceof Error ? err.message : 'Could not apply referral code.' });
      }
    }
  );

  app.post(
    '/api/referrals/claim-verified',
    referralRateLimit,
    requireAuth,
    async (req: AuthenticatedRequest, res: Response) => {
      const authUser = req.authUser!;
      try {
        const verified = await isUserVerifiedForReferral(authUser.uid, authUser.emailVerified);
        if (!verified) {
          res.status(400).json({
            ok: false,
            error: 'Please verify your email address first to unlock referral rewards.',
          });
          return;
        }

        const config = await getReferralConfigServer();
        const myRefSnap = await adminDb.collection('referrals').doc(authUser.uid).get();
        if (!myRefSnap.exists) {
          res.json({ ok: true, credited: false, reason: 'NO_REFERRAL' });
          return;
        }
        const myRef = myRefSnap.data() || {};
        if (myRef.triggerEvent === 'FIRST_VERIFIED_BOOKING') {
          const bookingSnap = await adminDb
            .collection('bookings')
            .where('ownerId', '==', authUser.uid)
            .where('status', '==', 'Confirmed')
            .limit(1)
            .get();
          if (bookingSnap.empty) {
            res.json({ ok: true, credited: false, reason: 'AWAITING_FIRST_BOOKING' });
            return;
          }
        }
        if (!config.programEnabled) {
          res.json({ ok: true, credited: false, reason: 'PROGRAM_PAUSED' });
          return;
        }

        const result = await settleReferralRewardAtomic(authUser.uid);
        res.json({ ok: true, ...result });
      } catch (err) {
        if (isPermissionOrIamError(err)) {
          res.status(503).json({
            error: 'Automated referral payout requires server Firestore IAM permissions (roles/datastore.user).',
          });
          return;
        }
        res.status(500).json({ error: err instanceof Error ? err.message : 'Unable to settle referral reward.' });
      }
    }
  );

  app.get('/api/vtu/catalog', requireAuth, async (_req: AuthenticatedRequest, res: Response) => {
    const provider = getVtuProviderStatus();
    const config = await getReferralConfigServer();
    res.json({
      providerConfigured: provider.providerConfigured,
      providerName: provider.providerName,
      mode: provider.mode,
      networks: VTU_NETWORKS,
      airtimePresetsNaira: VTU_AIRTIME_PRESETS_NAIRA,
      minAirtimeNaira: config.minAirtimeNaira,
      maxAirtimeNaira: config.maxAirtimeNaira,
      dataPlans: VTU_DATA_PLANS,
    });
  });

  app.post(
    '/api/vtu/purchase',
    walletRateLimit,
    requireAuth,
    async (req: AuthenticatedRequest, res: Response) => {
      const authUser = req.authUser!;
      const serviceType = req.body?.serviceType === 'data' ? 'data' : 'airtime';
      const network = String(req.body?.network || '').trim().toUpperCase() as ServerNetworkCode;
      const networkMeta = VTU_NETWORKS.find((n) => n.code === network);
      if (!networkMeta) {
        res.status(400).json({ error: 'Select a valid Nigerian network (MTN, Airtel, Glo, or 9mobile).' });
        return;
      }

      const phoneNumber = normalizeNigerianPhone(req.body?.phoneNumber);
      if (!phoneNumber) {
        res.status(400).json({ error: 'Enter a valid 11-digit Nigerian phone number (e.g., 08031234567).' });
        return;
      }

      const config = await getReferralConfigServer();
      let amountNaira = 0;
      let selectedPlan: (typeof VTU_DATA_PLANS)[number] | undefined;

      if (serviceType === 'data') {
        const planCode = String(req.body?.planCode || '').trim().toUpperCase();
        selectedPlan = VTU_DATA_PLANS.find((p) => p.code === planCode && p.network === network);
        if (!selectedPlan) {
          res.status(400).json({ error: 'Select a valid data bundle for the chosen network.' });
          return;
        }
        amountNaira = selectedPlan.priceNaira;
      } else {
        const rawAmt = Number(req.body?.amountNaira);
        if (!Number.isFinite(rawAmt) || rawAmt < config.minAirtimeNaira || rawAmt > config.maxAirtimeNaira) {
          res.status(400).json({
            error: `Airtime amount must be between ₦${config.minAirtimeNaira.toLocaleString()} and ₦${config.maxAirtimeNaira.toLocaleString()}.`,
          });
          return;
        }
        amountNaira = Math.round(rawAmt);
      }

      // Honest production guard: never debit user's wallet unless a live/sandbox VTU provider is configured
      const vtu = getVtuProviderStatus();
      if (!vtu.providerConfigured) {
        res.status(503).json({
          error:
            'Live airtime & data fulfillment is awaiting provider API keys on the server (VTPASS_API_KEY, VTPASS_PUBLIC_KEY, VTPASS_SECRET_KEY). Your wallet balance has not been charged.',
          code: 'VTU_NOT_CONFIGURED',
        });
        return;
      }

      const requestId = buildVtpassRequestId();
      const txId = `wtx_vtu_${crypto.randomBytes(6).toString('hex')}`;
      const nowIso = new Date().toISOString();
      const walletRef = adminDb.collection('wallets').doc(authUser.uid);
      const txRef = adminDb.collection('walletTransactions').doc(txId);

      // Step 1: Atomically verify balance & debit wallet BEFORE calling upstream provider
      let balanceAfterDebit = 0;
      try {
        await adminDb.runTransaction(async (tx) => {
          const wSnap = await tx.get(walletRef);
          const currentBalance = Number(wSnap.data()?.balanceNaira || 0);
          if (currentBalance < amountNaira) {
            throw new Error(`INSUFFICIENT_BALANCE:${currentBalance}`);
          }
          balanceAfterDebit = currentBalance - amountNaira;
          const prevSpent = Number(wSnap.data()?.totalSpentNaira || 0);
          tx.update(walletRef, {
            balanceNaira: balanceAfterDebit,
            totalSpentNaira: prevSpent + amountNaira,
            updatedAt: FieldValue.serverTimestamp(),
          });
          tx.set(txRef, {
            id: txId,
            ownerId: authUser.uid,
            type: serviceType === 'data' ? 'data_purchase' : 'airtime_purchase',
            direction: 'debit',
            amountNaira,
            balanceAfterNaira: balanceAfterDebit,
            status: 'PENDING',
            reference: requestId,
            title:
              serviceType === 'data'
                ? `${selectedPlan!.name}`
                : `${networkMeta.label} Airtime`,
            description:
              serviceType === 'data'
                ? `${selectedPlan!.dataVolume} (${selectedPlan!.validity}) to ${phoneNumber}`
                : `₦${amountNaira.toLocaleString()} recharge to ${phoneNumber}`,
            network,
            phoneNumber,
            ...(selectedPlan ? { planCode: selectedPlan.code } : {}),
            createdAt: nowIso,
            updatedAt: FieldValue.serverTimestamp(),
          });
        });
      } catch (err) {
        const msg = err instanceof Error ? err.message : '';
        if (msg.startsWith('INSUFFICIENT_BALANCE:')) {
          const bal = Number(msg.split(':')[1] || 0);
          res.status(400).json({
            error: `Insufficient wallet balance (₦${bal.toLocaleString()} available, ₦${amountNaira.toLocaleString()} required). Refer friends to earn more rewards.`,
            code: 'INSUFFICIENT_BALANCE',
          });
          return;
        }
        if (isPermissionOrIamError(err)) {
          res.status(503).json({
            error: 'Server wallet debit requires Firestore IAM permissions (roles/datastore.user).',
          });
          return;
        }
        res.status(500).json({ error: 'Unable to reserve wallet funds. No charge was made.' });
        return;
      }

      // Step 2: Fulfill via VTpass REST API
      const payload: Record<string, unknown> =
        serviceType === 'data'
          ? {
              request_id: requestId,
              serviceID: networkMeta.serviceIdData,
              billersCode: phoneNumber,
              variation_code: selectedPlan!.providerVariationCode,
              amount: amountNaira,
              phone: phoneNumber,
            }
          : {
              request_id: requestId,
              serviceID: networkMeta.serviceIdAirtime,
              amount: amountNaira,
              phone: phoneNumber,
            };

      let providerOk = false;
      let providerDesc = 'Provider error';
      try {
        const upstream = await fetch(`${vtu.baseUrl}/pay`, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            'api-key': vtu.apiKey,
            'secret-key': vtu.secretKey,
          },
          body: JSON.stringify(payload),
        });
        const json = (await upstream.json().catch(() => ({}))) as {
          code?: string;
          response_description?: string;
          content?: { transactions?: { status?: string } };
        };
        const statusStr = String(json?.content?.transactions?.status || '').toLowerCase();
        providerOk =
          upstream.ok && (json.code === '000' || statusStr === 'delivered' || statusStr === 'pending');
        providerDesc = String(json.response_description || upstream.statusText || 'Completed').slice(0, 220);
      } catch (err) {
        providerOk = false;
        providerDesc = err instanceof Error ? err.message.slice(0, 220) : 'Network error calling VTU provider';
      }

      if (providerOk) {
        await txRef.update({
          status: 'COMPLETED',
          providerResponse: providerDesc,
          updatedAt: FieldValue.serverTimestamp(),
        });
        void dispatchPushAndInAppNotification({
          recipientUid: authUser.uid,
          senderUid: authUser.uid,
          category: 'booking_confirmation',
          title: serviceType === 'data' ? 'Data Bundle Delivered' : 'Airtime Recharge Delivered',
          body: `${serviceType === 'data' ? selectedPlan!.name : `₦${amountNaira.toLocaleString()} ${network} airtime`} sent to ${phoneNumber}. Ref: ${requestId}`,
          link: '/account?tab=wallet',
        });
        res.json({
          ok: true,
          reference: requestId,
          status: 'COMPLETED',
          balanceAfterNaira: balanceAfterDebit,
          message: `${serviceType === 'data' ? selectedPlan!.name : `₦${amountNaira.toLocaleString()} ${network} airtime`} delivered to ${phoneNumber}.`,
        });
        return;
      }

      // Step 3: Automatic atomic refund if VTU provider failed
      const refundTxId = `wtx_rfd_${crypto.randomBytes(6).toString('hex')}`;
      let refundedBalance = balanceAfterDebit + amountNaira;
      try {
        await adminDb.runTransaction(async (tx) => {
          const wSnap = await tx.get(walletRef);
          const curBal = Number(wSnap.data()?.balanceNaira || 0);
          const curSpent = Number(wSnap.data()?.totalSpentNaira || 0);
          refundedBalance = curBal + amountNaira;
          tx.update(walletRef, {
            balanceNaira: refundedBalance,
            totalSpentNaira: Math.max(0, curSpent - amountNaira),
            updatedAt: FieldValue.serverTimestamp(),
          });
          tx.update(txRef, {
            status: 'REVERSED',
            providerResponse: providerDesc,
            updatedAt: FieldValue.serverTimestamp(),
          });
          tx.set(adminDb.collection('walletTransactions').doc(refundTxId), {
            id: refundTxId,
            ownerId: authUser.uid,
            type: 'refund',
            direction: 'credit',
            amountNaira,
            balanceAfterNaira: refundedBalance,
            status: 'COMPLETED',
            reference: `RFD-${requestId}`,
            title: 'Automatic VTU Refund',
            description: `Refunded failed ${network} ${serviceType} order (${phoneNumber}).`,
            network,
            phoneNumber,
            createdAt: new Date().toISOString(),
            updatedAt: FieldValue.serverTimestamp(),
          });
        });
      } catch {
        // leave flagged for admin reconciliation
      }

      res.status(502).json({
        error: `VTU fulfillment failed (${providerDesc}). ₦${amountNaira.toLocaleString()} has been automatically refunded to your wallet.`,
        balanceAfterNaira: refundedBalance,
      });
    }
  );

  app.get('/api/admin/setup-status', requireAuth, async (req: AuthenticatedRequest, res: Response) => {
    const authUser = req.authUser!;
    if (!(await isAdminUid(authUser.uid, authUser.email))) {
      res.status(403).json({ error: 'Administrator access required.' });
      return;
    }

    let firestoreAdminOk = false;
    let firestoreAdminNote = '';
    try {
      await adminDb.collection('platformSettings').doc('referrals').get();
      firestoreAdminOk = true;
    } catch (err) {
      firestoreAdminOk = false;
      firestoreAdminNote = isPermissionOrIamError(err)
        ? 'Server service account is missing roles/datastore.user on this project.'
        : err instanceof Error
          ? err.message.slice(0, 140)
          : 'Unable to reach Firestore via Admin SDK.';
    }

    const resendKey = Boolean((process.env.RESEND_API_KEY || process.env.EMAIL_API_KEY || '').trim());
    const emailFrom = (process.env.EMAIL_FROM || '').trim() || 'Not set (default: noreply@aysmartinvestmentltd.com)';
    const appPublicUrl = (process.env.APP_PUBLIC_URL || '').trim() || 'Not set';
    const paystackSecret = (process.env.PAYSTACK_SECRET_KEY || '').trim();
    const paystackPublic = (process.env.PAYSTACK_PUBLIC_KEY || '').trim();
    const paystackMode =
      !paystackSecret && !paystackPublic
        ? 'unconfigured'
        : paystackSecret.startsWith('sk_live_') || paystackPublic.startsWith('pk_live_')
          ? 'live'
          : 'test';
    const vtu = getVtuProviderStatus();
    const fxConfigured = Boolean((process.env.EXCHANGE_RATE_API_KEY || '').trim());

    res.json({
      ok: true,
      bootstrapAdminEmail: BOOTSTRAP_ADMIN_EMAIL,
      firebaseProjectId: firebaseConfig.projectId,
      firestoreDatabaseId: firebaseConfig.firestoreDatabaseId,
      firestoreAdminOk,
      firestoreAdminNote,
      resendConfigured: resendKey,
      emailFrom,
      appPublicUrl,
      paystackConfigured: Boolean(paystackSecret && paystackPublic),
      paystackMode,
      paystackWebhookPath: '/api/paystack/webhook',
      assetlinksConfigured: hasValidAndroidAssetLinks(),
      vtuConfigured: vtu.providerConfigured,
      vtuMode: vtu.mode,
      fxConfigured,
      checkedAt: new Date().toISOString(),
    });
  });

  app.get('/api/admin/referrals/overview', requireAuth, async (req: AuthenticatedRequest, res: Response) => {
    const authUser = req.authUser!;
    if (!(await isAdminUid(authUser.uid, authUser.email))) {
      res.status(403).json({ error: 'Administrator access required.' });
      return;
    }
    try {
      const [config, refSnap, txSnap] = await Promise.all([
        getReferralConfigServer(),
        adminDb.collection('referrals').limit(100).get(),
        adminDb.collection('walletTransactions').limit(100).get(),
      ]);
      const referrals = refSnap.docs
        .map((d) => d.data())
        .sort((a, b) => String(b.createdAt || '').localeCompare(String(a.createdAt || '')));
      const transactions = txSnap.docs
        .map((d) => d.data())
        .sort((a, b) => String(b.createdAt || '').localeCompare(String(a.createdAt || '')));
      res.json({ ok: true, config, referrals, transactions, vtuMode: getVtuProviderStatus().mode });
    } catch (err) {
      if (isPermissionOrIamError(err)) {
        const config = await getReferralConfigServer();
        res.json({ ok: true, clientReadFallback: true, config, referrals: [], transactions: [], vtuMode: getVtuProviderStatus().mode });
        return;
      }
      res.status(500).json({ error: err instanceof Error ? err.message : 'Unable to load referrals overview.' });
    }
  });

  app.post('/api/admin/referrals/config', requireAuth, async (req: AuthenticatedRequest, res: Response) => {
    const authUser = req.authUser!;
    if (!(await isAdminUid(authUser.uid, authUser.email))) {
      res.status(403).json({ error: 'Administrator access required.' });
      return;
    }
    const rewardMode = req.body?.rewardMode === 'NGN_VTU' ? 'NGN_VTU' : 'COINS';
    const referrerRewardCoins = Math.round(Number(req.body?.referrerRewardCoins ?? 500));
    const refereeBonusCoins = Math.round(Number(req.body?.refereeBonusCoins ?? 250));
    const coinToNairaRate = Number(req.body?.coinToNairaRate ?? 1);
    const referrerRewardNaira = Math.round(Number(req.body?.referrerRewardNaira ?? 500));
    const refereeBonusNaira = Math.round(Number(req.body?.refereeBonusNaira ?? 250));
    const minAirtimeNaira = Math.round(Number(req.body?.minAirtimeNaira ?? 50));
    const maxAirtimeNaira = Math.round(Number(req.body?.maxAirtimeNaira ?? 50000));
    const triggerEvent =
      req.body?.triggerEvent === 'FIRST_VERIFIED_BOOKING'
        ? ('FIRST_VERIFIED_BOOKING' as const)
        : ('EMAIL_VERIFIED' as const);
    const programEnabled = Boolean(req.body?.programEnabled);

    if (
      !Number.isFinite(referrerRewardCoins) ||
      referrerRewardCoins < 0 ||
      referrerRewardCoins > 1000000 ||
      !Number.isFinite(refereeBonusCoins) ||
      refereeBonusCoins < 0 ||
      refereeBonusCoins > 1000000 ||
      !Number.isFinite(coinToNairaRate) ||
      coinToNairaRate <= 0 ||
      coinToNairaRate > 10000 ||
      !Number.isFinite(referrerRewardNaira) ||
      referrerRewardNaira < 0 ||
      referrerRewardNaira > 50000 ||
      !Number.isFinite(refereeBonusNaira) ||
      refereeBonusNaira < 0 ||
      refereeBonusNaira > 50000 ||
      !Number.isFinite(minAirtimeNaira) ||
      minAirtimeNaira < 50 ||
      !Number.isFinite(maxAirtimeNaira) ||
      maxAirtimeNaira < minAirtimeNaira ||
      maxAirtimeNaira > 100000
    ) {
      res.status(400).json({ error: 'Invalid Smart Coins or reward configuration values.' });
      return;
    }

    const payload = {
      rewardMode,
      referrerRewardCoins,
      refereeBonusCoins,
      coinToNairaRate,
      referrerRewardNaira,
      refereeBonusNaira,
      triggerEvent,
      programEnabled,
      minAirtimeNaira,
      maxAirtimeNaira,
      updatedAt: FieldValue.serverTimestamp(),
    };
    try {
      await adminDb.collection('platformSettings').doc('referrals').set(payload);
      res.json({ ok: true, config: { ...payload, updatedAt: new Date().toISOString() } });
    } catch (err) {
      if (isPermissionOrIamError(err)) {
        res.status(503).json({
          error: 'Could not save server config due to Firestore IAM permissions. Client admin save will be used.',
        });
        return;
      }
      res.status(500).json({ error: err instanceof Error ? err.message : 'Unable to save config.' });
    }
  });

  app.post('/api/admin/referrals/credit', requireAuth, async (req: AuthenticatedRequest, res: Response) => {
    const authUser = req.authUser!;
    if (!(await isAdminUid(authUser.uid, authUser.email))) {
      res.status(403).json({ error: 'Administrator access required.' });
      return;
    }
    const refereeUid = String(req.body?.refereeUid || '').trim();
    if (!refereeUid || !/^[a-zA-Z0-9_-]{1,128}$/.test(refereeUid)) {
      res.status(400).json({ error: 'Valid refereeUid required.' });
      return;
    }
    try {
      const outcome = await settleReferralRewardAtomic(refereeUid);
      res.json({ ok: true, ...outcome });
    } catch (err) {
      res.status(500).json({ error: err instanceof Error ? err.message : 'Unable to credit referral.' });
    }
  });

  app.all('/api/*', (_req: Request, res: Response) => {
    res.status(404).json({ error: 'API endpoint not found.' });
  });

  const SELF_UNREGISTER_SW = [
    "self.addEventListener('install', function () { self.skipWaiting(); });",
    "self.addEventListener('activate', function (event) {",
    '  event.waitUntil(',
    '    caches.keys().then(function (keys) {',
    '      return Promise.all(keys.map(function (k) { return caches.delete(k); }));',
    '    }).then(function () { return self.registration.unregister(); })',
    '  );',
    '});',
  ].join('\n');

  function escapeHtmlAttr(input: string): string {
    return input
      .replace(/&/g, '&amp;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;');
  }

  async function renderHtmlWithDynamicOg(rawHtml: string, req: Request): Promise<string> {
    const rawBase = getPublicAppUrl(req);
    const baseUrl = rawBase.includes('localhost') || rawBase.includes('127.0.0.1')
      ? rawBase
      : rawBase.replace(/^http:\/\//i, 'https://');
    const cleanPath = (req.path || '/').replace(/\/+$/, '') || '/';
    const refParam = typeof req.query.ref === 'string'
      ? req.query.ref.trim().toUpperCase().replace(/[^A-Z0-9_-]/g, '').slice(0, 24)
      : '';

    let title = 'Smart Assetz | Verified Land, Homes, Hostels, Shortlets & Hotels';
    let description =
      'Verified land deals, residential homes, student hostels, serviced shortlets, and hotels across Nigeria — plus Smart Coins rewards.';

    const forwardedHost = String(req.headers['x-forwarded-host'] || req.headers.host || '')
      .split(',')[0]
      .trim()
      .split(':')[0]
      .toLowerCase();
    const isRootSite =
      (forwardedHost === 'aysmartinvestmentltd.com' ||
        forwardedHost === 'www.aysmartinvestmentltd.com') &&
      cleanPath === '/';

    if (refParam.length >= 4) {
      title = `Join Smart Assetz with Invite Code ${refParam} — Earn Smart Coins`;
      description = `Sign up on Smart Assetz using code ${refParam} to unlock your welcome Smart Coins bonus and access verified properties, land, hostels, and shortlets across Nigeria.`;
    } else if (isRootSite) {
      title = 'Smart Assetz | Official Website · AY SMART INVESTMENT LIMITED';
      description =
        'Download Smart Assetz for Android, iOS & Web (app.aysmartinvestmentltd.com). Explore verified Nigerian real estate, hospitality portals, Play Store previews, and strategic sponsorship opportunities.';
    } else if (cleanPath.startsWith('/listing/')) {
      const listingId = cleanPath.slice('/listing/'.length).replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 128);
      if (listingId) {
        try {
          const snap = await Promise.race([
            adminDb.collection('listings').doc(listingId).get(),
            new Promise<null>((resolve) => setTimeout(() => resolve(null), 1200)),
          ]);
          if (snap && snap.exists) {
            const d = snap.data() as Record<string, unknown>;
            const lTitle = String(d.title || 'Verified Property').slice(0, 90);
            const lCity = String(d.city || 'Nigeria').slice(0, 40);
            const lHood = String(d.neighbourhood || '').slice(0, 40);
            title = `${lTitle} — ${lCity} | Smart Assetz`;
            description = `Verified on Smart Assetz${lHood ? ` in ${lHood}, ${lCity}` : ` in ${lCity}`}. Inspect safely with escrow protection and Smart Ride dispatch.`;
          } else {
            title = 'Verified Listing | Smart Assetz';
          }
        } catch {
          title = 'Verified Listing | Smart Assetz';
        }
      }
    } else if (cleanPath === '/shortlets') {
      title = 'Verified Serviced Shortlets | Smart Assetz';
      description = 'Book inspected luxury apartments and serviced shortlets across Nigeria with instant confirmation and escrow protection.';
    } else if (cleanPath === '/land') {
      title = 'Verified Land & Surveyed Plots | Smart Assetz';
      description = 'Explore C of O, R of O, and Deed-verified land investments with transparent plot documentation on Smart Assetz.';
    } else if (cleanPath === '/properties') {
      title = 'Verified Homes & Commercial Properties | Smart Assetz';
      description = 'Rent or buy verified homes, duplexes, and commercial assets across Nigeria on Smart Assetz.';
    } else if (cleanPath === '/hostels') {
      title = 'Verified Campus Student Hostels | Smart Assetz';
      description = 'Reserve safe, verified student lodges and hostels near KWASU, Unilorin, and major Nigerian campuses.';
    } else if (cleanPath === '/hotels') {
      title = 'Verified Hotels & Executive Suites | Smart Assetz';
      description = 'Book trusted partner hotels and executive suites across Nigeria with Smart Assetz.';
    } else if (cleanPath === '/wallet') {
      title = 'Smart Coins Wallet & Refer & Earn | Smart Assetz';
      description = 'Invite friends to Smart Assetz and earn Smart Coins on every verified sign-up.';
    } else if (cleanPath === '/about' || cleanPath === '/company') {
      title = 'About Smart Assetz | AY SMART INVESTMENT LIMITED & Roadmap';
      description = 'Explore AY SMART INVESTMENT LIMITED (RC-7893029), all 5 Smart Assetz real estate & hospitality portals, App Store & Play Store install guides, and our 2026–2027 roadmap.';
    }

    const ogImageUrl = isRootSite
      ? `${baseUrl}/playstore/feature-graphic-1024x500.png`
      : `${baseUrl}/pwa-512x512.png`;
    const canonicalUrl = `${baseUrl}${req.originalUrl || cleanPath}`;
    const safeTitle = escapeHtmlAttr(title);
    const safeDesc = escapeHtmlAttr(description);
    const safeImg = escapeHtmlAttr(ogImageUrl);
    const safeUrl = escapeHtmlAttr(canonicalUrl);

    return rawHtml
      .replace(/<title>[^<]*<\/title>/i, `<title>${safeTitle}</title>`)
      .replace(/<meta\s+name="description"\s+content="[^"]*"\s*\/?>/i, `<meta name="description" content="${safeDesc}" />`)
      .replace(/<meta\s+property="og:url"\s+content="[^"]*"\s*\/?>/i, `<meta property="og:url" content="${safeUrl}" />`)
      .replace(/<meta\s+property="og:title"\s+content="[^"]*"\s*\/?>/i, `<meta property="og:title" content="${safeTitle}" />`)
      .replace(/<meta\s+property="og:description"\s+content="[^"]*"\s*\/?>/i, `<meta property="og:description" content="${safeDesc}" />`)
      .replace(/<meta\s+property="og:image"\s+content="[^"]*"\s*\/?>/i, `<meta property="og:image" content="${safeImg}" />`)
      .replace(/<meta\s+property="og:image:secure_url"\s+content="[^"]*"\s*\/?>/i, `<meta property="og:image:secure_url" content="${safeImg}" />`)
      .replace(/<meta\s+name="twitter:title"\s+content="[^"]*"\s*\/?>/i, `<meta name="twitter:title" content="${safeTitle}" />`)
      .replace(/<meta\s+name="twitter:description"\s+content="[^"]*"\s*\/?>/i, `<meta name="twitter:description" content="${safeDesc}" />`)
      .replace(/<meta\s+name="twitter:image"\s+content="[^"]*"\s*\/?>/i, `<meta name="twitter:image" content="${safeImg}" />`);
  }

  const httpServer = http.createServer(app);

  if (process.env.NODE_ENV !== 'production') {
    process.env.DISABLE_HMR = 'true';
    // Cleanly unregister any cached production service worker when running dev server
    app.get('/sw.js', (_req: Request, res: Response) => {
      res.setHeader('Cache-Control', 'no-cache, no-store, must-revalidate');
      res.type('application/javascript').send(SELF_UNREGISTER_SW);
    });
    // Guarantee Firebase Cloud Messaging background worker always serves JS cleanly
    app.get('/firebase-messaging-sw.js', (_req: Request, res: Response) => {
      const fcmSwPath = path.join(__dirname, 'public', 'firebase-messaging-sw.js');
      res.setHeader('Cache-Control', 'no-cache, no-store, must-revalidate');
      res.type('application/javascript').sendFile(fcmSwPath);
    });
    // Guarantee /registerSW.js always returns valid JS even when HMR WebSocket is disabled
    app.get('/registerSW.js', (_req: Request, res: Response) => {
      res.setHeader('Cache-Control', 'no-cache, no-store, must-revalidate');
      res.type('application/javascript').send(
        "if('serviceWorker' in navigator){window.addEventListener('load',function(){navigator.serviceWorker.register('/dev-sw.js?dev-sw',{scope:'/',type:'classic'}).catch(function(){});});}"
      );
    });
    // Only block missing production asset chunks, while letting real public/assets/* files pass through
    app.use('/assets', (req: Request, res: Response, next: NextFunction) => {
      const candidate = path.join(__dirname, 'public', 'assets', req.path);
      if (fs.existsSync(candidate) && fs.statSync(candidate).isFile()) {
        next();
        return;
      }
      res.status(404).type('text/plain').send('Asset not found');
    });

    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: {
        middlewareMode: true,
        hmr: false,
        ws: false,
      },
      appType: 'custom',
    });
    app.get('/@vite/client', async (_req: Request, res: Response, next: NextFunction) => {
      try {
        const result = await vite.transformRequest('/@vite/client');
        if (!result?.code) {
          next();
          return;
        }
        const safeCode = result.code
          .replace(/await wsTransport\.connect\(handlers\);/g, 'return;')
          .replace(/wsTransport\.send\(data\);/g, 'void data;');
        res.setHeader('Cache-Control', 'no-cache');
        res.type('application/javascript').send(safeCode);
      } catch {
        next();
      }
    });
    app.use(vite.middlewares);
    app.get('*', async (req: Request, res: Response, next: NextFunction) => {
      const reqPath = req.path || '/';
      if (
        reqPath.startsWith('/api/') ||
        reqPath.startsWith('/@') ||
        reqPath.startsWith('/src/') ||
        reqPath.startsWith('/node_modules/') ||
        /\.(?:js|mjs|cjs|ts|tsx|css|map|json|webmanifest|png|jpe?g|gif|webp|svg|ico|woff2?|ttf)$/i.test(reqPath)
      ) {
        next();
        return;
      }
      try {
        const rawHtml = fs.readFileSync(path.join(__dirname, 'index.html'), 'utf-8');
        const transformed = await vite.transformIndexHtml(req.originalUrl || '/', rawHtml);
        const finalHtml = await renderHtmlWithDynamicOg(transformed, req);
        res.status(200).setHeader('Content-Type', 'text/html; charset=utf-8').send(finalHtml);
      } catch (err) {
        next(err);
      }
    });
  } else {
    const distDir = path.join(__dirname, 'dist');
    const distIndexPath = path.join(distDir, 'index.html');
    app.use(express.static(distDir, { dotfiles: 'allow', index: false }));
    app.get('/dev-sw.js', (_req: Request, res: Response) => {
      res.setHeader('Cache-Control', 'no-cache, no-store, must-revalidate');
      res.type('application/javascript').send(SELF_UNREGISTER_SW);
    });
    app.get('*', async (req: Request, res: Response) => {
      const reqPath = req.path;
      if (
        reqPath.startsWith('/assets/') ||
        reqPath.startsWith('/.well-known/') ||
        /\.(?:js|mjs|cjs|css|map|json|webmanifest|png|jpe?g|gif|webp|svg|ico|woff2?|ttf)$/i.test(reqPath)
      ) {
        res.status(404).type('text/plain').send('Asset not found');
        return;
      }
      res.setHeader('Cache-Control', 'no-cache, no-store, must-revalidate');
      try {
        const rawHtml = fs.readFileSync(distIndexPath, 'utf-8');
        const finalHtml = await renderHtmlWithDynamicOg(rawHtml, req);
        res.status(200).setHeader('Content-Type', 'text/html; charset=utf-8').send(finalHtml);
      } catch {
        res.sendFile(distIndexPath);
      }
    });
  }

  const port = Number(process.env.PORT || 3000);
  httpServer.listen(port, '0.0.0.0', () => {
    console.log(`SMART ASSETZ server listening on http://0.0.0.0:${port}`);
  });
}

void startServer();
