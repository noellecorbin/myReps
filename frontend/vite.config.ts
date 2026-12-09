import react from '@vitejs/plugin-react'
import { qrcode}  from 'vite-plugin-qrcode'
import { defineConfig } from 'vite'

// https://vite.dev/config/
export default defineConfig({
  plugins: [react(), qrcode()],
  server: {
    proxy: {
      '/api': 'http://localhost:8000',
    },
    headers: {
      'X-Frame-Options': 'DENY',
      'Content-Security-Policy': "frame-ancestors 'none'",
    },
  },
})
