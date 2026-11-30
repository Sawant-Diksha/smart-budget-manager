import {defineConfig} from 'vite'
import react from '@vitejs/plugin-react'
import tailwind from '@tailwindcss/vite'
export default defineConfig({
  plugins: [react(), tailwind()],
  server: {proxy: {'/api': process.env.API_PROXY_TARGET || 'http://localhost:8080'}}
})
