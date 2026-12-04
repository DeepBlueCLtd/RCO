/** @jest-environment node */
const fs = require('node:fs')
const os = require('node:os')
const path = require('node:path')
const Database = require('better-sqlite3')
const { migrate, migrationFiles, targetFile } = require('../migrate')

const REPO_DB = path.join(__dirname, '..', '..', 'RCO2.sqlite')

// Timestamps a migration's UPDATE (or a trigger) sets even when no value changes
const TIMESTAMPS = ['updatedAt', 'lastUpdatedAt']
const withoutTimestamps = (row) =>
  Object.fromEntries(
    Object.entries(row).filter(([k]) => !TIMESTAMPS.includes(k))
  )

// Everything in the database: schema and every row of every table
const snapshot = (file) => {
  const db = new Database(file, { readonly: true })
  try {
    const schema = db
      .prepare('SELECT type, name, sql FROM sqlite_master ORDER BY type, name')
      .all()
    const rows = {}
    for (const { name } of schema.filter((s) => s.type === 'table')) {
      rows[name] = db
        .prepare(`SELECT * FROM "${name}" ORDER BY rowid`)
        .all()
        .map(withoutTimestamps)
    }
    return { schema, rows }
  } finally {
    db.close()
  }
}

describe('migrate.js', () => {
  let dir
  beforeEach(() => {
    dir = fs.mkdtempSync(path.join(os.tmpdir(), 'rco-migrate-'))
  })
  afterEach(() => fs.rmSync(dir, { recursive: true, force: true }))

  it('lists migrations oldest first', () => {
    const names = migrationFiles().map((f) => path.basename(f))
    expect(names.length).toBeGreaterThan(0)
    expect(names).toEqual([...names].sort())
  })

  // The repository database is the image's demo database: it must already
  // have every migration, since none run at start (docs/runbooks/podman.md)
  it('changes nothing in the repository database (all migrations applied)', () => {
    const copy = path.join(dir, 'RCO2.sqlite')
    fs.copyFileSync(REPO_DB, copy)
    const before = snapshot(copy)
    migrate(copy, migrationFiles(), () => {})
    expect(snapshot(copy)).toEqual(before)
  })

  it('stops at the first failing migration and names it', () => {
    const copy = path.join(dir, 'RCO2.sqlite')
    fs.copyFileSync(REPO_DB, copy)
    const bad = path.join(dir, '2000-01-01-bad.sql')
    const never = path.join(dir, '2000-01-02-never.sql')
    fs.writeFileSync(bad, 'THIS IS NOT SQL;')
    fs.writeFileSync(never, 'CREATE TABLE never_applied (id INTEGER);')
    expect(() => migrate(copy, [bad, never], () => {})).toThrow(
      /2000-01-01-bad.sql/
    )
    expect(snapshot(copy).rows.never_applied).toBeUndefined()
  })

  it('refuses a missing database', () => {
    expect(() => migrate(path.join(dir, 'none.sqlite'), [], () => {})).toThrow(
      /Not found/
    )
  })

  it('takes the database from the environment, as the server does', () => {
    expect(targetFile({ RCO_DB_DIR: '/srv' })).toBe('/srv/RCO2.sqlite')
    expect(targetFile({ RCO_DB: '/a.db', RCO_SECURITY_DB: '/b.db' })).toBe(
      '/a.db'
    )
  })
})
