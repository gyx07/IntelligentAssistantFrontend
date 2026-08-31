import path from 'node:path'
import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'

export default defineConfig({
  plugins: [react(), tailwindcss()],
  resolve: {
    alias: {
      '@': path.resolve(__dirname, './src'),
    },
  },
  server: {
    // 开发服务只监听本机，避免局域网或外部页面直接访问调试接口。
    host: '127.0.0.1',
    port: 5173,
    strictPort: true,
    // 仅允许当前账号分配的 ngrok 开发域名，不开放通配 Host。
    allowedHosts: ['cannabis-parade-scary.ngrok-free.dev'],
    proxy: {
      '/api': {
        target: 'http://127.0.0.1:8000',
        changeOrigin: true,
        rewrite: (path) => path.replace(/^\/api/, ''),
      },
    },
  },
})
