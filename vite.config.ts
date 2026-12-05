import tailwindcss from '@tailwindcss/vite'
import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'
import { VitePWA } from 'vite-plugin-pwa'

// Relative base so the build works on GitHub Pages sub-paths and on Vercel.
export default defineConfig({
  base: './',
  plugins: [
    react(),
    tailwindcss(),
    VitePWA({
      // a new version waits for the user's OK, so an exam is never reloaded mid-way
      registerType: 'prompt',
      injectRegister: false,
      includeAssets: ['art/favicon.svg', 'art/leaf-favicon-32.png', 'art/leaf-apple-touch-icon.png'],
      manifest: {
        id: './',
        name: 'HCM202 Ôn Thi — Tư tưởng Hồ Chí Minh',
        short_name: 'HCM202',
        description: 'Ôn thi trắc nghiệm Tư tưởng Hồ Chí Minh: 518 câu từ 18 đề FE, ôn theo đề, theo chương, thi thử hẹn giờ.',
        lang: 'vi',
        start_url: './',
        scope: './',
        display: 'standalone',
        orientation: 'any',
        background_color: '#EEF7F1',
        // matches the mint canvas, like the page's own theme-color meta
        theme_color: '#EEF7F1',
        categories: ['education'],
        icons: [
          { src: 'art/leaf-icon-192.png', sizes: '192x192', type: 'image/png', purpose: 'any' },
          { src: 'art/leaf-icon-512.png', sizes: '512x512', type: 'image/png', purpose: 'any' },
          { src: 'art/leaf-icon-maskable-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
        ],
        shortcuts: [
          { name: 'Ôn câu sai', url: './#/quiz?mode=wrong', icons: [{ src: 'art/leaf-icon-192.png', sizes: '192x192' }] },
          { name: 'Thi thử 60 phút', url: './#/setup?mode=mock', icons: [{ src: 'art/leaf-icon-192.png', sizes: '192x192' }] },
          { name: 'Thống kê', url: './#/stats', icons: [{ src: 'art/leaf-icon-192.png', sizes: '192x192' }] },
        ],
      },
      workbox: {
        // app shell, question bank (bundled JS), icons and the Latin/Vietnamese font files
        // are available offline right after install
        globPatterns: ['**/*.{js,css,html,webp,png,svg,ico}', '**/*{latin,vietnamese}*.woff2'],
        globIgnores: ['q/**'],
        maximumFileSizeToCacheInBytes: 3 * 1024 * 1024,
        navigateFallback: 'index.html',
        // opening a screenshot (or any file) in its own tab is also a navigation:
        // serve the real file instead of the app shell
        navigateFallbackDenylist: [/\/q\//, /\.[a-z0-9]+$/i],
        cleanupOutdatedCaches: true,
        runtimeCaching: [
          {
            // original exam screenshots (~34 MB): cached the first time they are viewed,
            // or all at once from the "Dùng offline" button on the stats page
            urlPattern: ({ url }) => url.pathname.includes('/q/'),
            handler: 'CacheFirst',
            options: {
              cacheName: 'hcm202-question-images',
              expiration: { maxEntries: 1200 },
            },
          },
        ],
      },
    }),
  ],
  build: {
    // three.js alone is ~700 kB minified; it lives in the lazily loaded island chunk
    chunkSizeWarningLimit: 1000,
    rolldownOptions: {
      output: {
        // stable vendor and data chunks: a deploy that only changes app code leaves them
        // cached in the browser and the service worker
        codeSplitting: {
          groups: [
            { name: 'react', test: /node_modules\/(react|react-dom|scheduler)\//, priority: 30 },
            { name: 'motion', test: /node_modules\/(motion|framer-motion|motion-dom|motion-utils)\//, priority: 20 },
            { name: 'question-bank', test: /src\/data\/(bank\/|exams\.json)/, priority: 10 },
          ],
        },
      },
    },
  },
})
