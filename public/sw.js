/* SnowPeak Palandöken — Admin Tickle Push Service Worker */

const DEFAULT_NOTIFICATION_TITLE = 'SnowPeak Palandöken';
const DEFAULT_NOTIFICATION_BODY = 'Yeni talep veya güncelleme var. Talepleri kontrol edin.';
const DEFAULT_TARGET_URL = '/admin/talepler';

self.addEventListener('install', (event) => {
  event.waitUntil(self.skipWaiting());
});

self.addEventListener('activate', (event) => {
  event.waitUntil(self.clients.claim());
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
      icon: '/icons/icon-192.svg',
      badge: '/icons/icon-192.svg',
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
