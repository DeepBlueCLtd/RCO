const addOne = (digits: string): string =>
  String(BigInt(digits) + BigInt(1)).padStart(digits.length, '0')

const isYear = (digits: string): boolean => /^(19|20)\d\d$/.test(digits)

/**
 * The next serial or sheet number, for a clone of an item: adds one to the
 * first number that isn't a year, and keeps its leading zeros.
 */
export const incrementSerial = (serial: string): string => {
  // a number followed by a year is a serial, even if it looks like a year
  const beforeYear = /^(\D*)(\d+)(\/(?:19|20)\d\d)$/.exec(serial)
  if (beforeYear !== null) {
    const [, prefix, digits, year] = beforeYear
    return prefix + addOne(digits) + year
  }
  // as is a number on its own
  if (/^\d+$/.test(serial)) return addOne(serial)

  let done = false
  return serial.replace(/\d+/g, (digits) => {
    if (done || isYear(digits)) return digits
    done = true
    return addOne(digits)
  })
}
