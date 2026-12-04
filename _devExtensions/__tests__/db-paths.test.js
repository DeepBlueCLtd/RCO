/** @jest-environment node */
const path = require('node:path')
const {
  dbLocationConfigured,
  resolveDbPaths,
  mainDbPath,
  securityDbPath
} = require('../db-paths')

describe('db-paths', () => {
  const cwd = '/srv/rco'

  it('defaults to ./db/ of the working directory', () => {
    expect(resolveDbPaths({}, cwd)).toEqual({
      dir: '/srv/rco/db',
      main: '/srv/rco/db/RCO2.sqlite',
      security: '/srv/rco/db/Security.sqlite'
    })
  })

  it('takes a directory from RCO_DB_DIR', () => {
    expect(resolveDbPaths({ RCO_DB_DIR: '/data' }, cwd)).toEqual({
      dir: '/data',
      main: '/data/RCO2.sqlite',
      security: '/data/Security.sqlite'
    })
  })

  it('resolves a relative RCO_DB_DIR against the working directory', () => {
    expect(resolveDbPaths({ RCO_DB_DIR: 'data' }, cwd).main).toBe(
      '/srv/rco/data/RCO2.sqlite'
    )
  })

  it('takes explicit files from RCO_DB and RCO_SECURITY_DB', () => {
    expect(
      resolveDbPaths(
        { RCO_DB: '/a/main.db', RCO_SECURITY_DB: '/b/sec.db' },
        cwd
      )
    ).toEqual({ main: '/a/main.db', security: '/b/sec.db' })
  })

  it.each([
    [{ RCO_DB: '/a/main.db' }, /together/],
    [{ RCO_SECURITY_DB: '/b/sec.db' }, /together/],
    [
      { RCO_DB_DIR: '/data', RCO_DB: '/a/main.db', RCO_SECURITY_DB: '/b' },
      /not both/
    ]
  ])('refuses inconsistent settings %j', (env, message) => {
    expect(() => resolveDbPaths(env, cwd)).toThrow(message)
  })

  it('treats blank values as unset', () => {
    expect(dbLocationConfigured({ RCO_DB_DIR: '  ' })).toBe(false)
    expect(resolveDbPaths({ RCO_DB_DIR: '' }, cwd).dir).toBe('/srv/rco/db')
  })

  it.each(['RCO_DB_DIR', 'RCO_DB', 'RCO_SECURITY_DB'])(
    'reports %s as configured',
    (name) => {
      expect(dbLocationConfigured({ [name]: '/x' })).toBe(true)
    }
  )

  it('reads the environment and working directory at each call', () => {
    const saved = process.env.RCO_DB_DIR
    try {
      delete process.env.RCO_DB_DIR
      jest.spyOn(process, 'cwd').mockReturnValue('/one')
      expect(mainDbPath()).toBe(path.join('/one', 'db', 'RCO2.sqlite'))
      process.env.RCO_DB_DIR = '/two'
      expect(securityDbPath()).toBe('/two/Security.sqlite')
    } finally {
      jest.restoreAllMocks()
      if (saved === undefined) delete process.env.RCO_DB_DIR
      else process.env.RCO_DB_DIR = saved
    }
  })
})
