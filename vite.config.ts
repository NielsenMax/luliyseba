import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'
import { VitePWA } from 'vite-plugin-pwa'
import { event } from './event.config'

export default defineConfig({
  build: {
    rollupOptions: {
      output: {
        // Named so the service worker below can recognise it and leave it
        // alone: the face engine is a megabyte that only the projector loads.
        manualChunks: (id) => (id.includes('@vladmandic/face-api') ? 'faces' : undefined),
      },
    },
  },
  plugins: [
    react(),
    tailwindcss(),
    VitePWA({
      registerType: 'autoUpdate',
      manifest: {
        name: event.title,
        short_name: event.shortTitle,
        start_url: '/',
        display: 'standalone',
        background_color: event.manifest.background,
        theme_color: event.manifest.accent,
        icons: [
          { src: '/icon-192.png', sizes: '192x192', type: 'image/png' },
          { src: '/icon-512.png', sizes: '512x512', type: 'image/png' },
        ],
      },
      workbox: {
        globPatterns: ['**/*.{js,css,html,woff2}'],
        globIgnores: ['**/faces-*.js', 'models/**'],
        navigateFallbackDenylist: [/^\/api\//],
      },
    }),
  ],
})
