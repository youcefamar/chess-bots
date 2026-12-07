import react from '@vitejs/plugin-react'
import { defineConfig, loadEnv } from 'vite'
import { registerLocalApi } from './server/local-api.ts'

export default defineConfig(({ mode }) => {
  const { OPENROUTER_API_KEY } = loadEnv(mode, process.cwd(), 'OPENROUTER_API_KEY')
  return {
  plugins: [
    react(),
    {
      name: 'arena-local-api',
      configureServer: server => registerLocalApi(server, OPENROUTER_API_KEY),
      configurePreviewServer: server => registerLocalApi(server, OPENROUTER_API_KEY),
    },
  ],
  server: { host: '127.0.0.1', port: 5173, strictPort: true },
  preview: { host: '127.0.0.1', port: 4173, strictPort: true },
  }
})
