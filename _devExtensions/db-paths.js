// Where RCO's two databases are. soul (its --d flag) and the auth
// extensions both take the paths from here, so they cannot point at
// different files.
//
//   RCO_DB_DIR                directory holding RCO2.sqlite and Security.sqlite
//   RCO_DB + RCO_SECURITY_DB  explicit file paths (both required together)
//
// With none set, the databases are in ./db/ of the working directory, as
// `yarn serve` and the zip install expect.
const path = require('node:path')

const MAIN_DB_FILE = 'RCO2.sqlite'
const SECURITY_DB_FILE = 'Security.sqlite'

const isSet = (value) => typeof value === 'string' && value.trim() !== ''

/** True if any database location variable is set. */
const dbLocationConfigured = (env = process.env) =>
  isSet(env.RCO_DB_DIR) || isSet(env.RCO_DB) || isSet(env.RCO_SECURITY_DB)

/**
 * @returns {{ main: string, security: string, dir?: string }} absolute paths
 * @throws {Error} if the variables are set inconsistently
 */
const resolveDbPaths = (env = process.env, cwd = process.cwd()) => {
  const explicit = isSet(env.RCO_DB) || isSet(env.RCO_SECURITY_DB)
  if (explicit) {
    if (isSet(env.RCO_DB_DIR)) {
      throw new Error(
        'Set either RCO_DB_DIR, or RCO_DB and RCO_SECURITY_DB, not both.'
      )
    }
    if (!isSet(env.RCO_DB) || !isSet(env.RCO_SECURITY_DB)) {
      throw new Error('RCO_DB and RCO_SECURITY_DB must be set together.')
    }
    return {
      main: path.resolve(cwd, env.RCO_DB),
      security: path.resolve(cwd, env.RCO_SECURITY_DB)
    }
  }
  const dir = isSet(env.RCO_DB_DIR)
    ? path.resolve(cwd, env.RCO_DB_DIR)
    : path.join(cwd, 'db')
  return {
    dir,
    main: path.join(dir, MAIN_DB_FILE),
    security: path.join(dir, SECURITY_DB_FILE)
  }
}

/** Path of the main database (RCO2.sqlite), read at each call. */
const mainDbPath = () => resolveDbPaths().main

/** Path of the password-history database (Security.sqlite). */
const securityDbPath = () => resolveDbPaths().security

module.exports = {
  MAIN_DB_FILE,
  SECURITY_DB_FILE,
  dbLocationConfigured,
  resolveDbPaths,
  mainDbPath,
  securityDbPath
}
