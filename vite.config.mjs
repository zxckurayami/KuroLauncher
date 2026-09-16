import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

export default defineConfig({
  root: 'src',
  base: './',
  plugins: [react()],
  server: {
    port: 4173
  },
  build: {
    outDir: '../dist',
    emptyOutDir: true,
    sourcemap: true,
    // skinview3d is loaded only when the Skins tab is opened and is already
    // isolated from the main renderer bundle by a dynamic import.
    chunkSizeWarningLimit: 550
  }
})
