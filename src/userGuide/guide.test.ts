import fs from 'node:fs'
import path from 'node:path'
import { type Token, walkTokens } from 'marked'
import {
  createSearch,
  guidePath,
  linkPath,
  makeSnippet,
  parseGuide
} from './guide'

const FOLDER = path.join(__dirname, '../../docs/user-guide')
const files = Object.fromEntries(
  fs
    .readdirSync(FOLDER)
    .filter((name) => name.endsWith('.md'))
    .map((name) => [name, fs.readFileSync(path.join(FOLDER, name), 'utf8')])
)
const guide = parseGuide(files)

const tokensOf = (type: string): Array<{ page: string; token: Token }> => {
  const found: Array<{ page: string; token: Token }> = []
  for (const { name, tokens } of guide.pages) {
    void walkTokens(tokens, (token) => {
      if (token.type === type) found.push({ page: name, token })
    })
  }
  return found
}

describe('parseGuide', () => {
  it('puts pages in the order of the links on the index', () => {
    const { pages } = parseGuide({
      'a.md': '# A',
      'b.md': '# B',
      'index.md': '# Start\n\n[B](b.md#x), then [A](a.md)',
      'extra.md': '# Extra'
    })
    expect(pages.map(({ title }) => title)).toEqual([
      'Start',
      'B',
      'A',
      'Extra'
    ])
  })

  it('splits pages at headings, and keeps only the text', () => {
    const { sections } = parseGuide({
      'index.md':
        '# Start\n\nSome **bold** text\nwraps.\n\n## Who & why?\n\n1. One\n2. [Two](a.md)\n\n![A picture](images/a.png)\n\n| A | B |\n| - | - |\n| `c` | d |'
    })
    expect(sections).toEqual([
      {
        id: 'index#',
        page: 'index',
        pageTitle: 'Start',
        slug: '',
        title: 'Start',
        text: 'Some bold text wraps.'
      },
      {
        id: 'index#who-why',
        page: 'index',
        pageTitle: 'Start',
        slug: 'who-why',
        title: 'Who & why?',
        text: 'One Two A · B · c · d'
      }
    ])
  })
})

describe('linkPath', () => {
  it.each([
    ['lists.md#addresses', '/user-guide/lists/addresses'],
    ['lists.md', '/user-guide/lists'],
    ['#here', '/user-guide/users/here'],
    ['index.md', '/user-guide']
  ])('turns %s into %s', (href, expected) => {
    expect(linkPath(href, 'users')).toBe(expected)
  })
})

describe('makeSnippet', () => {
  it('marks matches, and cuts long text between words', () => {
    const text = `${'before '.repeat(20)}a Hastener here ${'after '.repeat(50)}`
    const snippet = makeSnippet(text, ['a', 'hastener'])
    expect(snippet.filter(({ match }) => match).map((p) => p.text)).toEqual([
      'a',
      'Hastener'
    ])
    const shown = snippet.map((p) => p.text).join('')
    expect(shown).toMatch(/^… before .* after …$/)
    expect(shown.length).toBeLessThan(210)
  })
})

describe('search', () => {
  const search = createSearch(guide.sections)
  const first = (query: string): string | undefined =>
    search(query)[0]?.section.id

  it.each([
    ['hastener', 'sending-items#chase-a-receipt'],
    ['reset password', 'users#reset-a-password'],
    ['hasterner', 'sending-items#chase-a-receipt'],
    ['clon', 'receiving-items#'],
    [
      'sent too early',
      'putting-things-right#a-dispatch-was-marked-as-sent-too-early'
    ]
  ])('finds "%s"', (query, expected) => {
    expect(first(query)?.startsWith(expected)).toBe(true)
  })

  it('finds something when no section has every word', () => {
    expect(search('hastener zebra')).not.toHaveLength(0)
  })

  it('finds nothing for a word that is not there', () => {
    expect(search('zebra')).toEqual([])
  })
})

// The guide is read inside the app, on networks with no internet access
describe('docs/user-guide', () => {
  it('is linked from its index, every page', () => {
    const linked = tokensOf('link')
      .filter(({ page }) => page === 'index')
      .map(({ token }) => linkPath((token as { href: string }).href, 'index'))
    for (const { name } of guide.pages.slice(1)) {
      expect(linked).toContain(guidePath(name))
    }
  })

  it('links only to its own pages and headings', () => {
    const targets = guide.sections.map(({ page, slug }) =>
      guidePath(page, slug)
    )
    const links = tokensOf('link').map(({ page, token }) =>
      linkPath((token as { href: string }).href, page)
    )
    expect(links.filter((link) => !targets.includes(link))).toEqual([])
  })

  it('has every picture that it shows, and shows every one it has', () => {
    const shown = tokensOf('image').map(({ token }) =>
      (token as { href: string }).href.replace('images/', '')
    )
    expect([...new Set(shown)].sort()).toEqual(
      fs.readdirSync(path.join(FOLDER, 'images')).sort()
    )
  })

  it('uses only the Markdown that the app can show', () => {
    const types = new Set<string>()
    for (const { tokens } of guide.pages) {
      void walkTokens(tokens, ({ type }) => {
        types.add(type)
      })
    }
    const understood =
      'space heading paragraph blockquote list list_item table strong em codespan link image text'
    expect(
      [...types].filter((t) => !understood.split(' ').includes(t))
    ).toEqual([])
  })
})
