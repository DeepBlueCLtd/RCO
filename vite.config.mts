import react from '@vitejs/plugin-react'
import dotenv from 'dotenv'
import fs from 'node:fs'
import { defineConfig, loadEnv, type Plugin } from 'vite'

dotenv.config()

// process.env values the app reads, from the environment or .env files.
// Unset ones are null. NODE_ENV is set by Vite itself.
const APP_ENV = [
  'VITE_KEY',
  'VITE_APP_VERSION',
  'VITE_DATA_VERSION',
  'MOCK',
  'VITE_DEMO',
  'VAL_TEST'
]

const appEnv = (mode: string): Record<string, string> => {
  const env = loadEnv(mode, process.cwd(), '')
  return Object.fromEntries(
    APP_ENV.map((key) => [
      `process.env.${key}`,
      JSON.stringify(env[key] ?? null)
    ])
  )
}

// Shown in the footer (components/Layout/Footer.tsx)
const buildDate = (): string =>
  new Date().toISOString().slice(0, 19).replace('T', ' ')

// Hosted demo only (VITE_DEMO, see src/demo/): the in-browser backend needs
// the SQLite engine and the development database, served next to the app.
// Added here, not imported by the app, so other builds do not ship them.
const DEMO_FILES: Record<string, string> = {
  'demo-data/sql-wasm.wasm': 'node_modules/sql.js/dist/sql-wasm.wasm',
  'demo-data/RCO2.sqlite': 'db/RCO2.sqlite'
}

const demoFiles = (): Plugin => ({
  name: 'val-demo-files',
  configureServer(server) {
    server.middlewares.use((req, res, next) => {
      const name = Object.keys(DEMO_FILES).find((file) =>
        req.url?.split('?')[0].endsWith(`/${file}`)
      )
      if (name === undefined) {
        next()
        return
      }
      if (name.endsWith('.wasm'))
        res.setHeader('Content-Type', 'application/wasm')
      res.end(fs.readFileSync(DEMO_FILES[name]))
    })
  },
  generateBundle() {
    for (const [fileName, source] of Object.entries(DEMO_FILES)) {
      this.emitFile({
        type: 'asset',
        fileName,
        source: fs.readFileSync(source)
      })
    }
  }
})

// https://vite.dev/config/
export default defineConfig(({ mode }) => ({
  plugins: [react(), ...(process.env.VITE_DEMO ? [demoFiles()] : [])],
  define: {
    ...appEnv(mode),
    VAL_BUILD_DATE: JSON.stringify(buildDate())
  },
  resolve: {
    alias: [
      // MUI 5 icons are CommonJS at @mui/icons-material/<Icon>, which
      // react-admin 5's ES modules import by default export: Vite 8 then
      // returns the whole module, not the icon. Use the ES build instead.
      // Not needed from MUI 7, whose package exports ES modules (#1204).
      {
        find: /^@mui\/icons-material\/(?!esm\/)([A-Za-z0-9]+)$/,
        replacement: '@mui/icons-material/esm/$1'
      }
    ]
  },
  // only the app: not the HTML of local e2e and coverage reports
  optimizeDeps: { entries: ['index.html'] },
  base: './'
}))
