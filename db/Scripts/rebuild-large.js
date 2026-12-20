// Rebuild db/RCO2-large.sqlite (the large-volume test database) on the
// schema of db/RCO2.sqlite, keeping its data. Re-run it after any schema
// change to RCO2.sqlite, so the two databases keep the same tables and
// columns (db/Scripts/__tests__/large-db.test.js checks).
//
//   node db/Scripts/rebuild-large.js
//
// What it does, into a new file that then replaces the old one:
// 1. Creates every table of RCO2.sqlite, empty.
// 2. Copies the auth tables (_users, _roles, _roles_permissions,
//    _users_roles) from RCO2.sqlite, so the same logins and permissions
//    work on both databases.
// 3. Copies every other table's rows from the large database, column by
//    column (configData.reportPrevix, an old typo, becomes reportPrefix).
// 4. Points every user reference (createdBy, loanedTo, audit user, ...) at
//    one of RCO2.sqlite's users: ids it has stay as they are, higher ids
//    (the 665 legacy `user` rows) wrap round onto them.
// 5. Adds the indexes, triggers and views of RCO2.sqlite, then applies every
//    migration (db/Scripts/migrate.js).
const fs = require('node:fs')
const path = require('node:path')
const Database = require('better-sqlite3')
const { migrate } = require('./migrate')

const DB_DIR = path.join(__dirname, '..')
const TEMPLATE = path.join(DB_DIR, 'RCO2.sqlite')
const LARGE = path.join(DB_DIR, 'RCO2-large.sqlite')

// Taken from RCO2.sqlite, not from the large database
const AUTH_TABLES = ['_roles', '_roles_permissions', '_users', '_users_roles']
// Left empty: soul fills it at run time
const EMPTY_TABLES = ['_revoked_refresh_tokens']
// Old column names in the large database
const RENAMED = { configData: { reportPrevix: 'reportPrefix' } }
// Columns holding a user id, and audit rows whose ids are user ids
const USER_COLUMNS = {
  audit: ['user'],
  batch: ['createdBy'],
  destruction: ['createdBy', 'finalisedBy'],
  dispatch: ['createdBy'],
  item: ['createdBy', 'loanedTo'],
  project: ['createdBy']
}
const LEGACY_USER_RESOURCE = 'user'
const USER_RESOURCE = '_users'

const quote = (name) => `"${name.replace(/"/g, '""')}"`

const schemaOf = (db, type) =>
  db
    .prepare(
      `SELECT name, tbl_name, sql FROM sqlite_master
       WHERE type = ? AND sql IS NOT NULL AND name NOT LIKE 'sqlite_%'
       ORDER BY name`
    )
    .all(type)

const columnsOf = (db, table, schema = 'main') =>
  db
    .prepare(`PRAGMA ${schema}.table_info(${quote(table)})`)
    .all()
    .map((c) => c.name)

const removeDb = (file) => {
  for (const suffix of ['', '-wal', '-shm']) {
    fs.rmSync(`${file}${suffix}`, { force: true })
  }
}

const rebuild = ({
  template = TEMPLATE,
  source = LARGE,
  target = LARGE,
  log = console.log
} = {}) => {
  for (const file of [template, source]) {
    if (!fs.existsSync(file)) throw new Error(`Not found: ${file}`)
  }
  const tmp = `${target}.rebuild-${process.pid}`
  const tplCopy = `${tmp}-template`
  fs.rmSync(tmp, { force: true })
  // a copy, so that nothing here can touch RCO2.sqlite (or its WAL files)
  fs.copyFileSync(template, tplCopy)
  const tpl = new Database(tplCopy, { fileMustExist: true })
  const db = new Database(tmp)
  // rows are copied before the users they point at are remapped
  db.pragma('foreign_keys = OFF')
  try {
    db.prepare('ATTACH DATABASE ? AS tpl').run(tplCopy)
    db.prepare('ATTACH DATABASE ? AS src').run(source)
    const srcTables = new Set(
      db
        .prepare("SELECT name FROM src.sqlite_master WHERE type = 'table'")
        .all()
        .map((t) => t.name)
    )
    const tables = schemaOf(tpl, 'table')

    db.transaction(() => {
      for (const { sql } of tables) db.exec(sql)

      for (const { name } of tables) {
        if (EMPTY_TABLES.includes(name)) continue
        const from = AUTH_TABLES.includes(name) ? 'tpl' : 'src'
        if (from === 'src' && !srcTables.has(name)) {
          log(`  ${name}: not in the large database, left empty`)
          continue
        }
        const renamed = from === 'src' ? RENAMED[name] ?? {} : {}
        const fromColumns = new Set(columnsOf(db, name, from))
        const oldName = (col) =>
          Object.keys(renamed).find(
            (old) => renamed[old] === col && fromColumns.has(old)
          ) ?? col
        const pairs = columnsOf(db, name)
          .map((col) => [oldName(col), col])
          .filter(([old]) => fromColumns.has(old))
        const { changes } = db
          .prepare(
            `INSERT INTO main.${quote(name)} (${pairs
              .map(([, col]) => quote(col))
              .join(', ')})
             SELECT ${pairs.map(([old]) => quote(old)).join(', ')}
             FROM ${from}.${quote(name)}`
          )
          .run()
        log(
          `  ${name}: ${changes} row(s) from ${
            from === 'tpl' ? 'RCO2.sqlite' : 'large'
          }`
        )
      }

      const userIds = db
        .prepare('SELECT id FROM main._users ORDER BY id')
        .all()
        .map((u) => u.id)
      if (userIds.length === 0) throw new Error('RCO2.sqlite has no users')
      db.function('rco_user', { deterministic: true }, (id) =>
        id === null || userIds.includes(id)
          ? id
          : userIds[(Math.abs(Number(id)) - 1) % userIds.length]
      )
      for (const [table, cols] of Object.entries(USER_COLUMNS)) {
        for (const col of cols) {
          db.exec(
            `UPDATE main.${quote(table)} SET ${quote(col)} = rco_user(${quote(
              col
            )})`
          )
        }
      }
      // audit rows about legacy `user` rows
      db.prepare(
        `UPDATE main.audit SET dataId = rco_user(dataId), resource = ?
         WHERE resource = ?`
      ).run(USER_RESOURCE, LEGACY_USER_RESOURCE)
      db.prepare(
        `UPDATE main.audit SET subjectId = rco_user(subjectId), subjectResource = ?
         WHERE subjectResource = ?`
      ).run(USER_RESOURCE, LEGACY_USER_RESOURCE)

      for (const type of ['index', 'trigger', 'view']) {
        for (const { sql } of schemaOf(tpl, type)) db.exec(sql)
      }
    })()

    const dangling = danglingUserRefs(db)
    if (dangling.length) {
      throw new Error(`User references left dangling: ${dangling.join(', ')}`)
    }
    const fkErrors = db.pragma('main.foreign_key_check')
    if (fkErrors.length) {
      const tables = [
        ...new Set(fkErrors.map((e) => `${e.table}->${e.parent}`))
      ]
      throw new Error(`Foreign key check failed: ${tables.join(', ')}`)
    }
    db.exec('DETACH DATABASE tpl')
    db.exec('DETACH DATABASE src')
  } catch (err) {
    db.close()
    tpl.close()
    removeDb(tmp)
    removeDb(tplCopy)
    throw err
  }
  db.close()
  tpl.close()
  removeDb(tplCopy)

  migrate(tmp, undefined, log)
  const check = new Database(tmp)
  check.exec('VACUUM')
  const integrity = check.prepare('PRAGMA integrity_check').pluck().get()
  check.close()
  if (integrity !== 'ok') {
    removeDb(tmp)
    throw new Error(`Integrity check failed: ${integrity}`)
  }
  fs.renameSync(tmp, target)
  return target
}

/** "table.column (n)" for each user reference with no matching _users row. */
const danglingUserRefs = (db) => {
  const found = []
  for (const [table, cols] of Object.entries(USER_COLUMNS)) {
    for (const col of cols) {
      const n = db
        .prepare(
          `SELECT COUNT(*) FROM main.${quote(table)} t
           WHERE t.${quote(col)} IS NOT NULL
             AND t.${quote(col)} NOT IN (SELECT id FROM main._users)`
        )
        .pluck()
        .get()
      if (n) found.push(`${table}.${col} (${n})`)
    }
  }
  return found
}

const main = () => {
  try {
    rebuild()
    console.log(`Done: ${LARGE}`)
  } catch (err) {
    console.error(`FAILED: ${err.message}`)
    process.exit(1)
  }
}

if (require.main === module) main()

module.exports = { rebuild, danglingUserRefs, USER_COLUMNS }
