import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'
import { registerLocalApi } from './server/local-api.ts'

export default defineConfig({
  plugins: [
    react(),
    {
      name: 'arena-local-api',
      configureServer: registerLocalApi,
      configurePreviewServer: registerLocalApi,
    },
  ],
  server: { host: '127.0.0.1', port: 5173, strictPort: true },
  preview: { host: '127.0.0.1', port: 4173, strictPort: true },
})
