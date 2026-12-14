export interface WebManifest {
  name: string;
  short_name: string;
  description: string;
  start_url: string;
  scope: string;
  display: 'standalone';
  orientation: 'portrait';
  theme_color: string;
  background_color: string;
  lang: string;
  icons: Array<{
    src: string;
    sizes: string;
    type: 'image/png';
    purpose: 'any' | 'maskable';
  }>;
}

export function createAdminManifest(adminPath: string): WebManifest {
  const basePath = adminPath.replace(/\/+$/, '') || '/shop-owner-access';
  return {
    name: 'SnowPeak Palandöken Panel',
    short_name: 'SnowPeak Panel',
    description: 'SnowPeak Palandöken mağaza yönetim paneli',
    start_url: `${basePath}/`,
    scope: '/',
    display: 'standalone',
    orientation: 'portrait',
    theme_color: '#06080D',
    background_color: '#06080D',
    lang: 'tr',
    icons: [
      { src: '/icons/icon-192.png', sizes: '192x192', type: 'image/png', purpose: 'any' },
      { src: '/icons/icon-512.png', sizes: '512x512', type: 'image/png', purpose: 'any' },
      {
        src: '/icons/icon-maskable-512.png',
        sizes: '512x512',
        type: 'image/png',
        purpose: 'maskable',
      },
    ],
  };
}
