import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

// En développement, /api/... est transmis au backend FastAPI
export default defineConfig({
  plugins: [react()],
  build: { chunkSizeWarningLimit: 1000 },
  server: {
    port: 5173,
    proxy: { '/api': { target: 'http://127.0.0.1:8000', rewrite: (chemin) => chemin.replace(/^\/api/, '') } },
  },
})
