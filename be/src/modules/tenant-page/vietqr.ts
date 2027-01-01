import { crc32, deflateSync } from 'node:zlib'
import { encode } from 'uqr'

interface Transfer {
  bin: string
  account: string
  amount: number
  content: string
}

/**
 * The text in a QR code that every bank app in Vietnam reads: EMV fields of an ID, a length and a value, as Napas
 * describes them. Built here, so that no other website learns who pays what.
 */
export function vietQr({ bin, account, amount, content }: Transfer): string {
  const bank = field('00', bin) + field('01', account)
  const text =
    field('00', '01') +
    field('01', '12') +
    field('38', field('00', 'A000000727') + field('01', bank) + field('02', 'QRIBFTTA')) +
    field('53', '704') +
    field('54', String(amount)) +
    field('58', 'VN') +
    field('62', field('08', content))
  // The check covers its own ID and length as well.
  const checked = `${text}6304`
  return checked + crc16(checked)
}

const field = (id: string, value: string) => id + String(value.length).padStart(2, '0') + value

/** CRC-16/CCITT-FALSE. */
export function crc16(text: string): string {
  let crc = 0xffff
  for (const byte of Buffer.from(text)) {
    crc ^= byte << 8
    for (let bit = 0; bit < 8; bit++) crc = ((crc & 0x8000 ? (crc << 1) ^ 0x1021 : crc << 1) & 0xffff) >>> 0
  }
  return crc.toString(16).toUpperCase().padStart(4, '0')
}

const SCALE = 8

/** As a PNG, because phones offer to save a picture, and bank apps read a QR code from the photo library. */
export function qrPng(text: string): Buffer {
  const { data, size } = encode(text, { ecc: 'M', border: 4 })
  const width = size * SCALE
  const rows = data.flatMap((row) => {
    // Each row starts with its filter, none, and holds a byte of grey for each pixel.
    const line = Buffer.from([0, ...row.flatMap((dark) => Array<number>(SCALE).fill(dark ? 0 : 255))])
    return Array<Buffer>(SCALE).fill(line)
  })
  const header = Buffer.alloc(13)
  header.writeUInt32BE(width, 0)
  header.writeUInt32BE(width, 4)
  header.set([8, 0, 0, 0, 0], 8)
  return Buffer.concat([
    Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
    chunk('IHDR', header),
    chunk('IDAT', deflateSync(Buffer.concat(rows))),
    chunk('IEND', Buffer.alloc(0)),
  ])
}

function chunk(type: string, data: Buffer): Buffer {
  const body = Buffer.concat([Buffer.from(type), data])
  const [length, check] = [Buffer.alloc(4), Buffer.alloc(4)]
  length.writeUInt32BE(data.length)
  check.writeUInt32BE(crc32(body))
  return Buffer.concat([length, body, check])
}
