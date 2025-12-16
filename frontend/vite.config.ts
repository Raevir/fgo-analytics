import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import path from 'path'

// https://vitejs.dev/config/
export default defineConfig({
  plugins: [react()],
  resolve: {
    alias: {
      '@shared': path.resolve(__dirname, '../shared'),
    },
  },
  server: {
    port: 40001,
    proxy: {
      '/api': {
        target: 'http://localhost:40000',
        changeOrigin: true,
        secure: false,
      },
      '/media': {
        target: 'http://localhost:40000',
        changeOrigin: true,
        secure: false,
      }
    }
  },
  preview: {
    port: 40001,
    strictPort: true,
    proxy: {
      '/api': {
        target: 'http://localhost:40000',
        changeOrigin: true,
        secure: false,
      },
      '/media': {
        target: 'http://localhost:40000',
        changeOrigin: true,
        secure: false,
      }
    }
  }
  ,
  build: {
    outDir: 'dist',
    sourcemap: true,
  }
})
