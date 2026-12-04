// Read-only report on an RCO database, for checks before and after a
// deployment: integrity, row counts, the permissions the migrations set,
// and the superuser guard. Opens the file read-only; changes nothing.
//
//   node db/Scripts/check-db.js RCO2.sqlite
//
// Run it from the RCO folder (it uses that folder's better-sqlite3). It only
// opens RCO's own database files in the database directory: db/ by default,
// or RCO_DB_DIR / RCO_DB as the server uses them (_devExtensions/db-paths.js).
// A path is reduced to its file name, so db/RCO2.sqlite also works.
const fs = require('node:fs')
const path = require('node:path')
const Database = require('better-sqlite3')
const {
  MAIN_DB_FILE,
  resolveDbPaths
} = require('../../_devExtensions/db-paths')

// Only RCO's own database files, in this RCO folder's db/ directory
const KNOWN_FILES = ['RCO2.sqlite', 'RCO2-large.sqlite']
const requested = path.basename(process.argv[2] || 'RCO2.sqlite')
const name = KNOWN_FILES.find((known) => known === requested)
if (!name) {
  console.error(`Give one of: ${KNOWN_FILES.join(', ')} (in db/)`)
  process.exit(1)
}
const dbPaths = resolveDbPaths()
const file =
  name === MAIN_DB_FILE
    ? dbPaths.main
    : path.join(dbPaths.dir ?? path.dirname(dbPaths.main), name)
if (!fs.existsSync(file)) {
  console.error(`Not found: ${file}`)
  process.exit(1)
}
const db = new Database(file, { readonly: true, fileMustExist: true })
const all = (sql, ...args) => db.prepare(sql).all(...args)
const one = (sql, ...args) => db.prepare(sql).get(...args)
const hasTable = (name) =>
  Boolean(
    one("SELECT 1 FROM sqlite_master WHERE type = 'table' AND name = ?", name)
  )

console.log(`Database:   ${file}`)
console.log(`Size:       ${fs.statSync(file).size} bytes`)
console.log(`Integrity:  ${one('PRAGMA integrity_check').integrity_check}`)

console.log('\nRow counts')
for (const table of [
  '_users',
  'item',
  'batch',
  'project',
  'dispatch',
  'destruction',
  'audit'
]) {
  const count = hasTable(table)
    ? one(`SELECT COUNT(*) AS n FROM "${table}"`).n
    : 'missing'
  console.log(`  ${table.padEnd(12)} ${count}`)
}

console.log('\nUsers by role')
for (const row of all(`
  SELECT COALESCE(r.name, '(no role)') AS role, COUNT(*) AS n
  FROM _users u
  LEFT JOIN _users_roles ur ON ur.user_id = u.id
  LEFT JOIN _roles r ON r.id = ur.role_id
  GROUP BY role ORDER BY role`)) {
  console.log(`  ${String(row.role).padEnd(16)} ${row.n}`)
}
const supers = all(`
  SELECT username FROM _users
  WHERE lower(CAST(is_superuser AS TEXT)) IN ('1', 'true')`)
console.log(
  `  superusers       ${supers.length} (${supers
    .map((u) => u.username)
    .join(', ')})`
)

console.log('\nPermissions set by the migrations (C R U D, 1 = allowed)')
const flags = (row) =>
  row
    ? ['create', 'read', 'update', 'delete'].map((k) => row[k]).join(' ')
    : 'no row'
const roles = all('SELECT id, name FROM _roles ORDER BY id')
for (const table of [
  'itemCode',
  'itemCave',
  'itemHandle',
  '_roles',
  '_roles_permissions',
  '_users_roles'
]) {
  const cells = roles.map((role) => {
    const row = one(
      'SELECT * FROM _roles_permissions WHERE role_id = ? AND table_name = ?',
      role.id,
      table
    )
    return `${role.name}: ${flags(row)}`
  })
  console.log(`  ${table.padEnd(19)} ${cells.join(' | ')}`)
}

const trigger = one(
  "SELECT 1 FROM sqlite_master WHERE type = 'trigger' AND name = 'users_insert_not_superuser'"
)
console.log(`\nSuperuser guard trigger: ${trigger ? 'present' : 'MISSING'}`)
console.log(
  `_revoked_refresh_tokens: ${
    hasTable('_revoked_refresh_tokens')
      ? 'present'
      : 'absent (soul >= 0.9 adds it on first start)'
  }`
)
db.close()
