/** @jest-environment node */
const fs = require('node:fs')
const os = require('node:os')
const path = require('node:path')
const crypto = require('node:crypto')
const bcrypt = require('bcryptjs')
const Database = require('better-sqlite3')
const {
  DEFAULT_DEMO_PASSWORD,
  DEMO_REPORT_PREFIX,
  demoPassword,
  prepareDemo,
  randomTokenSecret
} = require('../demo')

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

  const passwordsOf = (main, users) => {
    const db = new Database(main, { readonly: true })
    try {
      return users.map((username) =>
        db
          .prepare(
            `SELECT u.hashed_password, u.is_superuser, ur.role_id FROM _users u
             JOIN _users_roles ur ON ur.user_id = u.id WHERE u.username = ?`
          )
          .get(username)
      )
    } finally {
      db.close()
    }
  }

  it('seeds the demo logins with the short default password', () => {
    const { paths, password, users } = prepareDemo({
      sourceDir: source,
      targetDir: target,
      Database
    })
    expect(users).toEqual(['demo', 'demo-user', 'demo-viewer'])
    expect(password).toBe('demo')
    passwordsOf(paths.main, users).forEach((row) => {
      expect(bcrypt.compareSync('demo', row.hashed_password)).toBe(true)
      expect(row.is_superuser).toBe(0)
    })
  })

  it('seeds the password it is given', () => {
    const { paths, password, users } = prepareDemo({
      sourceDir: source,
      targetDir: target,
      Database,
      password: 'other-pass'
    })
    expect(password).toBe('other-pass')
    passwordsOf(paths.main, users).forEach((row) => {
      expect(bcrypt.compareSync('other-pass', row.hashed_password)).toBe(true)
      expect(bcrypt.compareSync('demo', row.hashed_password)).toBe(false)
    })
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
    const check = new Database(second.paths.main, { readonly: true })
    expect(
      check.prepare('SELECT projectName FROM configData').get().projectName
    ).not.toBe('changed')
    check.close()
  })
})

describe('demoPassword', () => {
  it('is `demo` by default', () => {
    expect(DEFAULT_DEMO_PASSWORD).toBe('demo')
    expect(demoPassword({})).toBe('demo')
    expect(demoPassword({ RCO_DEMO_PASSWORD: '  ' })).toBe('demo')
  })

  it('can be set with RCO_DEMO_PASSWORD', () => {
    expect(demoPassword({ RCO_DEMO_PASSWORD: 'secret-1' })).toBe('secret-1')
  })
})

describe('randomTokenSecret', () => {
  it('differs at each call and is long enough', () => {
    expect(randomTokenSecret()).not.toBe(randomTokenSecret())
    expect(randomTokenSecret().length).toBeGreaterThanOrEqual(32)
  })
})
