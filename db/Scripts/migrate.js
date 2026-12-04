// Apply every migration in db/Scripts/migrations/ to RCO2.sqlite, oldest
// (earliest date) first, stopping at the first failure. Each migration is
// written so that applying it again does no harm.
//
//   node db/Scripts/migrate.js              # RCO2.sqlite in db/, or as the
//                                           # server finds it (RCO_DB_DIR, RCO_DB)
//   node db/Scripts/migrate.js /data        # RCO2.sqlite in that directory
//
// Back up first, and run db/Scripts/check-db.js before and after.
// Never run automatically at start (docs/runbooks/podman.md).
const fs = require('node:fs')
const path = require('node:path')
const Database = require('better-sqlite3')
const {
  MAIN_DB_FILE,
  resolveDbPaths
} = require('../../_devExtensions/db-paths')

const MIGRATIONS_DIR = path.join(__dirname, 'migrations')

const migrationFiles = (dir = MIGRATIONS_DIR) =>
  fs
    .readdirSync(dir)
    .filter((name) => /^\d{4}-\d{2}-\d{2}-.+\.sql$/.test(name))
    .sort()
    .map((name) => path.join(dir, name))

const targetFile = (arg, env = process.env) =>
  arg ? path.join(path.resolve(arg), MAIN_DB_FILE) : resolveDbPaths(env).main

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
  const file = targetFile(process.argv[2])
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
