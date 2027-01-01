// Browser WebAuthn platform authenticator helper (Facial Recognition / Face ID / Fingerprint & Thumbprint)

export interface RememberedDeviceAccount {
  uid: string;
  email: string;
  fullName: string;
  avatarUrl?: string;
  credentialId?: string;
  biometricReady: boolean;
  savedAt: string;
}

const REMEMBERED_KEY = 'aysmart_remembered_account_v1';

export function isBiometricSupported(): boolean {
  return (
    typeof window !== 'undefined' &&
    typeof window.PublicKeyCredential !== 'undefined' &&
    typeof navigator !== 'undefined' &&
    Boolean(navigator.credentials && navigator.credentials.create)
  );
}

export async function isPlatformBiometricAvailable(): Promise<boolean> {
  if (!isBiometricSupported()) return false;
  try {
    if (typeof window.PublicKeyCredential.isUserVerifyingPlatformAuthenticatorAvailable === 'function') {
      return await window.PublicKeyCredential.isUserVerifyingPlatformAuthenticatorAvailable();
    }
    return true;
  } catch {
    return false;
  }
}

function formatWebAuthnError(err: unknown, fallback: string): string {
  if (err && typeof err === 'object' && 'name' in err) {
    const name = String((err as { name?: string }).name);
    if (name === 'NotAllowedError') {
      return 'Biometric prompt was cancelled or timed out. Verify with Face ID, Thumbprint, or device passcode to continue.';
    }
    if (name === 'SecurityError') {
      return 'Facial and thumbprint biometrics require HTTPS or app.aysmartinvestmentltd.com (open in main browser tab if inside an embedded frame).';
    }
    if (name === 'NotSupportedError') {
      return 'No Face ID, Touch ID, or Thumbprint hardware sensor was detected on this device.';
    }
  }
  return err instanceof Error ? err.message : fallback;
}

export function getRememberedAccount(): RememberedDeviceAccount | null {
  if (typeof window === 'undefined') return null;
  try {
    const raw = window.localStorage.getItem(REMEMBERED_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as RememberedDeviceAccount;
    if (!parsed?.email || !parsed?.uid) return null;
    return parsed;
  } catch {
    return null;
  }
}

export function saveRememberedAccount(entry: RememberedDeviceAccount): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(REMEMBERED_KEY, JSON.stringify(entry));
  } catch {
    // ignore storage quota errors
  }
}

export function clearRememberedAccount(): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.removeItem(REMEMBERED_KEY);
  } catch {
    // ignore
  }
}

function bufferToBase64Url(buf: ArrayBuffer): string {
  const bytes = new Uint8Array(buf);
  let binary = '';
  for (let i = 0; i < bytes.byteLength; i++) {
    binary += String.fromCharCode(bytes[i]);
  }
  return btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

function base64UrlToUint8Array(base64url: string): Uint8Array<ArrayBuffer> {
  const padding = '='.repeat((4 - (base64url.length % 4)) % 4);
  const base64 = (base64url + padding).replace(/-/g, '+').replace(/_/g, '/');
  const raw = atob(base64);
  const buffer = new ArrayBuffer(raw.length);
  const view = new Uint8Array(buffer);
  for (let i = 0; i < raw.length; i++) {
    view[i] = raw.charCodeAt(i);
  }
  return view;
}

export async function enrollDeviceBiometric(
  uid: string,
  email: string,
  fullName: string
): Promise<{ ok: boolean; credentialId?: string; message?: string }> {
  if (!isBiometricSupported()) {
    return {
      ok: false,
      message: 'This browser does not support Facial Recognition / Fingerprint passkeys.',
    };
  }
  const platformReady = await isPlatformBiometricAvailable();
  if (!platformReady) {
    return {
      ok: false,
      message:
        'Enable Face ID, Windows Hello Facial/Fingerprint, or Android Biometrics in your device settings first.',
    };
  }
  try {
    const challenge = new Uint8Array(32);
    crypto.getRandomValues(challenge);
    const userIdBytes = new TextEncoder().encode(uid.slice(0, 60));

    const credential = (await navigator.credentials.create({
      publicKey: {
        challenge,
        rp: {
          name: 'SMART ASSETZ',
          id: window.location.hostname,
        },
        user: {
          id: userIdBytes,
          name: email,
          displayName: fullName,
        },
        pubKeyCredParams: [
          { alg: -7, type: 'public-key' },
          { alg: -257, type: 'public-key' },
        ],
        authenticatorSelection: {
          authenticatorAttachment: 'platform',
          userVerification: 'required',
          residentKey: 'preferred',
        },
        timeout: 60000,
      },
    })) as PublicKeyCredential | null;

    if (!credential) {
      return { ok: false, message: 'Biometric setup was cancelled.' };
    }

    const credentialId = bufferToBase64Url(credential.rawId);
    return { ok: true, credentialId };
  } catch (err) {
    return {
      ok: false,
      message: formatWebAuthnError(err, 'Unable to register Face / Thumb biometrics.'),
    };
  }
}

export async function unlockWithDeviceBiometric(
  credentialId?: string
): Promise<{ verified: boolean; message?: string }> {
  if (!isBiometricSupported() || !credentialId) {
    return {
      verified: false,
      message: 'Facial / Thumb biometric passkey is not enrolled on this device yet.',
    };
  }
  try {
    const challenge = new Uint8Array(32);
    crypto.getRandomValues(challenge);
    const allowId = base64UrlToUint8Array(credentialId);

    const assertion = await navigator.credentials.get({
      publicKey: {
        challenge,
        rpId: window.location.hostname,
        allowCredentials: [
          {
            id: allowId,
            type: 'public-key',
            transports: ['internal'],
          },
        ],
        userVerification: 'required',
        timeout: 60000,
      },
    });

    if (!assertion) {
      return { verified: false, message: 'Biometric unlock was cancelled.' };
    }
    return { verified: true };
  } catch (err) {
    return {
      verified: false,
      message: formatWebAuthnError(err, 'Face / Thumb verification failed or was cancelled.'),
    };
  }
}
