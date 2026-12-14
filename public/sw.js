/* SnowPeak Palandöken — Offline Mountain Pass & Admin Tickle Push Service Worker */

const PASS_CACHE = 'sp-mountain-pass-v1';
const STATIC_CACHE = 'sp-static-v2';
const PRECACHE_URLS = ['/tr/go', '/en/go', '/ru/go', '/ar/go'];
const PASS_ROUTE_RE = /^\/(tr|en|ru|ar)\/(?:talep\/[^/]+|go)\/?$/;
const STATIC_PATH_RE = /^\/(?:_astro|fonts|icons|images)\//;

const DEFAULT_NOTIFICATION_TITLE = 'SnowPeak Palandöken';
const DEFAULT_NOTIFICATION_BODY = 'Yeni talep veya güncelleme var. Talepleri kontrol edin.';
const DEFAULT_TARGET_URL = '/admin/talepler';

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches
      .open(PASS_CACHE)
      .then((cache) =>
        Promise.allSettled(
          PRECACHE_URLS.map((url) =>
            cache.add(new Request(url, { credentials: 'same-origin' }))
          )
        )
      )
      .catch(() => undefined)
      .then(() => self.skipWaiting())
  );
});

self.addEventListener('activate', (event) => {
  const allowed = new Set([PASS_CACHE, STATIC_CACHE]);
  event.waitUntil(
    caches
      .keys()
      .then((keys) =>
        Promise.all(
          keys.map((key) => {
            if (!allowed.has(key)) {
              return caches.delete(key);
            }
            return Promise.resolve(false);
          })
        )
      )
      .then(() => self.clients.claim())
  );
});

function buildOfflineFallbackHtml(lang) {
  const isRtl = lang === 'ar';
  const labels = {
    tr: {
      title: 'Çevrimdışı Dağ Kartı',
      body: 'İnternet bağlantısı yok. Kayıtlı QR kartınızı görmek için Çevrimdışı Hub sayfasını açın.',
      cta: 'Kayıtlı Kartımı Aç',
    },
    en: {
      title: 'Offline Mountain Pass',
      body: 'No cellular signal. Open the Offline Pass Hub to display your saved QR reservation.',
      cta: 'Open Saved Pass',
    },
    ru: {
      title: 'Офлайн QR-пропуск',
      body: 'Нет сети. Откройте офлайн-страницу, чтобы показать сохранённый QR-код брони.',
      cta: 'Открыть пропуск',
    },
    ar: {
      title: 'بطاقة التزلج دون اتصال',
      body: 'لا يوجد اتصال بالإنترنت. افتح صفحة البطاقة لعرض رمز QR المحفوظ.',
      cta: 'فتح البطاقة المحفوظة',
    },
  };
  const copy = labels[lang] || labels.tr;
  return `<!doctype html>
<html lang="${lang}" dir="${isRtl ? 'rtl' : 'ltr'}">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width,initial-scale=1" />
  <title>${copy.title} — SnowPeak Palandöken</title>
  <style>
    body{margin:0;min-height:100vh;display:flex;align-items:center;justify-content:center;background:#06080D;color:#F4F6FA;font-family:system-ui,-apple-system,sans-serif;padding:24px;text-align:center}
    .card{max-width:420px;border:1px solid rgba(56,189,248,.35);background:#0D111A;border-radius:20px;padding:28px}
    h1{margin:0 0 12px;font-size:22px}
    p{margin:0 0 20px;color:#94A3B8;font-size:14px;line-height:1.5}
    a{display:inline-block;padding:12px 24px;border-radius:9999px;background:#38BDF8;color:#06080D;font-weight:700;text-decoration:none;font-size:14px}
  </style>
</head>
<body>
  <div class="card">
    <h1>${copy.title}</h1>
    <p>${copy.body}</p>
    <a href="/${lang}/go">${copy.cta}</a>
  </div>
</body>
</html>`;
}

self.addEventListener('fetch', (event) => {
  const req = event.request;
  if (req.method !== 'GET') return;

  const url = new URL(req.url);
  if (url.origin !== self.location.origin) return;
  if (url.pathname.startsWith('/api') || url.pathname.startsWith('/admin')) return;

  const passMatch = PASS_ROUTE_RE.exec(url.pathname);
  if (passMatch) {
    const lang = passMatch[1] || 'tr';
    const isGo = url.pathname.endsWith('/go') || url.pathname.endsWith('/go/');
    event.respondWith(
      fetch(req)
        .then((res) => {
          if (res && res.ok) {
            const copy = res.clone();
            caches.open(PASS_CACHE).then((cache) => cache.put(req, copy)).catch(() => undefined);
          }
          return res;
        })
        .catch(async () => {
          const cache = await caches.open(PASS_CACHE);
          const cachedExact = await cache.match(req, { ignoreSearch: isGo });
          if (cachedExact) return cachedExact;

          const cachedGo = await cache.match(`/${lang}/go`, { ignoreSearch: true });
          if (cachedGo) return cachedGo;

          return new Response(buildOfflineFallbackHtml(lang), {
            status: 200,
            headers: { 'Content-Type': 'text/html; charset=utf-8' },
          });
        })
    );
    return;
  }

  // Keep page navigations, including custom ADMIN_PATH routes, network-only.
  if (req.mode === 'navigate') return;

  if (STATIC_PATH_RE.test(url.pathname)) {
    event.respondWith(
      caches.open(STATIC_CACHE).then(async (cache) => {
        const cached = await cache.match(req);
        const networkPromise = fetch(req)
          .then((res) => {
            if (res && res.ok) {
              cache.put(req, res.clone()).catch(() => undefined);
            }
            return res;
          })
          .catch(() => undefined);
        return cached || (await networkPromise) || new Response('', { status: 504 });
      })
    );
  }
});

self.addEventListener('push', (event) => {
  let title = DEFAULT_NOTIFICATION_TITLE;
  let body = DEFAULT_NOTIFICATION_BODY;
  let url = DEFAULT_TARGET_URL;

  if (event.data) {
    try {
      const payload = event.data.json();
      if (payload && typeof payload.title === 'string' && payload.title.trim()) {
        title = payload.title.trim();
      }
      if (payload && typeof payload.body === 'string' && payload.body.trim()) {
        body = payload.body.trim();
      }
      if (
        payload &&
        typeof payload.url === 'string' &&
        payload.url.startsWith('/admin')
      ) {
        url = payload.url;
      }
    } catch {
      // Tickle push sends empty body (zero payload encryption needed); fallback to defaults.
    }
  }

  event.waitUntil(
    self.registration.showNotification(title, {
      body,
      icon: '/icons/icon-192.png',
      badge: '/icons/icon-192.png',
      tag: 'snowpeak-admin-tickle',
      renotify: true,
      data: { url },
    })
  );
});

self.addEventListener('notificationclick', (event) => {
  event.notification.close();

  const rawUrl =
    event.notification.data && typeof event.notification.data.url === 'string'
      ? event.notification.data.url
      : DEFAULT_TARGET_URL;
  const targetUrl = rawUrl.startsWith('/admin') ? rawUrl : DEFAULT_TARGET_URL;

  event.waitUntil(
    self.clients
      .matchAll({ type: 'window', includeUncontrolled: true })
      .then((windowClients) => {
        for (const client of windowClients) {
          if (client.url.includes('/admin') && 'focus' in client) {
            if ('navigate' in client && !client.url.endsWith(targetUrl)) {
              return client.navigate(targetUrl).then((navigated) => (navigated ? navigated.focus() : client.focus()));
            }
            return client.focus();
          }
        }
        if (self.clients.openWindow) {
          return self.clients.openWindow(targetUrl);
        }
        return undefined;
      })
  );
});
