import { defineConfig } from 'vite'
import vue from '@vitejs/plugin-vue'
import tailwindcss from '@tailwindcss/vite'
import { VitePWA } from 'vite-plugin-pwa'

// Voor GitHub Pages staat de app op /<repo-naam>/. Zet dan VITE_BASE=/<repo-naam>/ bij het bouwen.
const base = process.env.VITE_BASE || '/'

export default defineConfig({
  base,
  build: {
    // De startlijst oefeningen (~0,8 MB) is bewust één apart, lui geladen bestand.
    chunkSizeWarningLimit: 900,
  },
  plugins: [
    vue(),
    tailwindcss(),
    VitePWA({
      registerType: 'autoUpdate',
      includeAssets: ['favicon.svg', 'icons/*.png'],
      manifest: {
        name: 'GymLog',
        short_name: 'GymLog',
        description: 'Log je trainingen, sets, reps en gewicht.',
        lang: 'nl',
        start_url: base,
        scope: base,
        display: 'standalone',
        orientation: 'portrait',
        background_color: '#18181b',
        theme_color: '#18181b',
        icons: [
          { src: 'icons/icon-192.png', sizes: '192x192', type: 'image/png' },
          { src: 'icons/icon-512.png', sizes: '512x512', type: 'image/png' },
          { src: 'icons/icon-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
        ],
      },
    }),
  ],
})
