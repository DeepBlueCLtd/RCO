import { lexer, type Token, type Tokens } from 'marked'
import MiniSearch from 'minisearch'

export const GUIDE_PATH = '/user-guide'
const INDEX = 'index'

export interface GuidePage {
  /** The file's name without .md */
  name: string
  title: string
  tokens: Token[]
}

/** What a search finds: a heading, and the text up to the next one. */
export interface GuideSection {
  id: string
  page: string
  pageTitle: string
  /** The heading's id, or '' for the start of the page. */
  slug: string
  title: string
  text: string
}

export interface Guide {
  /** In reading order: the index, then the order of its links. */
  pages: GuidePage[]
  sections: GuideSection[]
}

export interface SnippetPart {
  text: string
  match: boolean
}

export interface GuideResult {
  section: GuideSection
  snippet: SnippetPart[]
}

/** The same heading ids as VitePress gives, so that links work in both. */
export const slugify = (heading: string): string =>
  heading
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '')

export const guidePath = (page: string, slug = ''): string => {
  if (slug !== '') return `${GUIDE_PATH}/${page}/${slug}`
  return page === INDEX ? GUIDE_PATH : `${GUIDE_PATH}/${page}`
}

/** Where a link in the guide goes, such as `lists.md#addresses`. */
export const linkPath = (href: string, currentPage: string): string => {
  const [file, slug] = href.split('#')
  return guidePath(file === '' ? currentPage : file.replace(/\.md$/, ''), slug)
}

const tableCells = (table: Tokens.Table): Tokens.TableCell[] => [
  ...table.header,
  ...table.rows.flat()
]

/** The text that a reader sees, without Markdown or pictures. */
export const plainText = (tokens: Token[]): string =>
  tokens
    .map((token) => {
      switch (token.type) {
        case 'image':
          return ''
        case 'br':
          return ' '
        case 'table':
          return tableCells(token as Tokens.Table)
            .map((cell) => plainText(cell.tokens))
            .join(' · ')
        case 'list':
          return (token as Tokens.List).items
            .map((item) => plainText(item.tokens))
            .join(' ')
        case 'paragraph':
        case 'blockquote':
          return `${plainText(token.tokens ?? [])} `
        default:
          return 'tokens' in token && token.tokens !== undefined
            ? plainText(token.tokens)
            : 'text' in token
            ? String(token.text)
            : ' '
      }
    })
    .join('')
    .replace(/\s+/g, ' ')

const isHeading = (token: Token): token is Tokens.Heading =>
  token.type === 'heading'

const splitSections = ({ name, title, tokens }: GuidePage): GuideSection[] => {
  const parts: Array<{ slug: string; title: string; tokens: Token[] }> = []
  for (const token of tokens) {
    if (isHeading(token)) {
      const heading = plainText(token.tokens)
      const slug = token.depth === 1 ? '' : slugify(heading)
      parts.push({ slug, title: heading, tokens: [] })
    } else parts.at(-1)?.tokens.push(token)
  }
  return parts.map((part) => ({
    id: `${name}#${part.slug}`,
    page: name,
    pageTitle: title,
    slug: part.slug,
    title: part.title,
    text: plainText(part.tokens).trim()
  }))
}

const linksIn = (tokens: Token[]): string[] =>
  tokens.flatMap((token) => {
    if (token.type === 'link') return [(token as Tokens.Link).href]
    if (token.type === 'table') {
      return tableCells(token as Tokens.Table).flatMap((cell) =>
        linksIn(cell.tokens)
      )
    }
    if (token.type === 'list') {
      return (token as Tokens.List).items.flatMap((item) =>
        linksIn(item.tokens)
      )
    }
    return 'tokens' in token ? linksIn(token.tokens ?? []) : []
  })

/** Read the guide from its files: name, such as `users.md`, to Markdown. */
export const parseGuide = (files: Record<string, string>): Guide => {
  const found = Object.entries(files).map(([file, markdown]): GuidePage => {
    const tokens = lexer(markdown)
    const heading = tokens.find(isHeading)
    const name = file.replace(/\.md$/, '')
    return {
      name,
      title: heading !== undefined ? plainText(heading.tokens) : name,
      tokens
    }
  })
  const index = found.find(({ name }) => name === INDEX)
  const order = [
    INDEX,
    ...linksIn(index?.tokens ?? []).map((href) =>
      href.replace(/\.md(#.*)?$/, '')
    )
  ]
  // a page that the index doesn't link to comes last
  const position = ({ name }: GuidePage): number =>
    order.includes(name) ? order.indexOf(name) : order.length
  const pages = found.sort((a, b) => position(a) - position(b))
  return { pages, sections: pages.flatMap(splitSections) }
}

const SNIPPET_BEFORE = 60
const SNIPPET_LENGTH = 200

/** The part of a text around the longest word found, with matches marked. */
export const makeSnippet = (text: string, words: string[]): SnippetPart[] => {
  const byLength = [...words]
    .sort((a, b) => b.length - a.length)
    .map((word) => word.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'))
  const first = byLength
    .map((word) => text.search(new RegExp(`\\b${word}\\b`, 'i')))
    .find((position) => position >= 0)
  // start and end between words
  let start = Math.max(0, (first ?? 0) - SNIPPET_BEFORE)
  if (start > 0) start = text.indexOf(' ', start) + 1
  let end = start + SNIPPET_LENGTH
  end = end < text.length ? text.lastIndexOf(' ', end) : text.length
  const shown = `${start > 0 ? '… ' : ''}${text.slice(start, end)}${
    end < text.length ? ' …' : ''
  }`
  if (byLength.length === 0) return [{ text: shown, match: false }]
  // split on a group: every second part is a match
  return shown
    .split(new RegExp(`\\b(${byLength.join('|')})\\b`, 'gi'))
    .map((part, index) => ({ text: part, match: index % 2 === 1 }))
    .filter((part) => part.text !== '')
}

/** Full-text search of the guide, best match first. */
export const createSearch = (
  sections: GuideSection[]
): ((query: string) => GuideResult[]) => {
  const index = new MiniSearch<GuideSection>({
    fields: ['title', 'pageTitle', 'text'],
    searchOptions: {
      boost: { title: 3, pageTitle: 2 },
      prefix: true,
      // forgive a slip in a longer word
      fuzzy: (term) => (term.length > 4 ? 0.2 : false)
    }
  })
  index.addAll(sections)
  const byId = new Map(sections.map((section) => [section.id, section]))

  return (query) => {
    const everyWord = index.search(query, { combineWith: 'AND' })
    const found = everyWord.length > 0 ? everyWord : index.search(query)
    return found.flatMap(({ id, terms }) => {
      const section = byId.get(id)
      return section === undefined
        ? []
        : [{ section, snippet: makeSnippet(section.text, terms) }]
    })
  }
}
