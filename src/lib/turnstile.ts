import { getServerEnv, isProductionRuntime } from './env.ts';

export interface TurnstileVerificationResult {
  ok: boolean;
  mode: 'verified' | 'dev_bypass' | 'rejected';
}

export async function verifyTurnstileToken(
  token: string | undefined,
  remoteIp: string,
  envOverrides?: Record<string, string | undefined>
): Promise<TurnstileVerificationResult> {
  const secretKey = getServerEnv('TURNSTILE_SECRET_KEY', envOverrides);

  if (!secretKey) {
    if (isProductionRuntime(envOverrides)) {
      return { ok: false, mode: 'rejected' };
    }
    return { ok: true, mode: 'dev_bypass' };
  }

  const trimmedToken = typeof token === 'string' ? token.trim() : '';
  if (!trimmedToken) {
    return { ok: false, mode: 'rejected' };
  }

  try {
    const body = new URLSearchParams({
      secret: secretKey,
      response: trimmedToken,
      remoteip: remoteIp,
    });

    const res = await fetch('https://challenges.cloudflare.com/turnstile/v0/siteverify', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/x-www-form-urlencoded',
      },
      body: body.toString(),
      signal: AbortSignal.timeout(5000),
    });

    if (!res.ok) {
      return { ok: false, mode: 'rejected' };
    }

    const data = (await res.json()) as { success?: boolean };
    if (data.success === true) {
      return { ok: true, mode: 'verified' };
    }
    return { ok: false, mode: 'rejected' };
  } catch {
    return { ok: false, mode: 'rejected' };
  }
}
