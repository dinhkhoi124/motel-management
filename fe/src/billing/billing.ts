import { queryOptions } from '@tanstack/react-query'
import { api } from '../api'
import { addMonths, today } from '../format'

/** What somebody has typed for one lease and month. */
export interface ReadingValues {
  electricity: number | null
  water: number | null
  electricityReplaced: boolean
  waterReplaced: boolean
  electricityUsed: number | null
  waterUsed: number | null
}
export type Reading = ReadingValues & { revision: number }

export type Kind = 'electricity' | 'water'

export interface Line {
  kind:
    | 'rent'
    | 'refund'
    | 'electricity'
    | 'water'
    | 'trash'
    | 'internet'
    | 'service'
    | 'other'
    | 'rounding'
    | 'credit'
  label: string | null
  from: number | null
  to: number | null
  quantity: number | null
  outOf: number | null
  unitPrice: number | null
  amount: number
}

/** One tenant who gets a bill in the month. */
export interface Row {
  leaseId: string
  roomId: string
  room: string
  name: string
  leftOn: string | null
  /** The first bill of a new tenant: only rent, and nothing to read. */
  isNew: boolean
  from: Record<Kind, number>
  reading: Reading | null
  used: Record<Kind, number | null>
  high: { kind: Kind; percent: number | null }[]
  unbilled: string | null
  isLocked: boolean
  bill: { lines: Line[]; total: number } | null
  invoice: { id: string; total: number } | null
}

export interface MonthData {
  hasPrices: boolean
  rows: Row[]
}

export const billingQuery = (month: string) =>
  queryOptions({
    queryKey: ['billing', month],
    queryFn: () => api<MonthData>('GET', `/billing/${month}`),
  })

/** The month whose bills are made now. In the last days of a month, that is the next one. */
export function billingMonth(date = today()): string {
  const month = date.slice(0, 7)
  return Number(date.slice(8)) >= 25 ? addMonths(month, 1) : month
}

/** A bill holds the rent of its own month, and what was used in the one before. */
export const usedMonth = (billMonth: string) => addMonths(billMonth, -1)

export const billMonths = () => Array.from({ length: 12 }, (_, ago) => addMonths(billingMonth(), -ago))

export const recentMonths = () => Array.from({ length: 12 }, (_, ago) => addMonths(today().slice(0, 7), -ago))

/** The rooms whose meters somebody has to read. Who came or left has given their numbers already. */
export const toRead = (rows: Row[]) =>
  rows.filter(({ invoice, isLocked, leftOn, isNew }) => !invoice && !isLocked && !leftOn && !isNew)

export const KIND_NAMES: Record<Kind, string> = { electricity: 'Điện', water: 'Nước' }
export const UNITS: Record<Kind, string> = { electricity: 'kWh', water: 'khối' }

export const highText = ({ kind, percent }: Row['high'][number]) =>
  percent === null
    ? `${KIND_NAMES[kind]} nhiều bất thường, xem lại đồng hồ`
    : `${KIND_NAMES[kind]} cao hơn mọi tháng ${percent}%, xem lại đồng hồ`
