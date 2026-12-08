import type { PushSubscriptionRecord } from './types.ts';
import { getServerEnv } from './env.ts';

export interface PushDispatchResult {
  configured: boolean;
  sent: number;
  failed: number;
  skipped: number;
  expiredEndpoints: string[];
}

function base64UrlEncode(bytes: Uint8Array): string {
  let binary = '';
  for (let i = 0; i < bytes.length; i++) {
    binary += String.fromCharCode(bytes[i]!);
  }
  return btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/g, '');
}

function base64UrlDecode(input: string): Uint8Array {
  const padded = input.replace(/-/g, '+').replace(/_/g, '/');
  const padLen = (4 - (padded.length % 4)) % 4;
  const binary = atob(padded + '='.repeat(padLen));
  const out = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) {
    out[i] = binary.charCodeAt(i);
  }
  return out;
}

function encodeJsonPart(obj: Record<string, unknown>): string {
  const bytes = new TextEncoder().encode(JSON.stringify(obj));
  return base64UrlEncode(bytes);
}

async function importVapidSigningKey(
  publicKeyB64: string,
  privateKeyB64: string
): Promise<CryptoKey | null> {
  try {
    const pubBytes = base64UrlDecode(publicKeyB64);
    const privBytes = base64UrlDecode(privateKeyB64);

    // Uncompressed P-256 public key: 0x04 || X (32) || Y (32)
    if (pubBytes.length !== 65 || pubBytes[0] !== 0x04 || privBytes.length !== 32) {
      return null;
    }

    const x = base64UrlEncode(pubBytes.slice(1, 33));
    const y = base64UrlEncode(pubBytes.slice(33, 65));
    const d = base64UrlEncode(privBytes);

    return await crypto.subtle.importKey(
      'jwk',
      {
        kty: 'EC',
        crv: 'P-256',
        x,
        y,
        d,
        ext: true,
      },
      {
        name: 'ECDSA',
        namedCurve: 'P-256',
      },
      false,
      ['sign']
    );
  } catch {
    return null;
  }
}

function normalizeVapidSubject(subject: string): string {
  const trimmed = subject.trim();
  if (trimmed.startsWith('mailto:') || trimmed.startsWith('https://')) {
    return trimmed;
  }
  if (trimmed.includes('@')) {
    return `mailto:${trimmed}`;
  }
  return `https://${trimmed}`;
}

async function createVapidJwt(
  audience: string,
  subject: string,
  signingKey: CryptoKey
): Promise<string> {
  const exp = Math.floor(Date.now() / 1000) + 12 * 3600;
  const header = encodeJsonPart({ typ: 'JWT', alg: 'ES256' });
  const payload = encodeJsonPart({ aud: audience, exp, sub: subject });
  const unsigned = `${header}.${payload}`;
  const signatureBuffer = await crypto.subtle.sign(
    { name: 'ECDSA', hash: 'SHA-256' },
    signingKey,
    new TextEncoder().encode(unsigned)
  );
  const sig = base64UrlEncode(new Uint8Array(signatureBuffer));
  return `${unsigned}.${sig}`;
}

export async function sendTicklePushNotifications(
  subscriptions: ReadonlyArray<Pick<PushSubscriptionRecord, 'endpoint'>>,
  envOverrides?: Record<string, string | undefined>
): Promise<PushDispatchResult> {
  const publicKey = getServerEnv('VAPID_PUBLIC_KEY', envOverrides);
  const privateKey = getServerEnv('VAPID_PRIVATE_KEY', envOverrides);
  const subjectRaw = getServerEnv('VAPID_SUBJECT', envOverrides);

  if (!publicKey || !privateKey || !subjectRaw) {
    return {
      configured: false,
      sent: 0,
      failed: 0,
      skipped: subscriptions.length,
      expiredEndpoints: [],
    };
  }

  const signingKey = await importVapidSigningKey(publicKey, privateKey);
  if (!signingKey) {
    return {
      configured: false,
      sent: 0,
      failed: 0,
      skipped: subscriptions.length,
      expiredEndpoints: [],
    };
  }

  const subject = normalizeVapidSubject(subjectRaw);
  let sent = 0;
  let failed = 0;
  const expiredEndpoints: string[] = [];

  for (const sub of subscriptions) {
    try {
      const endpointUrl = new URL(sub.endpoint);
      if (endpointUrl.protocol !== 'https:') {
        failed += 1;
        continue;
      }

      const jwt = await createVapidJwt(endpointUrl.origin, subject, signingKey);
      const res = await fetch(sub.endpoint, {
        method: 'POST',
        headers: {
          Authorization: `vapid t=${jwt}, k=${publicKey}`,
          TTL: '86400',
          'Content-Length': '0',
        },
        signal: AbortSignal.timeout(5000),
      });

      if (res.status >= 200 && res.status < 300) {
        sent += 1;
      } else if (res.status === 404 || res.status === 410) {
        expiredEndpoints.push(sub.endpoint);
        failed += 1;
      } else {
        failed += 1;
      }
    } catch {
      failed += 1;
    }
  }

  return {
    configured: true,
    sent,
    failed,
    skipped: 0,
    expiredEndpoints,
  };
}
