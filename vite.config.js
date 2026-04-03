import { defineConfig } from 'vite'

export default defineConfig({
  root: './client',        // Tell Vite to look in client folder
  server: {
    host: '127.0.0.1',
    port: 5173,
    cors: true,
  }
})