import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import { projectPages } from './scripts/projectPages.ts'

export default defineConfig({
  plugins: [react(), projectPages()],
  server: {
    host: '0.0.0.0',
    port: 5173,
    strictPort: true,
    allowedHosts: ['.vercel.run', '.v0.build', '.vusercontent.net'],
  },
})
