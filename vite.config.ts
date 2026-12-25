import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import { VitePWA } from 'vite-plugin-pwa'

// L'appli est publiée sur https://hobalalla.github.io/sport-maison/
export default defineConfig({
  base: '/sport-maison/',
  plugins: [
    react(),
    VitePWA({
      // nouvelle version installée automatiquement au prochain lancement
      registerType: 'autoUpdate',
      includeAssets: ['favicon.svg', 'apple-touch-icon.png'],
      manifest: {
        name: 'Sport maison',
        short_name: 'Sport maison',
        description: 'Séances de sport à la maison : haltères, banc, tapis ou sans matériel.',
        lang: 'fr',
        start_url: '/sport-maison/',
        scope: '/sport-maison/',
        display: 'standalone',
        orientation: 'any',
        background_color: '#081f56',
        theme_color: '#12409f',
        icons: [
          { src: 'icone-192.png', sizes: '192x192', type: 'image/png' },
          { src: 'icone-512.png', sizes: '512x512', type: 'image/png' },
          { src: 'icone-maskable-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
        ],
      },
      workbox: {
        // tout est gardé sur l'appareil, 3D comprise : la séance marche en mode avion
        globPatterns: ['**/*.{js,css,html,svg,png,webp,bin,ico,woff2,webmanifest,txt}'],
        navigateFallback: '/sport-maison/index.html',
        cleanupOutdatedCaches: true,
      },
    }),
  ],
  // Three.js pèse environ 570 ko ; il est chargé en arrière-plan, après l'affichage de l'appli
  build: { chunkSizeWarningLimit: 700, assetsInlineLimit: 0 },
})
