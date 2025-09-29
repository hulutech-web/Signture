import { defineConfig } from 'vite'
import vue from '@vitejs/plugin-vue'
import { resolve } from 'path'

export default defineConfig({
  plugins: [vue()],
  // 指定开发环境的入口为示例目录
  root: resolve(__dirname, 'example'),
  resolve: {
    alias: {
      '@': resolve(__dirname, 'src')
    }
  },
  define: {
    'import.meta.env.VITE_API_URL': JSON.stringify('')
  },
  build: {
    // 组件库打包配置保持不变
    lib: {
      entry: resolve(__dirname, 'src/index.js'),
      name: 'Signture',
      fileName: (format) => `signture.${format}.js`
    },
    rollupOptions: {
      external: ['vue'],
      output: {
        globals: {
          vue: 'Vue'
        }
      }
    }
  }
})