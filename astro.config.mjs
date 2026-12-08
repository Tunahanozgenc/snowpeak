// @ts-check
import { defineConfig } from 'astro/config';

import cloudflare from '@astrojs/cloudflare';
import preact from '@astrojs/preact';
import tailwindcss from '@tailwindcss/vite';

// https://astro.build/config
export default defineConfig({
  output: 'server',
  adapter: cloudflare(),
  integrations: [preact()],
  vite: {
    // Tailwind CSS kuralı (AGENTS.md): SADECE logical sınıflar (ms-, me-, ps-, pe-, text-start, text-end).
    // YASAK: ml-, mr-, pl-, pr-, text-left, text-right.
    plugins: [tailwindcss()],
  },
});