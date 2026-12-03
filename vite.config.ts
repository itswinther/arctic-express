import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

// Web app lives in web/, API (server/) runs on 8787 and is proxied under /api.
export default defineConfig({
  root: 'web',
  plugins: [react()],
  server: { port: 5173, strictPort: true, proxy: { '/api': 'http://localhost:8787' } },
  build: { outDir: '../dist', emptyOutDir: true },
})
