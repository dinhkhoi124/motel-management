import tailwindcss from '@tailwindcss/vite'
import react from '@vitejs/plugin-react'
import { defineConfig } from 'vitest/config'

export default defineConfig({
  plugins: [react(), tailwindcss()],
  server: {
    port: 5370,
    strictPort: true,
    proxy: { '/api': process.env.API_URL ?? 'http://127.0.0.1:8370' },
    // File changes on a Windows drive are not announced to a container.
    watch: process.env.WATCH_POLLING ? { usePolling: true, interval: 500 } : undefined,
  },
  test: { environment: 'jsdom', restoreMocks: true, unstubGlobals: true },
})
