import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
export default defineConfig({
  plugins: [
    react(),
    {
      name: 'development-entry',
      configureServer(server) {
        server.middlewares.use((req, res, next) => {
          if (req.url?.split('?')[0] === '/') req.url = '/app.html'
          next()
        })
      },
    },
  ],
  base: './',
  build: { target: 'es2022', rollupOptions: { input: 'app.html' } },
})
