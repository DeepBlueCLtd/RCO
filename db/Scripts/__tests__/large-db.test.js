/** @jest-environment node */
const fs = require('node:fs')
const os = require('node:os')
const path = require('node:path')
const Database = require('better-sqlite3')
const { rebuild, danglingUserRefs } = require('../rebuild-large')

const DB_DIR = path.join(__dirname, '..', '..')
// Read through copies: opening RCO2.sqlite (WAL mode) leaves -shm files in db/
const copies = fs.mkdtempSync(path.join(os.tmpdir(), 'rco-large-db-'))
const copyOf = (name) => {
  const file = path.join(copies, name)
  fs.copyFileSync(path.join(DB_DIR, name), file)
  return file
}
const MAIN_DB = copyOf('RCO2.sqlite')
const LARGE_DB = copyOf('RCO2-large.sqlite')
afterAll(() => fs.rmSync(copies, { recursive: true, force: true }))

const withDb = (file, fn, options = { readonly: true }) => {
  const db = new Database(file, options)
  try {
    return fn(db)
  } finally {
    db.close()
  }
}

// Tables, columns, indexes, triggers and views, as SQLite stores them
const schema = (file) =>
  withDb(file, (db) =>
    db
      .prepare(
        'SELECT type, name, tbl_name, sql FROM sqlite_master ORDER BY type, name'
      )
      .all()
  )

describe('RCO2-large.sqlite', () => {
  // Rebuild it with db/Scripts/rebuild-large.js when RCO2.sqlite changes
  it('has the same schema as RCO2.sqlite', () => {
    expect(schema(LARGE_DB)).toEqual(schema(MAIN_DB))
  })

  it('has no user references without a user', () => {
    expect(withDb(LARGE_DB, danglingUserRefs)).toEqual([])
  })

  it('has the large data set', () => {
    const count = withDb(LARGE_DB, (db) =>
      db.prepare('SELECT COUNT(*) FROM item').pluck().get()
    )
    expect(count).toBeGreaterThan(100000)
  })
})

describe('rebuild-large.js', () => {
  let dir
  beforeEach(() => {
    dir = fs.mkdtempSync(path.join(os.tmpdir(), 'rco-rebuild-'))
  })
  afterEach(() => fs.rmSync(dir, { recursive: true, force: true }))

  // A small database shaped like the old large one: legacy `user` table, no
  // soul auth tables, configData.reportPrevix, user ids above RCO2's
  const legacyCopy = () => {
    const file = path.join(dir, 'legacy.sqlite')
    fs.copyFileSync(MAIN_DB, file)
    withDb(
      file,
      (db) => {
        db.pragma('foreign_keys = OFF')
        db.exec(`
          DROP TRIGGER users_insert_not_superuser;
          DROP VIEW loanUsers; DROP VIEW richItem;
          DROP TABLE _users_roles; DROP TABLE _roles_permissions;
          DROP TABLE _roles; DROP TABLE _revoked_refresh_tokens;
          DROP TABLE _users;
          CREATE TABLE "user" (id INTEGER PRIMARY KEY, name TEXT NOT NULL,
            password TEXT NOT NULL, staffNumber TEXT NOT NULL);
          INSERT INTO "user" VALUES (500, 'Legacy', 'x', 'S-500');
          ALTER TABLE configData RENAME COLUMN reportPrefix TO reportPrevix;
          UPDATE item SET createdBy = 500, loanedTo = 500 WHERE id = 1;
          UPDATE audit SET resource = 'user', dataId = 500
            WHERE id = (SELECT MIN(id) FROM audit);
        `)
      },
      {}
    )
    return file
  }

  it('brings a legacy database onto the current schema', () => {
    const target = path.join(dir, 'large.sqlite')
    rebuild({ source: legacyCopy(), target, log: () => {} })

    expect(schema(target)).toEqual(schema(MAIN_DB))
    withDb(target, (db) => {
      expect(danglingUserRefs(db)).toEqual([])
      expect(
        db.prepare('SELECT reportPrefix FROM configData').pluck().get()
      ).toBeTruthy()
      const userIds = db.prepare('SELECT id FROM _users').pluck().all()
      const item = db
        .prepare('SELECT createdBy, loanedTo FROM item WHERE id = 1')
        .get()
      expect(userIds).toContain(item.createdBy)
      expect(item.loanedTo).toBe(item.createdBy)
      const audit = db
        .prepare('SELECT resource, dataId FROM audit ORDER BY id LIMIT 1')
        .get()
      expect(audit.resource).toBe('_users')
      expect(userIds).toContain(audit.dataId)
    })
  })

  it('keeps the data when run again on its own output', () => {
    const once = path.join(dir, 'once.sqlite')
    rebuild({ source: legacyCopy(), target: once, log: () => {} })
    const count = (file) =>
      withDb(file, (db) =>
        db.prepare('SELECT COUNT(*) FROM item').pluck().get()
      )
    const before = count(once)
    rebuild({ source: once, target: once, log: () => {} })
    expect(count(once)).toBe(before)
    expect(schema(once)).toEqual(schema(MAIN_DB))
  })

  it('leaves no files behind in the database folder', () => {
    const target = path.join(dir, 'large.sqlite')
    rebuild({ source: legacyCopy(), target, log: () => {} })
    expect(fs.readdirSync(dir).sort()).toEqual([
      'large.sqlite',
      'legacy.sqlite'
    ])
  })
})
