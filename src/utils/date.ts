export const isSameDate = (date1: Date, date2: Date): boolean =>
  new Date(date1).toISOString() === new Date(date2).toISOString()

/** The date of a stored timestamp, as the rest of VAL shows it: 13/12/2026 */
export const formatDate = (date: string): string =>
  new Date(date).toLocaleDateString()
