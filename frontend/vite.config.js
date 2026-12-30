import { readFileSync } from 'node:fs'
import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'

// `vite preview` serves the build as Vercel does, with the same headers and /api passed on, but to a local API
const { headers } = JSON.parse(readFileSync(new URL('./vercel.json', import.meta.url))).headers[0]

// https://vite.dev/config/
export default defineConfig({
  plugins: [
    react(),
    tailwindcss(),
  ],
  preview: {
    proxy: { '/api': process.env.API_ORIGIN || 'http://127.0.0.1:8000' },
    headers: Object.fromEntries(headers.map(({ key, value }) => [key, value])),
  },
})
