// "3 triệu", "500k" and "3tr5" say an amount without writing it out, so they cannot be compared.
const SHORT_AMOUNT = /(?<!\p{L})(trăm|nghìn|ngàn|triệu|tỷ|tỉ|k|tr)(?!\p{L})/iu

const numbersIn = (text: string) => (text.match(/\d+(?:[.,]\d+)*/g) ?? []).map((n) => n.replace(/[.,]/g, ''))

/** True when the text holds a number that none of the sources has. */
export function hasUnknownNumber(text: string, sources: string[]): boolean {
  if (SHORT_AMOUNT.test(text.normalize('NFC'))) return true
  const known = new Set(sources.flatMap(numbersIn))
  return numbersIn(text).some((n) => !known.has(n))
}
