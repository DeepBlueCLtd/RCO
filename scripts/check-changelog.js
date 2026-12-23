// Fails unless CHANGELOG.md has a heading for the version being released:
//   node scripts/check-changelog.js v1.3.0
const fs = require('node:fs')
const path = require('node:path')

const version = (process.argv[2] ?? '').replace(/^v/, '')
const changelog = fs.readFileSync(
  path.join(__dirname, '../CHANGELOG.md'),
  'utf8'
)
const versions = changelog
  .split(/\r?\n/)
  .filter((line) => line.startsWith('## '))
  .map((line) => line.split(' ')[1])

if (version === '' || !versions.includes(version)) {
  console.error(
    `CHANGELOG.md has no "## ${version}" heading. See docs/maintaining/releases.md`
  )
  process.exit(1)
}
