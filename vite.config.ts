import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'

// Relative base so the build works on GitHub Pages sub-paths and on Vercel.
export default defineConfig({
  base: './',
  plugins: [react()],
  build: {
    // the bundled question bank (~600 questions) is most of the JS; 160 kB gzipped is fine
    chunkSizeWarningLimit: 900,
  },
})
