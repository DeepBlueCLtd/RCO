interface SentItemIds {
  ids: number[]
  /** what the audit log says about the dispatch */
  log: 'complete' | 'partial' | 'empty'
}

/**
 * Works out which items a dispatch was sent with.
 *
 * `partial` means that an item still names the dispatch but has no entry, as
 * after a dispatch of more than 25 items before v1.0.2 (issue 1137). If such an
 * item has come back, nothing shows that it is missing.
 *
 * @param logged - items with a SENT entry for the dispatch
 * @param away - items that still name the dispatch
 */
export const findSentItems = (
  logged: Array<number | null>,
  away: number[]
): SentItemIds => {
  const inLog = new Set(logged.filter((id): id is number => id !== null))
  const ids = [...new Set([...inLog, ...away])]
  if (inLog.size === 0) return { ids, log: 'empty' }
  return { ids, log: ids.length > inLog.size ? 'partial' : 'complete' }
}
