// Apply every migration in db/Scripts/migrations/ to RCO2.sqlite, oldest
// (earliest date) first, stopping at the first failure. Each migration is
// written so that applying it again does no harm.
//
//   node db/Scripts/migrate.js                       # db/RCO2.sqlite
//   RCO_DB_DIR=/data node db/Scripts/migrate.js      # as the server finds it
//
// Like check-db.js, it takes no path: only the database the server would
// use (_devExtensions/db-paths.js).
//
// Back up first, and run db/Scripts/check-db.js before and after.
// Never run automatically at start (docs/runbooks/podman.md).
const fs = require('node:fs')
const path = require('node:path')
const Database = require('better-sqlite3')
const { resolveDbPaths } = require('../../_devExtensions/db-paths')

const MIGRATIONS_DIR = path.join(__dirname, 'migrations')

const migrationFiles = (dir = MIGRATIONS_DIR) =>
  fs
    .readdirSync(dir)
    .filter((name) => /^\d{4}-\d{2}-\d{2}-.+\.sql$/.test(name))
    .sort()
    .map((name) => path.join(dir, name))

const targetFile = (env = process.env) => resolveDbPaths(env).main

const migrate = (file, files = migrationFiles(), log = console.log) => {
  if (!fs.existsSync(file)) throw new Error(`Not found: ${file}`)
  const db = new Database(file, { fileMustExist: true })
  try {
    for (const migration of files) {
      log(`Applying ${path.basename(migration)}`)
      try {
        db.exec(fs.readFileSync(migration, 'utf8'))
      } catch (err) {
        throw new Error(`${path.basename(migration)}: ${err.message}`)
      }
    }
  } finally {
    db.close()
  }
  return files.length
}

if (require.main === module) {
  const file = targetFile()
  console.log(`Database: ${file}`)
  try {
    const count = migrate(file)
    console.log(`Done: ${count} migration(s) applied.`)
  } catch (err) {
    console.error(`FAILED: ${err.message}`)
    process.exit(1)
  }
}

module.exports = { migrationFiles, targetFile, migrate }
