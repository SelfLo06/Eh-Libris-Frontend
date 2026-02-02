import { defineConfig } from 'vite'
import vue from '@vitejs/plugin-vue'

// https://vitejs.dev/config/
export default defineConfig({
    plugins: [vue()],
    server: {
        port: 5173, // 前端端口
        proxy: {
            // 关键配置：告诉 Vite 把所有以 /api 开头的请求转发给后端
            '/api': {
                target: 'http://localhost:8080', // 后端地址
                changeOrigin: true,
                // rewrite: (path) => path.replace(/^\/api/, '') // 如果后端不需要 /api 前缀就取消注释，但你的 Controller 里写了 /api，所以不需要这行
            }
        }
    }
})