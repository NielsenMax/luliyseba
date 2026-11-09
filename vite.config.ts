import { defineConfig, loadEnv } from 'vite'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'
import { VitePWA } from 'vite-plugin-pwa'
import { event } from './event.config'

const SUPABASE_ENV = ['VITE_SUPABASE_URL', 'VITE_SUPABASE_ANON_KEY']

export default defineConfig(({ command, mode }) => {
  // Without them the build still succeeds and ships a page that cannot reach
  // the database. Locally they come from .env; on CI, from repository variables.
  const env = loadEnv(mode, '.', 'VITE_')
  const missing = SUPABASE_ENV.filter((name) => !env[name])
  if (command === 'build' && missing.length > 0) {
    throw new Error(`Missing ${missing.join(', ')}: set them in .env or as repository variables`)
  }

  return {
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
  }
})
