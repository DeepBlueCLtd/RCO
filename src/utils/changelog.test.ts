import fs from 'node:fs'
import path from 'node:path'
import { parseChangelog } from './changelog'

const changelog = fs.readFileSync(
  path.join(__dirname, '../../CHANGELOG.md'),
  'utf8'
)

describe('parseChangelog', () => {
  it('reads headings, paragraphs and lists, joining wrapped lines', () => {
    const source = `# Title

A paragraph
on two lines.

## 1.0.0

### New

- One
- Two, which
  wraps

After.
`
    expect(parseChangelog(source)).toEqual([
      { line: 1, type: 'title', text: 'Title' },
      { line: 3, type: 'text', text: 'A paragraph on two lines.' },
      { line: 6, type: 'version', text: '1.0.0' },
      { line: 8, type: 'group', text: 'New' },
      { line: 10, type: 'list', items: ['One', 'Two, which wraps'] },
      { line: 14, type: 'text', text: 'After.' }
    ])
  })
})

describe('CHANGELOG.md', () => {
  it('has a title and versions', () => {
    const blocks = parseChangelog(changelog)
    expect(blocks[0].type).toBe('title')
    expect(blocks.filter(({ type }) => type === 'version')).not.toHaveLength(0)
  })

  it('has no links: clients have no internet access', () => {
    expect(changelog).not.toMatch(/https?:|www\.|\]\(/i)
  })

  it('uses no Markdown that the page would show as it is', () => {
    expect(changelog).not.toMatch(/[`*|<]|^#{4}|^[ \t]+-|^\d+\. /m)
  })
})
