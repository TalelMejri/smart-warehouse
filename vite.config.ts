import { defineConfig, loadEnv, type Plugin } from 'vite'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'
import { fileURLToPath, URL } from 'node:url'

/**
 * Serves POST /api/assistant during `npm run dev` with the same handler as the Vercel function,
 * reading ANTHROPIC_API_KEY etc. from .env.local (never exposed to the browser: no VITE_ prefix).
 */
function assistantApi(): Plugin {
  return {
    name: 'assistant-api',
    configureServer(server) {
      const env = { ...process.env, ...loadEnv(server.config.mode, process.cwd(), '') }
      server.middlewares.use('/api/assistant', async (req, res) => {
        try {
          const { handleAssistant } = (await server.ssrLoadModule('/server/assistant.ts')) as typeof import('./server/assistant')
          const chunks: Buffer[] = []
          for await (const c of req) chunks.push(c as Buffer)
          const request = new Request(`http://localhost${req.url ?? ''}`, {
            method: req.method,
            headers: req.headers as Record<string, string>,
            body: req.method === 'POST' ? Buffer.concat(chunks) : undefined,
          })
          const response = await handleAssistant(request, env)
          res.statusCode = response.status
          response.headers.forEach((v, k) => res.setHeader(k, v))
          if (response.body) for await (const chunk of response.body as unknown as AsyncIterable<Uint8Array>) res.write(chunk)
          res.end()
        } catch (e) {
          res.statusCode = 500
          res.end(JSON.stringify({ error: 'failed', detail: String(e) }))
        }
      })
    },
  }
}

// Relative base + hash router => the build runs on Vercel, Netlify, GitHub Pages,
// any static host or sub-folder without server rewrites.
export default defineConfig({
  base: './',
  plugins: [react(), tailwindcss(), assistantApi()],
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
          charts: ['chart.js', 'react-chartjs-2'],
          qr: ['qrcode', 'jsqr'],
          vendor: ['react', 'react-dom', 'react-router', 'zustand'],
          firebase: ['firebase/app', 'firebase/auth', 'firebase/firestore'],
          three: ['three'],
        },
      },
    },
  },
  test: {
    environment: 'node',
    include: ['tests/**/*.test.ts'],
  },
})
