import { randomInt } from 'node:crypto'

/** Without the characters that people confuse, such as 0 and O. Their number is prime, see below. */
const LETTERS = 'ACDEFHJKMNPQRTUVWXY3479'
const PREFIX = 'NT'
const LENGTH = 7

/**
 * The text a tenant writes in the transfer, such as NTK7M4QXR3. The last character depends on all others, so one
 * wrong character, or two that changed places, never gives the code of another bill.
 */
export function newCode(): string {
  const random = Array.from({ length: LENGTH }, () => LETTERS[randomInt(LETTERS.length)]).join('')
  return PREFIX + random + check(random)
}

/** Every code in the text of a transfer. Banks change the case and add spaces. */
export function findCodes(text: string): string[] {
  const letters = text.toUpperCase().replace(/[^A-Z0-9]/g, '')
  const codes = new Set<string>()
  for (let at = letters.indexOf(PREFIX); at >= 0; at = letters.indexOf(PREFIX, at + 1)) {
    const body = letters.slice(at + PREFIX.length, at + PREFIX.length + LENGTH + 1)
    if (body.length === LENGTH + 1 && check(body.slice(0, LENGTH)) === body.at(-1)) codes.add(PREFIX + body)
  }
  return [...codes]
}

/** With a prime number of characters, each place counts differently and no single mistake cancels out. */
function check(body: string): string | undefined {
  const values = [...body].map((letter) => LETTERS.indexOf(letter))
  if (values.includes(-1)) return undefined
  return LETTERS[values.reduce((sum, value, place) => sum + value * (place + 2), 0) % LETTERS.length]
}
