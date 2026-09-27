/// <reference types="vitest/config" />
import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'
import { VitePWA } from 'vite-plugin-pwa'
import { execSync } from 'node:child_process'

/** Which build this is: set by scripts/deploy.sh, otherwise the current git commit. */
function appVersion(): string {
  if (process.env.VAJEHA_VERSION) return process.env.VAJEHA_VERSION
  try {
    return execSync('git rev-parse --short HEAD', { stdio: ['ignore', 'pipe', 'ignore'] }).toString().trim()
  } catch {
    return 'dev'
  }
}

export default defineConfig({
  define: { __APP_VERSION__: JSON.stringify(appVersion()) },
  plugins: [
    react(),
    VitePWA({
      // 'prompt': a new version waits; src/update.ts decides when it can take over without interrupting anyone.
      registerType: 'prompt',
      injectRegister: false,
      includeAssets: ['favicon.svg', 'apple-touch-icon.png'],
      manifest: {
        id: '/',
        name: 'واژه‌ها · Vajeha',
        short_name: 'واژه‌ها',
        description: 'تابلوی تصویری شخصی که با صدای خود خانواده حرف می‌زند. فارسی و انگلیسی.',
        lang: 'fa',
        dir: 'rtl',
        start_url: '/',
        scope: '/',
        display: 'standalone',
        orientation: 'any',
        background_color: '#f8f5ef',
        theme_color: '#f8f5ef',
        categories: ['education', 'lifestyle'],
        icons: [
          { src: 'icon-192.png', sizes: '192x192', type: 'image/png' },
          { src: 'icon-512.png', sizes: '512x512', type: 'image/png' },
          { src: 'icon-maskable-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
        ],
      },
      workbox: {
        globPatterns: ['**/*.{js,css,html,svg,png,woff2}'],
        navigateFallback: '/index.html',
        cleanupOutdatedCaches: true,
        // A first install takes charge of the open page at once, so the board works offline from the
        // first visit. Updates still activate only when the app says so (skipWaiting on request).
        clientsClaim: true,
      },
    }),
  ],
  build: { sourcemap: false },
  test: {
    environment: 'jsdom',
    setupFiles: ['./tests/setup.ts'],
    coverage: {
      provider: 'v8',
      include: ['src/**'],
      // Entry wiring only; behaviour is covered through App.
      exclude: ['src/main.tsx', 'src/vite-env.d.ts'],
      thresholds: { lines: 80, statements: 80, functions: 80, branches: 70 },
    },
  },
})
