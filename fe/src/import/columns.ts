import type { Cell } from './read-file'

/** What a row can hold, in the order of the form. */
export const FIELDS = {
  code: 'Số phòng',
  rent: 'Giá thuê',
  electricity: 'Số điện',
  water: 'Số nước',
  name: 'Họ tên',
  phone: 'Điện thoại',
  address: 'Gọi trong tin nhắn',
  occupants: 'Số người ở',
  idNumber: 'Số CCCD',
  startedOn: 'Ngày vào',
  endsOn: 'Hợp đồng đến',
  deposit: 'Tiền cọc',
  readOn: 'Ngày đọc số',
}
export type FieldName = keyof typeof FIELDS
export type Columns = Partial<Record<FieldName, number>>

/** Without accents, capitals and signs, because people write headings in many ways. */
export const plain = (cell: Cell | undefined) =>
  String(cell ?? '')
    .normalize('NFD')
    .replace(/\p{M}/gu, '')
    .toLowerCase()
    .replaceAll('đ', 'd')
    .replace(/[^a-z0-9]+/g, ' ')
    .trim()

// From the surest to the least sure. Fields that come first take their column first.
const HEADINGS: [FieldName, RegExp[]][] = [
  ['phone', [/dien thoai|\bsdt\b|\bso dt\b|\bdt\b|phone/]],
  ['idNumber', [/cccd|cmnd|can cuoc|\bcmt\b|chung minh/]],
  ['deposit', [/\bcoc\b/]],
  ['readOn', [/ngay (doc|chot|ghi)/]],
  ['startedOn', [/ngay (vao|thue|o|nhan|bat dau|ky)|bat dau|tu ngay/]],
  ['endsOn', [/het han|den ngay|ket thuc|ngay (het|tra)|hop dong den|thoi han|\bhan hd\b/]],
  ['rent', [/(gia|tien) (thue|phong)|gia cho thue/, /^gia$/]],
  [
    'electricity',
    [/^(?!.*(gia|tien|cu|dau)\b).*\bdien\b.*(moi|cuoi|hien tai)/, /^(?!.*(gia|tien)\b).*\bdien\b/],
  ],
  ['water', [/^(?!.*(gia|tien|cu|dau)\b).*\bnuoc\b.*(moi|cuoi|hien tai)/, /^(?!.*(gia|tien)\b).*\bnuoc\b/]],
  ['occupants', [/so nguoi|so luong|\bnguoi o\b/]],
  ['address', [/xung ho|cach goi|goi trong/]],
  ['code', [/^(so|ma|ten)? ?phong( so)?$/, /^(p|room|phong\b.*)$/]],
  ['name', [/ho (va )?ten|nguoi (thue|dai dien)|khach|ten/, /\bong ba\b|\bben thue\b/]],
]

export function matchColumns(headings: (Cell | undefined)[]): Columns {
  const texts = headings.map(plain)
  const columns: Columns = {}
  const used = new Set<number>()
  for (const [field, patterns] of HEADINGS) {
    for (const pattern of patterns) {
      const column = texts.findIndex((text, index) => !used.has(index) && pattern.test(text))
      if (column < 0) continue
      columns[field] = column
      used.add(column)
      break
    }
  }
  return columns
}

export interface Header {
  /** The last row of the heading. The data starts below it. */
  row: number
  headings: string[]
  columns: Columns
}

const SEARCH_ROWS = 20

/** The row, or the two rows, whose words fit the most fields. Titles and notes above it are skipped. */
export function findHeader(rows: Cell[][]): Header | null {
  let best: (Header & { count: number }) | undefined
  for (const [row, cells] of rows.slice(0, SEARCH_ROWS).entries()) {
    const joined = joinedWithAbove(rows, row)
    const headings = joined ?? cells.map(textOf)
    const columns = matchColumns(headings)
    const count = Object.keys(columns).length
    // Two rows together say more than the upper one alone, even when they fit the same fields.
    if (count >= 2 && (count > (best?.count ?? 0) || (joined && count === best?.count))) {
      best = { row, headings, columns, count }
    }
  }
  return best ?? null
}

const textOf = (cell: Cell | undefined) => String(cell ?? '').trim()

/** "Điện" across two columns above "Cũ" and "Mới" reads as "Điện Cũ" and "Điện Mới". */
function joinedWithAbove(rows: Cell[][], row: number): string[] | null {
  const above = rows[row - 1]
  const cells = rows[row]
  if (!above || !cells) return null
  const isText = cells.every((cell) => cell === null || (typeof cell === 'string' && !/\d/.test(cell)))
  const isBelowMerged = cells.some((cell, column) => textOf(cell) && !textOf(above[column]))
  if (!isText || !isBelowMerged || above.filter(textOf).length < 2) return null
  let group = ''
  return Array.from({ length: Math.max(above.length, cells.length) }, (_, column) => {
    const lower = textOf(cells[column])
    group = textOf(above[column]) || (lower ? group : '')
    return `${group} ${lower}`.trim()
  })
}
