import { defineConfig, loadEnv } from 'vite'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'

/**
 * Em `npm run dev`, serve as funções da pasta /api (as mesmas que a Vercel corre em produção).
 * Credenciais: ANTHROPIC_API_KEY num ficheiro .env.local, ou um perfil `ant auth login`.
 */
function apiDevServer() {
  return {
    name: 'api-dev-server',
    configureServer(server) {
      server.middlewares.use(async (req, res, next) => {
        if (!req.url?.startsWith('/api/')) return next()
        const name = req.url
          .split('?')[0]
          .replace(/^\/api\//, '')
          .replace(/[^a-z0-9-]/gi, '')
        res.status = (code) => {
          res.statusCode = code
          return res
        }
        res.json = (body) => {
          res.setHeader('content-type', 'application/json')
          res.end(JSON.stringify(body))
        }
        try {
          const chunks = []
          for await (const chunk of req) chunks.push(chunk)
          const raw = Buffer.concat(chunks).toString()
          req.body = raw ? JSON.parse(raw) : {}
          const mod = await server.ssrLoadModule(`/api/${name}.js`)
          await mod.default(req, res)
        } catch (error) {
          server.config.logger.error(`[api] ${error.stack || error}`)
          if (!res.headersSent) res.status(500).json({ error: String(error.message || error) })
        }
      })
    },
  }
}

// https://vite.dev/config/
export default defineConfig(({ mode }) => {
  // .env / .env.local (sem prefixo VITE_) ficam disponíveis às funções /api em desenvolvimento
  const env = loadEnv(mode, process.cwd(), '')
  for (const key of ['ANTHROPIC_API_KEY', 'SCAN_ACCESS_CODE', 'SCAN_ALLOWED_HOSTS']) {
    if (env[key] && !process.env[key]) process.env[key] = env[key]
  }
  return {
    plugins: [
      apiDevServer(),
      react({
        // React Compiler: memoização automática de componentes e cálculos (menos re-renders)
        babel: { plugins: [['babel-plugin-react-compiler', {}]] },
      }),
      tailwindcss(),
    ],
    build: {
      target: 'es2022',
      cssCodeSplit: true,
      rollupOptions: {
        output: {
          // Vendors em chunks estáveis: um deploy que só mexe no código da app
          // não invalida a cache do React/Firebase no browser. (Recharts e Motion
          // ficam de fora de propósito: são carregados só quando são precisos.)
          manualChunks(id) {
            // O mínimo que o Hub (página inicial) precisa — fica fora do chunk 'ui'
            if (/(lib[\\/](routes|identity|presence|people)|ui[\\/]Confirm\.jsx|ui[\\/]Skeleton|layout[\\/]Backdrop)/.test(id)) return 'core'
            // UI partilhada das apps num só chunk (evita dezenas de micro-pedidos em cascata)
            if (/[\\/]src[\\/](components|lib)[\\/]/.test(id) && !/charts|ConfirmDialog|motion-features/.test(id))
              return 'ui'
            if (!id.includes('node_modules')) return
            if (/[\\/]node_modules[\\/]lucide-react[\\/]/.test(id)) return 'icons'
            if (/[\\/]node_modules[\\/](react|react-dom|scheduler|react-router|react-router-dom)[\\/]/.test(id))
              return 'react'
            if (/[\\/]node_modules[\\/](@firebase|firebase)[\\/]/.test(id)) return 'firebase'
          },
        },
      },
    },
  }
})
