import { defineConfig } from 'vite';
import vue from '@vitejs/plugin-vue';

// 深色指挥中心前端：/api 代理到业务后端 4000
export default defineConfig({
  plugins: [vue()],
  server: {
    host: '127.0.0.1',
    port: 5180,
    strictPort: true,
    proxy: { '/api': { target: 'http://127.0.0.1:4000', changeOrigin: true } }
  }
});
