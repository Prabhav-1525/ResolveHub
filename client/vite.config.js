import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'

export default defineConfig(({ mode }) => ({
  plugins: [react(), tailwindcss()],
  server: {
    proxy: {
      '/api': {
        target: mode === 'demo' ? 'http://127.0.0.1:5051' : 'http://localhost:5000',
        changeOrigin: true,
      },
    },
  },
}))
