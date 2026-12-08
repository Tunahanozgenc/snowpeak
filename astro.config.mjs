// @ts-check
import { defineConfig } from 'astro/config';

import cloudflare from '@astrojs/cloudflare';
import preact from '@astrojs/preact';
import tailwindcss from '@tailwindcss/vite';

// https://astro.build/config
export default defineConfig({
  output: 'server',
  adapter: cloudflare(),
  integrations: [preact({ devtools: false })],
  vite: {
    // Tailwind CSS kuralı (AGENTS.md): SADECE logical sınıflar (ms-, me-, ps-, pe-, text-start, text-end).
    // YASAK: ml-, mr-, pl-, pr-, text-left, text-right.
    plugins: [tailwindcss()],
    resolve: {
      dedupe: [
        'preact',
        'preact/hooks',
        'preact/jsx-runtime',
        'preact/jsx-dev-runtime',
        'preact/debug',
        'preact/devtools',
      ],
    },
    optimizeDeps: {
      include: [
        'preact',
        'preact/hooks',
        'preact/jsx-runtime',
        'preact/jsx-dev-runtime',
        'preact/debug',
        'preact/devtools',
      ],
    },
    environments: {
      ssr: {
        optimizeDeps: {
          include: [
            'preact',
            'preact/hooks',
            'preact/jsx-runtime',
            'preact/jsx-dev-runtime',
            'preact/debug',
            'preact/devtools',
            '@astrojs/preact/server.js',
          ],
        },
      },
    },
  },
});
