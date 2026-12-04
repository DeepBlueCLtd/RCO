#!/usr/bin/env node
// Entrypoint of the RCO container image (Containerfile). Decides which
// databases to serve, refuses a bad configuration, then starts soul as
// `yarn serve` does. See docs/runbooks/podman.md for the variables.
const fs = require('node:fs')
const os = require('node:os')
const path = require('node:path')
const { spawn } = require('node:child_process')
const Database = require('better-sqlite3')
const {
  ConfigError,
  resolveMode,
  checkTokenSecret,
  checkDatabases,
  checkInstance
} = require('./container/startup')
const {
  DEMO_WARNING,
  demoPassword,
  prepareDemo,
  randomTokenSecret
} = require('./container/demo')

const APP_DIR = path.join(__dirname, '..')
const DEMO_SOURCE = process.env.RCO_DEMO_SOURCE || path.join(APP_DIR, 'demo-db')
const PORT = process.env.PORT || '8000'

const log = (message) => console.log(`[rco] ${message}`)

const configure = () => {
  const env = { ...process.env }
  // set below in demo mode only: the server shows them on the login page
  delete env.RCO_DEMO_USERS
  delete env.RCO_DEMO_PASSWORD
  checkInstance(env.RCO_INSTANCE)
  const resolved = resolveMode(env)

  if (resolved.mode === 'production') {
    if (resolved.warning) console.warn(`[rco] WARNING: ${resolved.warning}`)
    log(`Mode: production (databases from ${resolved.source})`)
    log(`  RCO2.sqlite:     ${resolved.paths.main}`)
    log(`  Security.sqlite: ${resolved.paths.security}`)
    checkTokenSecret(env.TOKEN_SECRET)
    checkDatabases(resolved.paths, Database)
    return { env, paths: resolved.paths }
  }

  console.warn(`[rco] WARNING: ${DEMO_WARNING}`)
  const demo = prepareDemo({
    sourceDir: DEMO_SOURCE,
    // a new private (0700) directory each start, unless one is given
    targetDir:
      process.env.RCO_DEMO_DIR ||
      fs.mkdtempSync(path.join(os.tmpdir(), 'rco-demo-')),
    Database,
    password: demoPassword(process.env)
  })
  // the demo serves the copies, through the same variables as production
  delete env.RCO_DB_DIR
  delete env.RCO_DB
  delete env.RCO_SECURITY_DB
  env.RCO_DB_DIR = demo.paths.dir
  env.RCO_INSTANCE = 'demo'
  env.RCO_DEMO_USERS = demo.users.join(',')
  env.RCO_DEMO_PASSWORD = demo.password
  try {
    checkTokenSecret(env.TOKEN_SECRET)
  } catch {
    env.TOKEN_SECRET = randomTokenSecret()
    log('TOKEN_SECRET: generated for this run (logins end at restart)')
  }
  log(`Mode: demo (copy in ${demo.paths.dir}, discarded with the container)`)
  log(`Demo logins: ${demo.users.join(', ')}`)
  log(`Demo password: ${demo.password} (also shown on the login page)`)
  return { env, paths: demo.paths }
}

const startSoul = ({ env, paths }) => {
  // soul and the extensions must use the same file (_devExtensions/db-paths.js)
  if (!env.RCO_DB_DIR) {
    env.RCO_DB = paths.main
    env.RCO_SECURITY_DB = paths.security
  }
  const origins =
    env.RCO_CORS_ORIGINS || `http://localhost:${PORT},http://127.0.0.1:${PORT}`
  const soul = require.resolve('soul-cli/src/server.js')
  const args = [
    soul,
    '--p',
    PORT,
    '--d',
    paths.main,
    '--e',
    path.join(APP_DIR, '_extensions'),
    '--a',
    '--atet',
    '15m',
    '--rtet',
    '60m',
    '--c',
    origins
  ]
  log(`Starting soul on port ${PORT}`)
  const child = spawn(process.execPath, args, {
    cwd: APP_DIR,
    env,
    stdio: 'inherit'
  })
  for (const signal of ['SIGTERM', 'SIGINT', 'SIGHUP']) {
    process.on(signal, () => child.kill(signal))
  }
  child.on('exit', (code, signal) => {
    process.exit(code ?? (signal ? 128 + 15 : 1))
  })
}

try {
  startSoul(configure())
} catch (err) {
  if (err instanceof ConfigError) {
    console.error(`[rco] Refusing to start: ${err.message}`)
    process.exit(78) // EX_CONFIG
  }
  throw err
}
