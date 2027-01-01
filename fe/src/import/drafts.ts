import { type Columns, FIELDS, type FieldName, plain } from './columns'
import type { Cell } from './read-file'

/** A row that a person checks before it is saved. Values are texts as the API needs them, or empty. */
export interface Draft {
  id: number
  values: Record<FieldName, string>
  /** What the file says where it could not be understood. */
  unread: Partial<Record<FieldName, string>>
  skipped: boolean
  /** Answers of the API, by field. */
  errors: Partial<Record<FieldName, string>>
}

export const FIELD_NAMES = Object.keys(FIELDS) as FieldName[]
const ROOM_FIELDS: FieldName[] = ['code', 'rent', 'electricity', 'water']
const TENANT_FIELDS: FieldName[] = ['name', 'phone', 'occupants', 'startedOn', 'endsOn', 'deposit', 'readOn']

/** Any of these means that somebody lives there. A deposit or a date alone may be an old note. */
export const hasTenant = ({ values }: Draft) => Boolean(values.name || values.phone || values.idNumber)

export function missingFields(draft: Draft): FieldName[] {
  if (draft.skipped) return []
  const needed = hasTenant(draft) ? [...ROOM_FIELDS, ...TENANT_FIELDS] : ROOM_FIELDS
  return needed.filter((field) => !draft.values[field])
}

export function readDrafts(rows: Cell[][], columns: Columns): Draft[] {
  const drafts: Draft[] = []
  for (const cells of rows) {
    const draft = readDraft(drafts.length, cells, columns)
    const { code, name, rent } = draft.values
    if (/^(tong|cong)\b/.test(plain(cells.find((cell) => cell !== null && cell !== '')))) continue
    const above = drafts.at(-1)
    // A name below a room without a room of its own: a second person in a merged cell.
    if (!code && name && !rent && above && columns.code !== undefined) {
      if (columns.occupants === undefined)
        above.values.occupants = String(Number(above.values.occupants || 1) + 1)
      continue
    }
    if (code || name) drafts.push(draft)
  }
  return drafts
}

function readDraft(id: number, cells: Cell[], columns: Columns): Draft {
  const draft = { id, unread: {}, skipped: false, errors: {} } as Draft
  draft.values = Object.fromEntries(
    FIELD_NAMES.map((field) => {
      const column = columns[field]
      const cell = column === undefined ? null : (cells[column] ?? null)
      if (cell === null || String(cell).trim() === '') return [field, '']
      const value = READERS[field](cell)
      if (!value) draft.unread[field] = cell instanceof Date ? cell.toLocaleDateString('vi-VN') : String(cell)
      return [field, value]
    }),
  ) as Draft['values']
  if (hasTenant(draft)) {
    draft.values.address ||= 'em'
    draft.values.occupants ||= '1'
  }
  return draft
}

const text = (cell: Cell) => String(cell).replace(/\s+/g, ' ').trim()

const READERS: Record<FieldName, (cell: Cell) => string> = {
  code: (cell) => {
    const code = text(cell)
      .replace(/^phòng\s*/i, '')
      .replace(/\s/g, '')
      .toUpperCase()
    return code.length <= 10 ? code : ''
  },
  rent: readNumber,
  electricity: readNumber,
  water: readNumber,
  name: text,
  phone: readPhone,
  address: (cell) => ['con', 'em', 'bạn', 'anh', 'chị'].find((word) => plain(word) === plain(cell)) ?? '',
  occupants: readNumber,
  idNumber: readIdNumber,
  startedOn: readDate,
  endsOn: readDate,
  deposit: readNumber,
  readOn: readDate,
}

/** 2.500.000, 2500000đ, 2,5 triệu, 2tr5 and 2500k are the same amount. Anything less clear stays unread. */
export function readNumber(cell: Cell): string {
  if (typeof cell === 'number') return Number.isInteger(cell) && cell >= 0 ? String(cell) : ''
  const short = text(cell)
    .toLowerCase()
    .replace(/\s|đồng|vnđ|vnd|đ|kwh|m3|khối|số|người/g, '')
  const millions = /^(\d+)(?:[.,](\d{1,3}))?(?:tr|triệu)(\d{0,3})$/.exec(short)
  if (millions) {
    const part = millions[2] || millions[3] || ''
    return String(Number(millions[1]) * 1_000_000 + Number(part.padEnd(3, '0')) * 1000)
  }
  const thousands = /^(\d{1,3}(?:[.,]?\d{3})*)(?:k|nghìn|ngàn)$/.exec(short)
  if (thousands) return String(Number(thousands[1]?.replace(/[.,]/g, '')) * 1000)
  if (/^\d+$/.test(short)) return String(Number(short))
  return /^\d{1,3}([.,]\d{3})+$/.test(short) ? short.replace(/[.,]/g, '') : ''
}

/** Excel drops the zero at the start of a number. */
export function readPhone(cell: Cell): string {
  const digits = text(cell).replace(/[\s.()-]/g, '')
  const phone = /(?:^|\D)(?:\+?84|0)?([1-9]\d{8})(?!\d)/.exec(digits)?.[1]
  return phone ? `0${phone}` : ''
}

export function readIdNumber(cell: Cell): string {
  const digits = text(cell).replace(/[\s.'’]/g, '')
  if (/^\d{10,11}$/.test(digits)) return digits.padStart(12, '0')
  return /^(\d{9}|\d{12})$/.test(digits) ? digits : ''
}

/** Day first, as written in Vietnam. */
export function readDate(cell: Cell): string {
  if (cell instanceof Date) return Number.isNaN(cell.getTime()) ? '' : cell.toISOString().slice(0, 10)
  if (typeof cell === 'number') {
    // Excel counts days from 30/12/1899.
    return cell > 36_500 && cell < 60_000
      ? new Date(Date.UTC(1899, 11, 30 + cell)).toISOString().slice(0, 10)
      : ''
  }
  const value = text(cell)
  const iso = /(\d{4})-(\d{1,2})-(\d{1,2})/.exec(value)
  const local = /(\d{1,2})\s*(?:[/.-]|tháng)\s*(\d{1,2})\s*(?:[/.-]|năm)\s*(\d{4}|\d{2})(?!\d)/.exec(value)
  const [year, month, day] = iso ? iso.slice(1) : local ? local.slice(1).reverse() : []
  if (!year || !month || !day) return ''
  const date = `${year.length === 2 ? `20${year}` : year}-${month.padStart(2, '0')}-${day.padStart(2, '0')}`
  const moment = new Date(`${date}T00:00:00Z`)
  // 31/02 would quietly become 03/03.
  return !Number.isNaN(moment.getTime()) && moment.toISOString().startsWith(date) ? date : ''
}

/** A row as the API takes it. */
export function toRow({ values, ...draft }: Draft, idNumberConsent: boolean) {
  const number = (field: FieldName) => (values[field] ? Number(values[field]) : undefined)
  const room = {
    code: values.code,
    rent: number('rent'),
    electricity: number('electricity'),
    water: number('water'),
  }
  if (!hasTenant({ values, ...draft })) return room
  return {
    ...room,
    lease: {
      name: values.name,
      phone: values.phone,
      address: values.address || 'em',
      // Without the consent of the tenant the number stays in the file.
      ...(idNumberConsent && values.idNumber && { idNumber: values.idNumber, idNumberConsent: true }),
      occupants: number('occupants'),
      startedOn: values.startedOn,
      endsOn: values.endsOn,
      deposit: number('deposit'),
      readOn: values.readOn,
    },
  }
}
