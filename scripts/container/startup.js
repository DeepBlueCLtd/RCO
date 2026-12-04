// Start-up decisions for the RCO container image (docs/runbooks/podman.md):
// which databases to serve, and the checks that refuse a bad configuration.
// Kept free of side effects (apart from reading files) so that every rule
// is unit tested; scripts/container-start.js acts on the result.
const fs = require('node:fs')
const path = require('node:path')
const {
  MAIN_DB_FILE,
  SECURITY_DB_FILE,
  dbLocationConfigured,
  resolveDbPaths
} = require('../../_devExtensions/db-paths')

// The conventional data mount. If it is mounted, the maintainer meant to
// give data: never fall back to the demo databases.
const DATA_MOUNT = '/data'

// TOKEN_SECRET values published in this repository, so known to anyone
const PUBLIC_TOKEN_SECRETS = [
  'Add_Your_Token_Secret_Here', // .env
  'integration-test-secret-not-for-production' // integration tests
]
const MIN_TOKEN_SECRET_LENGTH = 32

// Tables whose absence shows the file is not an RCO database
const REQUIRED_TABLES = {
  main: ['_users', '_roles', 'item', 'batch', 'audit', 'configData'],
  security: ['passwords']
}

const INSTANCES = ['production', 'test', 'demo']

class ConfigError extends Error {}

const isTruthy = (value) => ['1', 'true', 'yes'].includes(String(value ?? ''))

/** Decode a /proc/self/mountinfo path (spaces etc. are octal escapes). */
const unescapeMountPath = (value) =>
  value.replace(/\\([0-7]{3})/g, (_, oct) =>
    String.fromCodePoint(Number.parseInt(oct, 8))
  )

/**
 * True if `dir` is a mount point. Reads mountinfo where there is one (a bind
 * mount from the same file system shares the parent's device number), else
 * compares device numbers with the parent directory.
 */
const isMountPoint = (
  dir,
  { readFile = fs.readFileSync, stat = fs.statSync } = {}
) => {
  try {
    const info = readFile('/proc/self/mountinfo', 'utf8')
    return info
      .split('\n')
      .some((line) => unescapeMountPath(line.split(' ')[4] ?? '') === dir)
  } catch {
    try {
      return stat(dir).dev !== stat(path.dirname(dir)).dev
    } catch {
      return false
    }
  }
}

/**
 * Decide whether to serve the given databases or the bundled demo copies.
 * @returns {{mode: 'production', paths: {main, security}, source: string}
 *   | {mode: 'demo'}}
 * @throws {ConfigError} when the configuration is contradictory
 */
const resolveMode = (env, { mounted = isMountPoint } = {}) => {
  if (dbLocationConfigured(env)) {
    let paths
    try {
      paths = resolveDbPaths(env)
    } catch (err) {
      throw new ConfigError(err.message)
    }
    const source = env.RCO_DB_DIR ? 'RCO_DB_DIR' : 'RCO_DB and RCO_SECURITY_DB'
    return { mode: 'production', paths, source }
  }
  if (mounted(DATA_MOUNT)) {
    return {
      mode: 'production',
      paths: resolveDbPaths({ RCO_DB_DIR: DATA_MOUNT }),
      source: `${DATA_MOUNT} is mounted`,
      warning:
        `RCO_DB_DIR is not set: using the mounted ${DATA_MOUNT}. ` +
        `Set RCO_DB_DIR=${DATA_MOUNT} to say so explicitly.`
    }
  }
  if (isTruthy(env.RCO_REQUIRE_DATA)) {
    throw new ConfigError(
      'RCO_REQUIRE_DATA is set but no database is configured. ' +
        `Mount the data directory at ${DATA_MOUNT} and set RCO_DB_DIR=${DATA_MOUNT}.`
    )
  }
  return { mode: 'demo' }
}

/** Refuse a missing, short or published TOKEN_SECRET. */
const checkTokenSecret = (secret) => {
  if (!secret) {
    throw new ConfigError(
      'TOKEN_SECRET is not set. Give it as a podman secret ' +
        '(--secret rco_token,type=env,target=TOKEN_SECRET).'
    )
  }
  if (PUBLIC_TOKEN_SECRETS.includes(secret)) {
    throw new ConfigError(
      'TOKEN_SECRET is a value published in the RCO repository. Generate ' +
        'a new one (openssl rand -base64 48).'
    )
  }
  if (secret.length < MIN_TOKEN_SECRET_LENGTH) {
    throw new ConfigError(
      `TOKEN_SECRET is shorter than ${MIN_TOKEN_SECRET_LENGTH} characters.`
    )
  }
}

const checkAccess = (file) => {
  if (!fs.existsSync(file)) {
    throw new ConfigError(`${path.basename(file)} not found at ${file}.`)
  }
  try {
    fs.accessSync(file, fs.constants.R_OK | fs.constants.W_OK)
    // SQLite writes its journal beside the database
    fs.accessSync(path.dirname(file), fs.constants.W_OK)
  } catch {
    throw new ConfigError(
      `${file} (or its directory) is not readable and writable by this ` +
        'user. With podman, add :U to the volume, or use --userns=keep-id.'
    )
  }
}

const checkContent = (db, file, kind) => {
  const result = db.pragma('quick_check', { simple: true })
  if (result !== 'ok') {
    throw new ConfigError(`${file} failed PRAGMA quick_check: ${result}`)
  }
  const tables = new Set(
    db
      .prepare("SELECT name FROM sqlite_master WHERE type = 'table'")
      .all()
      .map((row) => row.name)
  )
  const missing = REQUIRED_TABLES[kind].filter((t) => !tables.has(t))
  if (missing.length > 0) {
    const label = kind === 'main' ? MAIN_DB_FILE : SECURITY_DB_FILE
    throw new ConfigError(
      `${file} is not an RCO ${label}: missing table(s) ${missing.join(', ')}.`
    )
  }
}

const checkDatabase = (file, kind, Database) => {
  checkAccess(file)
  let db
  try {
    db = new Database(file, { readonly: true, fileMustExist: true })
    checkContent(db, file, kind)
  } catch (err) {
    if (err instanceof ConfigError) throw err
    throw new ConfigError(`${file} could not be read as SQLite: ${err.message}`)
  } finally {
    if (db) db.close()
  }
}

/**
 * Check that both databases exist, are writable, pass a quick check and
 * hold RCO's tables. `Database` is better-sqlite3's constructor.
 */
const checkDatabases = (paths, Database) => {
  checkDatabase(paths.main, 'main', Database)
  checkDatabase(paths.security, 'security', Database)
}

/** Which theme and label the browser gets (GET /runtime-config.json). */
const checkInstance = (value) => {
  if (value && !INSTANCES.includes(value)) {
    throw new ConfigError(
      `RCO_INSTANCE must be one of ${INSTANCES.join(', ')} (got "${value}").`
    )
  }
}

module.exports = {
  ConfigError,
  DATA_MOUNT,
  PUBLIC_TOKEN_SECRETS,
  MIN_TOKEN_SECRET_LENGTH,
  REQUIRED_TABLES,
  INSTANCES,
  isMountPoint,
  resolveMode,
  checkTokenSecret,
  checkDatabases,
  checkInstance
}
