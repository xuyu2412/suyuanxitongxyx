import vue from '@vitejs/plugin-vue';
import { defineConfig } from 'vite';

// 配置开发服务器代理，将 /api 请求转发至业务后端 4000 端口
export default defineConfig({
  plugins: [vue()],
  server: {
    host: '127.0.0.1',
    port: 5173,
    proxy: {
      '/api': {
        target: 'http://127.0.0.1:4000',
        changeOrigin: true,
      },
    },
  },
});
