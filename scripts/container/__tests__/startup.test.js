/** @jest-environment node */
const fs = require('node:fs')
const os = require('node:os')
const path = require('node:path')
const Database = require('better-sqlite3')
const {
  ConfigError,
  isMountPoint,
  resolveMode,
  checkTokenSecret,
  checkDatabases,
  checkInstance
} = require('../startup')

const REPO_DB = path.join(__dirname, '..', '..', '..', 'db')
const notMounted = () => false
const mounted = (dir) => dir === '/data'

describe('resolveMode', () => {
  it('uses the demo databases when nothing is configured', () => {
    expect(resolveMode({}, { mounted: notMounted })).toEqual({ mode: 'demo' })
  })

  it('serves RCO_DB_DIR in production mode', () => {
    expect(
      resolveMode({ RCO_DB_DIR: '/data' }, { mounted: notMounted })
    ).toEqual({
      mode: 'production',
      source: 'RCO_DB_DIR',
      paths: {
        dir: '/data',
        main: '/data/RCO2.sqlite',
        security: '/data/Security.sqlite'
      }
    })
  })

  it('serves RCO_DB and RCO_SECURITY_DB in production mode', () => {
    const result = resolveMode(
      { RCO_DB: '/x/a.sqlite', RCO_SECURITY_DB: '/x/b.sqlite' },
      { mounted: notMounted }
    )
    expect(result.mode).toBe('production')
    expect(result.paths).toEqual({
      main: '/x/a.sqlite',
      security: '/x/b.sqlite'
    })
  })

  it('never falls back to demo when a variable is set but incomplete', () => {
    expect(() =>
      resolveMode({ RCO_DB: '/x/a.sqlite' }, { mounted: notMounted })
    ).toThrow(ConfigError)
  })

  it('never falls back to demo when /data is mounted', () => {
    const result = resolveMode({}, { mounted })
    expect(result.mode).toBe('production')
    expect(result.paths.main).toBe('/data/RCO2.sqlite')
    expect(result.warning).toMatch(/RCO_DB_DIR is not set/)
  })

  it('warns only when the data directory is inferred', () => {
    const result = resolveMode({ RCO_DB_DIR: '/data' }, { mounted })
    expect(result.warning).toBeUndefined()
  })

  it.each(['1', 'true'])('RCO_REQUIRE_DATA=%s disables the demo', (value) => {
    expect(() =>
      resolveMode({ RCO_REQUIRE_DATA: value }, { mounted: notMounted })
    ).toThrow(/RCO_REQUIRE_DATA/)
  })

  it('RCO_REQUIRE_DATA=0 keeps the demo', () => {
    expect(
      resolveMode({ RCO_REQUIRE_DATA: '0' }, { mounted: notMounted }).mode
    ).toBe('demo')
  })
})

describe('checkTokenSecret', () => {
  it.each([undefined, ''])('refuses a missing secret (%j)', (secret) => {
    expect(() => checkTokenSecret(secret)).toThrow(/not set/)
  })

  it('refuses the value committed in .env', () => {
    const committed = fs
      .readFileSync(path.join(__dirname, '..', '..', '..', '.env'), 'utf8')
      .match(/^TOKEN_SECRET=(.*)$/m)[1]
      .trim()
    expect(() => checkTokenSecret(committed)).toThrow(/published/)
  })

  it('refuses the integration tests secret', () => {
    expect(() =>
      checkTokenSecret('integration-test-secret-not-for-production')
    ).toThrow(/published/)
  })

  it('refuses a short secret', () => {
    expect(() => checkTokenSecret('x'.repeat(31))).toThrow(/shorter than 32/)
  })

  it('accepts a long, unpublished secret', () => {
    expect(() => checkTokenSecret('x'.repeat(32))).not.toThrow()
  })
})

describe('checkInstance', () => {
  it.each([undefined, 'production', 'test', 'demo'])('accepts %j', (value) => {
    expect(() => checkInstance(value)).not.toThrow()
  })

  it('refuses an unknown instance', () => {
    expect(() => checkInstance('prod')).toThrow(ConfigError)
  })
})

describe('checkDatabases', () => {
  let dir
  const paths = () => ({
    dir,
    main: path.join(dir, 'RCO2.sqlite'),
    security: path.join(dir, 'Security.sqlite')
  })

  beforeEach(() => {
    dir = fs.mkdtempSync(path.join(os.tmpdir(), 'rco-check-'))
    for (const file of ['RCO2.sqlite', 'Security.sqlite']) {
      fs.copyFileSync(path.join(REPO_DB, file), path.join(dir, file))
    }
  })

  afterEach(() => {
    fs.chmodSync(dir, 0o700)
    fs.rmSync(dir, { recursive: true, force: true })
  })

  it('accepts the repository databases', () => {
    expect(() => checkDatabases(paths(), Database)).not.toThrow()
  })

  it('refuses a missing file', () => {
    fs.rmSync(paths().security)
    expect(() => checkDatabases(paths(), Database)).toThrow(
      /Security.sqlite not found/
    )
  })

  it('refuses a file that is not SQLite', () => {
    fs.writeFileSync(paths().main, 'not a database, just some text '.repeat(40))
    expect(() => checkDatabases(paths(), Database)).toThrow(ConfigError)
  })

  it('refuses the wrong database (missing RCO tables)', () => {
    fs.copyFileSync(paths().security, paths().main)
    expect(() => checkDatabases(paths(), Database)).toThrow(
      /missing table\(s\) _users/
    )
  })

  it('refuses the databases swapped round', () => {
    fs.copyFileSync(paths().main, path.join(dir, 'swap'))
    fs.copyFileSync(paths().security, paths().main)
    fs.copyFileSync(path.join(dir, 'swap'), paths().security)
    expect(() => checkDatabases(paths(), Database)).toThrow(ConfigError)
  })

  const asRoot = process.getuid && process.getuid() === 0
  ;(asRoot ? it.skip : it)('refuses a read-only file', () => {
    fs.chmodSync(paths().main, 0o400)
    expect(() => checkDatabases(paths(), Database)).toThrow(/writable/)
  })
  ;(asRoot ? it.skip : it)('refuses a read-only directory', () => {
    fs.chmodSync(dir, 0o500)
    expect(() => checkDatabases(paths(), Database)).toThrow(/writable/)
  })
})

describe('isMountPoint', () => {
  const mountinfo = [
    '22 1 0:21 / / rw,relatime - overlay overlay rw',
    '30 22 8:1 /srv/rco/data /data rw,relatime - xfs /dev/sda1 rw',
    '31 22 8:1 /x /with\\040space rw - xfs /dev/sda1 rw'
  ].join('\n')
  const readFile = () => mountinfo

  it('finds a mount point in mountinfo', () => {
    expect(isMountPoint('/data', { readFile })).toBe(true)
    expect(isMountPoint('/with space', { readFile })).toBe(true)
    expect(isMountPoint('/srv', { readFile })).toBe(false)
  })

  it('falls back to device numbers without mountinfo', () => {
    const readFile = () => {
      throw new Error('ENOENT')
    }
    const stat = (dir) => ({ dev: dir === '/data' ? 2 : 1 })
    expect(isMountPoint('/data', { readFile, stat })).toBe(true)
    expect(isMountPoint('/srv', { readFile, stat })).toBe(false)
  })

  it('is false for a missing directory', () => {
    const readFile = () => {
      throw new Error('ENOENT')
    }
    const stat = () => {
      throw new Error('ENOENT')
    }
    expect(isMountPoint('/data', { readFile, stat })).toBe(false)
  })
})
