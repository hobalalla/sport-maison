import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

// L'appli est publiée sur https://hobalalla.github.io/sport-maison/
export default defineConfig({
  base: '/sport-maison/',
  plugins: [react()],
})
