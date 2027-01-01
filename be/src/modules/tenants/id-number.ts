import { createCipheriv, createDecipheriv, randomBytes } from 'node:crypto'

// Stored as: version (1 byte), nonce (12), tag (16), text. The version allows a change of key or method later.
const VERSION = 1
const NONCE = 12
const TAG = 16

/** The tenant ID is part of the check, so that a number copied to another row cannot be opened. */
export function encryptIdNumber(text: string, tenantId: string, key: Buffer): Buffer {
  const nonce = randomBytes(NONCE)
  const cipher = createCipheriv('aes-256-gcm', key, nonce).setAAD(Buffer.from(tenantId))
  const encrypted = Buffer.concat([cipher.update(text, 'utf8'), cipher.final()])
  return Buffer.concat([Buffer.from([VERSION]), nonce, cipher.getAuthTag(), encrypted])
}

/** No page shows the full number yet. This proves that what is stored can be read back with the key. */
export function decryptIdNumber(stored: Buffer, tenantId: string, key: Buffer): string {
  if (stored[0] !== VERSION) throw new Error('Unknown version of a stored ID number')
  const nonce = stored.subarray(1, 1 + NONCE)
  const tag = stored.subarray(1 + NONCE, 1 + NONCE + TAG)
  const decipher = createDecipheriv('aes-256-gcm', key, nonce, { authTagLength: TAG })
    .setAAD(Buffer.from(tenantId))
    .setAuthTag(tag)
  return decipher.update(stored.subarray(1 + NONCE + TAG), undefined, 'utf8') + decipher.final('utf8')
}
