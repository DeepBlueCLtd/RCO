// Demo mode of the container image: a throwaway, writable copy of the
// bundled development databases, with demo logins whose password is short
// and shown on the login page (GET /runtime-config.json). Nothing here
// touches the shipped copies.
const crypto = require('node:crypto')
const fs = require('node:fs')
const path = require('node:path')
const bcrypt = require('bcryptjs')
const {
  MAIN_DB_FILE,
  SECURITY_DB_FILE
} = require('../../_devExtensions/db-paths')
const DEMO_USERS = require('../../src/demo/demo-users.json')

const DEMO_REPORT_PREFIX = 'DEMO-'
const DEMO_WARNING =
  'RCO is running in DEMO mode on bundled sample data. ' +
  'Set RCO_DB_DIR to use your databases.'

/** The demo logins' password, unless RCO_DEMO_PASSWORD sets another. */
const DEFAULT_DEMO_PASSWORD = 'demo'

/** The password to give the demo logins (RCO_DEMO_PASSWORD, or `demo`). */
const demoPassword = (env = process.env) => {
  const value = env.RCO_DEMO_PASSWORD
  return value && value.trim() !== '' ? value : DEFAULT_DEMO_PASSWORD
}

/** A random TOKEN_SECRET for this run only. */
const randomTokenSecret = () => crypto.randomBytes(48).toString('base64url')

/** Add (or replace) the demo accounts, as the hosted demo does (src/demo/seed.ts). */
const seedDemoUsers = (db, password) => {
  const hash = bcrypt.hashSync(password, 10)
  const now = new Date().toISOString()
  // as the app does on user creation (UserLifeCycle): departs in 10 years
  const departs = new Date(
    Date.now() + 10 * 365 * 24 * 3600 * 1000
  ).toISOString()
  // more than a day ago, so that the demo's passwords can be changed
  const passwordSet = new Date(Date.now() - 48 * 3600 * 1000).toISOString()
  const remove = db.prepare('DELETE FROM _users WHERE username = ?')
  const insertUser = db.prepare(
    `INSERT INTO _users (name, hashed_password, username, is_superuser,
       departedDate, lastUpdatedAt, createdAt, createdBy, lockoutAttempts)
     VALUES (?, ?, ?, 0, ?, ?, ?, 1, 0)`
  )
  const insertRole = db.prepare(
    `INSERT INTO _users_roles (user_id, role_id, createdAt, updatedAt)
     VALUES (?, ?, ?, ?)`
  )
  db.transaction(() => {
    for (const user of DEMO_USERS) {
      remove.run(user.username)
      const { lastInsertRowid } = insertUser.run(
        user.name,
        hash,
        user.username,
        departs,
        passwordSet,
        now
      )
      insertRole.run(lastInsertRowid, user.roleId, now, now)
    }
  })()
}

/**
 * Copy the bundled databases to `targetDir` (replacing any earlier copy),
 * seed the demo logins with `password` and mark reports.
 * @returns {{ paths: {main, security, dir}, password: string, users: string[] }}
 */
const prepareDemo = ({
  sourceDir,
  targetDir,
  Database,
  password = DEFAULT_DEMO_PASSWORD
}) => {
  fs.mkdirSync(targetDir, { recursive: true, mode: 0o700 })
  const paths = {
    dir: targetDir,
    main: path.join(targetDir, MAIN_DB_FILE),
    security: path.join(targetDir, SECURITY_DB_FILE)
  }
  for (const file of [MAIN_DB_FILE, SECURITY_DB_FILE]) {
    const target = path.join(targetDir, file)
    for (const leftover of [
      target,
      `${target}-journal`,
      `${target}-wal`,
      `${target}-shm`
    ]) {
      fs.rmSync(leftover, { force: true })
    }
    fs.copyFileSync(path.join(sourceDir, file), target)
    fs.chmodSync(target, 0o600)
  }
  const db = new Database(paths.main)
  try {
    seedDemoUsers(db, password)
    db.prepare('UPDATE configData SET reportPrefix = ?').run(DEMO_REPORT_PREFIX)
  } finally {
    db.close()
  }
  return { paths, password, users: DEMO_USERS.map((u) => u.username) }
}

module.exports = {
  DEFAULT_DEMO_PASSWORD,
  DEMO_REPORT_PREFIX,
  DEMO_WARNING,
  DEMO_USERS,
  demoPassword,
  prepareDemo,
  randomTokenSecret,
  seedDemoUsers
}
