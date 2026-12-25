import { defineConfig, loadEnv } from 'vite'
import react from '@vitejs/plugin-react'

/** Chạy `npm run dev` khi chưa có .env.local: dùng Supabase giả ngay trong server dev. */
const mockPlugin = {
  name: 'mock-supabase',
  async configureServer(server) {
    const { mockSupabase } = await import('./dev/mock-server.mjs')
    server.middlewares.use('/mock-supabase', await mockSupabase())
    server.config.logger.info('\n  Chưa có .env.local: đang dùng DỮ LIỆU THỬ, tắt server là mất.\n')
  },
}

export default defineConfig(({ command, mode, isPreview }) => {
  const env = loadEnv(mode, process.cwd(), 'VITE_')
  const mock = command === 'serve' && !isPreview && !env.VITE_SUPABASE_URL
  return {
    plugins: [react(), mock && mockPlugin],
    // Nạp sẵn các thư viện chỉ được gọi khi cần, để lần đầu dùng không phải tải lại trang.
    optimizeDeps: { include: ['jsqr', 'jspdf', 'qrcode', 'write-excel-file/browser'] },
    cacheDir: mock ? 'node_modules/.vite-mock' : 'node_modules/.vite',
    define: mock ? {
      'import.meta.env.VITE_SUPABASE_URL': JSON.stringify('/mock-supabase'),
      'import.meta.env.VITE_SUPABASE_KEY': JSON.stringify('mock'),
      'import.meta.env.VITE_MOCK': 'true',
    } : {},
  }
})
