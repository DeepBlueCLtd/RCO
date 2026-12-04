/** @jest-environment node */
const fs = require('node:fs')
const os = require('node:os')
const path = require('node:path')
const crypto = require('node:crypto')
const bcrypt = require('bcryptjs')
const Database = require('better-sqlite3')
const {
  DEMO_REPORT_PREFIX,
  prepareDemo,
  randomPassword,
  randomTokenSecret
} = require('../demo')
const { DEMO_PASSWORD } = { DEMO_PASSWORD: 'Demo-Vault-2468!' }

const REPO_DB = path.join(__dirname, '..', '..', '..', 'db')
const sha = (file) =>
  crypto.createHash('sha256').update(fs.readFileSync(file)).digest('hex')

describe('prepareDemo', () => {
  let source
  let target

  beforeEach(() => {
    const root = fs.mkdtempSync(path.join(os.tmpdir(), 'rco-demo-'))
    source = path.join(root, 'demo-db')
    target = path.join(root, 'run')
    fs.mkdirSync(source)
    for (const file of ['RCO2.sqlite', 'Security.sqlite']) {
      fs.copyFileSync(path.join(REPO_DB, file), path.join(source, file))
    }
  })

  afterEach(() => {
    fs.rmSync(path.dirname(source), { recursive: true, force: true })
  })

  it('works on a copy and leaves the shipped files untouched', () => {
    const before = sha(path.join(source, 'RCO2.sqlite'))
    const { paths } = prepareDemo({
      sourceDir: source,
      targetDir: target,
      Database
    })
    expect(paths.main).toBe(path.join(target, 'RCO2.sqlite'))
    expect(fs.existsSync(paths.security)).toBe(true)
    expect(sha(path.join(source, 'RCO2.sqlite'))).toBe(before)
  })

  it('seeds the demo logins with this run’s random password', () => {
    const { paths, password, users } = prepareDemo({
      sourceDir: source,
      targetDir: target,
      Database
    })
    expect(users).toEqual(['demo', 'demo-user', 'demo-viewer'])
    expect(password).not.toBe(DEMO_PASSWORD)
    const db = new Database(paths.main, { readonly: true })
    try {
      for (const username of users) {
        const row = db
          .prepare(
            `SELECT u.hashed_password, u.is_superuser, ur.role_id FROM _users u
             JOIN _users_roles ur ON ur.user_id = u.id WHERE u.username = ?`
          )
          .get(username)
        expect(bcrypt.compareSync(password, row.hashed_password)).toBe(true)
        expect(bcrypt.compareSync(DEMO_PASSWORD, row.hashed_password)).toBe(
          false
        )
        expect(row.is_superuser).toBe(0)
      }
    } finally {
      db.close()
    }
  })

  it('marks reports with the DEMO- prefix', () => {
    const { paths } = prepareDemo({
      sourceDir: source,
      targetDir: target,
      Database
    })
    const db = new Database(paths.main, { readonly: true })
    try {
      const prefixes = db.prepare('SELECT reportPrefix FROM configData').all()
      expect(prefixes.length).toBeGreaterThan(0)
      prefixes.forEach((row) =>
        expect(row.reportPrefix).toBe(DEMO_REPORT_PREFIX)
      )
    } finally {
      db.close()
    }
  })

  it('starts from a fresh copy each time', () => {
    const first = prepareDemo({
      sourceDir: source,
      targetDir: target,
      Database
    })
    const db = new Database(first.paths.main)
    db.prepare("UPDATE configData SET projectName = 'changed'").run()
    db.close()
    const second = prepareDemo({
      sourceDir: source,
      targetDir: target,
      Database
    })
    expect(second.password).not.toBe(first.password)
    const check = new Database(second.paths.main, { readonly: true })
    expect(
      check.prepare('SELECT projectName FROM configData').get().projectName
    ).not.toBe('changed')
    check.close()
  })
})

describe('random values', () => {
  it('differ at each call and are long enough', () => {
    expect(randomPassword()).not.toBe(randomPassword())
    expect(randomPassword().length).toBeGreaterThanOrEqual(20)
    expect(randomTokenSecret().length).toBeGreaterThanOrEqual(32)
  })
})
