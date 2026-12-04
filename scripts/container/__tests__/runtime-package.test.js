/** @jest-environment node */
const { RUNTIME_PACKAGES, runtimePackage } = require('../runtime-package')
const root = require('../../../package.json')

describe('runtime-package', () => {
  it('takes the server packages at the root package.json ranges', () => {
    const pkg = runtimePackage()
    expect(Object.keys(pkg.dependencies)).toEqual(RUNTIME_PACKAGES)
    for (const name of RUNTIME_PACKAGES) {
      expect(pkg.dependencies[name]).toBe(root.dependencies[name])
    }
    expect(pkg.engines).toEqual(root.engines)
  })

  it('fails if a runtime package leaves package.json', () => {
    expect(() => runtimePackage({ dependencies: {} })).toThrow(/soul-cli/)
  })

  it('covers every package the server code requires', () => {
    const fs = require('node:fs')
    const path = require('node:path')
    const repo = path.join(__dirname, '..', '..', '..')
    const files = [
      ...['_extensions', '_devExtensions'].flatMap((dir) =>
        fs
          .readdirSync(path.join(repo, dir))
          .filter((f) => f.endsWith('.js'))
          .map((f) => path.join(repo, dir, f))
      ),
      path.join(repo, 'scripts', 'container-start.js'),
      path.join(repo, 'scripts', 'container', 'startup.js'),
      path.join(repo, 'scripts', 'container', 'demo.js'),
      path.join(repo, 'db', 'Scripts', 'check-db.js'),
      path.join(repo, 'db', 'Scripts', 'migrate.js')
    ]
    const required = new Set()
    for (const file of files) {
      const source = fs.readFileSync(file, 'utf8')
      for (const [, name] of source.matchAll(/require\('([^'.][^']*)'\)/g)) {
        if (!name.startsWith('node:')) required.add(name.split('/')[0])
      }
    }
    const builtins = require('node:module').builtinModules
    const external = [...required].filter((n) => !builtins.includes(n))
    expect(RUNTIME_PACKAGES).toEqual(expect.arrayContaining(external))
  })
})
