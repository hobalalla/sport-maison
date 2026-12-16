import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

// L'appli est publiée sur https://hobalalla.github.io/sport-maison/
export default defineConfig({
  base: '/sport-maison/',
  plugins: [react()],
  // Three.js pèse environ 570 ko ; il n'est chargé que sur les fiches avec animation
  build: { chunkSizeWarningLimit: 700 },
})
