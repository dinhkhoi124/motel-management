import tailwindcss from '@tailwindcss/vite'
import react from '@vitejs/plugin-react'
import { defineConfig } from 'vitest/config'

// The API compares Host with Origin to refuse other sites, so Host stays as the browser sent it.
const api = { target: process.env.API_URL ?? 'http://127.0.0.1:8370', changeOrigin: false }

export default defineConfig({
  plugins: [react(), tailwindcss()],
  server: {
    port: 5370,
    strictPort: true,
    proxy: { '/api': api, '/h/': api },
    // File changes on a Windows drive are not announced to a container.
    watch: process.env.WATCH_POLLING ? { usePolling: true, interval: 500 } : undefined,
  },
  test: {
    include: ['src/**/*.test.{ts,tsx}'],
    environment: 'jsdom',
    restoreMocks: true,
    unstubGlobals: true,
  },
})
