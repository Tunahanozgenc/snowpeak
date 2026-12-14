import type { Lang } from './types';

export type StorefrontEventType =
  | 'page_view'
  | 'calculator_used'
  | 'whatsapp_order_click'
  | 'maps_directions_click';

export function trackStorefrontEvent(
  eventType: StorefrontEventType,
  lang: Lang,
  meta: Record<string, number | string> = {}
): void {
  const params = new URLSearchParams(window.location.search);
  const utmSource = params.get('utm_source');
  const payload = JSON.stringify({ eventType, lang, utmSource, meta });
  try {
    void fetch('/api/track', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: payload,
      keepalive: true,
      credentials: 'same-origin',
    }).catch(() => undefined);
  } catch {
    // Analytics should never interrupt a storefront action.
  }
}
