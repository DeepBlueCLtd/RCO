/**
 * Builds soul-cli's `_filters` query value from a react-admin filter object
 * whose keys already carry soul operators (e.g. `createdAt__gte`).
 *
 * soul splits the value on commas (except inside `[...]`), then each part on
 * its first colon: `name:Big Box,id__lte:50,id:[1,2,3],loanedTo__null:`.
 * Values keep their spaces. (The previous builder
 * stripped every space, quote and brace from the JSON, so a value such as
 * "Big Box" was sent as "BigBox" and never matched.) Text that soul would
 * read as syntax is wrapped in double quotes: `remarks:"a, b"`.
 */
export const toSoulFilters = (filter: unknown): string =>
  Object.entries((filter ?? {}) as Record<string, unknown>)
    // as JSON.stringify did: undefined means "no filter"
    .filter(([, value]) => value !== undefined)
    .map(([key, value]) => `${key}:${formatValue(value)}`)
    .join(',')

const formatValue = (value: unknown): string => {
  if (Array.isArray(value)) return `[${value.map(quoteIfNeeded).join(',')}]`
  if (value === null) return ''
  if (typeof value === 'object') return quoteIfNeeded(JSON.stringify(value))
  return quoteIfNeeded(value)
}

// soul ends a value at a comma (or, in a list, at `]`), and reads a leading
// `[` or `"` as a list or a quoted value. Inside quotes, `"` is doubled.
const quoteIfNeeded = (value: unknown): string => {
  const text = String(value)
  return /^["[]|[,\]]/.test(text) ? `"${text.replace(/"/g, '""')}"` : text
}

/**
 * The item list shows a reference with its vault's first letter in front
 * (`V12/2022/1`), but only `12/2022/1` is stored. Drop that letter, so a
 * reference can be searched for as it is displayed.
 */
export const toItemSearch = (search: string): string =>
  search.trim().replace(/^[a-z](?=([a-z]\/)?\d+\/\d[\d/]*$)/i, '')
