import { argon2, randomBytes, randomInt, timingSafeEqual } from 'node:crypto'
import { promisify } from 'node:util'

const derive = promisify(argon2)
// The minimum that OWASP recommends for Argon2id.
const COST = { memory: 19456, passes: 2, parallelism: 1 }
const base64 = (bytes: Buffer) => bytes.toString('base64').replaceAll('=', '')

/** The result holds its own settings, so the cost can change later without breaking old passwords. */
export async function hashPassword(password: string): Promise<string> {
  const nonce = randomBytes(16)
  const hash = await derive('argon2id', { ...COST, message: password.normalize('NFC'), nonce, tagLength: 32 })
  return `$argon2id$v=19$m=${COST.memory},t=${COST.passes},p=${COST.parallelism}$${base64(nonce)}$${base64(hash)}`
}

export async function verifyPassword(password: string, stored: string): Promise<boolean> {
  const match = /^\$argon2id\$v=19\$m=(\d+),t=(\d+),p=(\d+)\$([^$]+)\$([^$]+)$/.exec(stored)
  if (!match) throw new Error('Unknown password format')
  const [, memory, passes, parallelism, nonce = '', hash = ''] = match
  const expected = Buffer.from(hash, 'base64')
  const actual = await derive('argon2id', {
    memory: Number(memory),
    passes: Number(passes),
    parallelism: Number(parallelism),
    message: password.normalize('NFC'),
    nonce: Buffer.from(nonce, 'base64'),
    tagLength: expected.length,
  })
  return timingSafeEqual(actual, expected)
}

// Without letters and digits that sound or look alike, because it is read out over the phone.
const LETTERS = 'abcdeghkmnpqrstuvxy3456789'

export function temporaryPassword(): string {
  const letters = Array.from({ length: 10 }, () => LETTERS[randomInt(LETTERS.length)]).join('')
  return `${letters.slice(0, 5)}-${letters.slice(5)}`
}
