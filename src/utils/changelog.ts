/** `line` is the line of the file the block starts on, from 1. */
export type ChangelogBlock = { line: number } & (
  | { type: 'title' | 'version' | 'group' | 'text'; text: string }
  | { type: 'list'; items: string[] }
)

const HEADINGS = { '# ': 'title', '## ': 'version', '### ': 'group' } as const

/**
 * Read CHANGELOG.md for the What's new page. It understands only what that
 * file uses: headings, paragraphs, and lists whose lines may wrap.
 */
export const parseChangelog = (source: string): ChangelogBlock[] => {
  const blocks: ChangelogBlock[] = []
  // whether the next line continues the last block
  let open = false
  for (const [index, content] of source.split(/\r?\n/).entries()) {
    const line = index + 1
    const text = content.trim()
    const last = blocks.at(-1)
    const heading = Object.entries(HEADINGS).find(([mark]) =>
      content.startsWith(mark)
    )
    if (text === '') {
      open = false
    } else if (heading !== undefined) {
      blocks.push({
        line,
        type: heading[1],
        text: text.slice(heading[0].length)
      })
      open = false
    } else if (text.startsWith('- ')) {
      const item = text.slice(2)
      if (last?.type === 'list') last.items.push(item)
      else blocks.push({ line, type: 'list', items: [item] })
      open = true
    } else if (open && last?.type === 'list') {
      last.items.push(`${last.items.pop() ?? ''} ${text}`)
    } else if (open && last?.type === 'text') {
      last.text += ` ${text}`
    } else {
      blocks.push({ line, type: 'text', text })
      open = true
    }
  }
  return blocks
}
