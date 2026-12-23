import { parseGuide } from './guide'

// docs/user-guide/ is built into the app: clients have no internet access.
// The build finds the files, so a new page or picture needs no change here.
const files = import.meta.glob<string>('../../docs/user-guide/*.md', {
  query: '?raw',
  import: 'default',
  eager: true
})
const pictures = import.meta.glob<string>(
  '../../docs/user-guide/images/*.png',
  { query: '?url', import: 'default', eager: true }
)

const byName = (paths: Record<string, string>): Record<string, string> =>
  Object.fromEntries(
    Object.entries(paths).map(([path, value]) => [
      path.slice(path.lastIndexOf('/') + 1),
      value
    ])
  )

export const guide = parseGuide(byName(files))

/** The addresses of the pictures, by file name. */
export const images = byName(pictures)
