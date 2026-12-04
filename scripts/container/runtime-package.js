// Write the package.json of the container image's runtime: only the packages
// the server needs (soul and the auth extensions), at the ranges of the root
// package.json, so that yarn takes their exact versions from yarn.lock.
//
//   node scripts/container/runtime-package.js > /runtime/package.json
const pkg = require('../../package.json')

const RUNTIME_PACKAGES = [
  'soul-cli',
  'better-sqlite3',
  'express',
  'bcryptjs',
  'jsonwebtoken',
  'luxon',
  'yup'
]

const runtimePackage = (root = pkg) => {
  const dependencies = {}
  for (const name of RUNTIME_PACKAGES) {
    const range = root.dependencies[name]
    if (!range) throw new Error(`${name} is not a dependency in package.json`)
    dependencies[name] = range
  }
  return {
    name: 'rco-runtime',
    version: root.version,
    private: true,
    engines: root.engines,
    dependencies
  }
}

if (require.main === module) {
  process.stdout.write(`${JSON.stringify(runtimePackage(), null, 2)}\n`)
}

module.exports = { RUNTIME_PACKAGES, runtimePackage }
