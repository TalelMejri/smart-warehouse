import { defineConfig } from 'vite'
import vue from '@vitejs/plugin-vue'
import tailwindcss from '@tailwindcss/vite'
import { fileURLToPath, URL } from 'node:url'

// Relative base + hash router => the build runs on Vercel, Netlify, GitHub Pages,
// any static host or sub-folder without server rewrites.
export default defineConfig({
  base: './',
  plugins: [vue(), tailwindcss()],
  resolve: {
    alias: { '@': fileURLToPath(new URL('./src', import.meta.url)) },
  },
  build: {
    chunkSizeWarningLimit: 900,
    // PREVIEW_INLINE=1 inlines the Latin/Arabic woff2 fonts into the CSS (used for single-origin previews).
    assetsInlineLimit: process.env.PREVIEW_INLINE
      ? (file: string) => /\.woff2$/.test(file) && /(latin|arabic)/.test(file) && !/(cyrillic|greek|vietnamese)/.test(file)
      : 4096,
    rollupOptions: {
      output: {
        manualChunks: {
          charts: ['chart.js', 'vue-chartjs'],
          qr: ['qrcode', 'jsqr'],
          vendor: ['vue', 'vue-router', 'pinia', 'vue-i18n'],
        },
      },
    },
  },
  test: {
    environment: 'node',
    include: ['tests/**/*.test.ts'],
  },
})
