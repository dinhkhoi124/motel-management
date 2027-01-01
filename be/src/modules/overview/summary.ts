import { lastDay } from '../../dates'
import { monthsIn, type Period } from './period'

export type Category = 'repair' | 'electricity' | 'water' | 'internet' | 'trash' | 'tax' | 'other'

/** Everything the figures are made of. Nothing else may be added up anywhere, so that all pages agree. */
export interface Facts {
  bills: {
    /** 2027-01 */
    month: string
    dueOn: string
    roomId: string
    room: string
    total: number
    paid: number
    isSent: boolean
    electricity: number
    water: number
  }[]
  /** By the day the money moved. Below zero when it was taken back or returned. */
  money: { on: string; month: string; amount: number }[]
  expenses: { spentOn: string; month: string; category: Category; amount: number }[]
  stays: { roomId: string; startedOn: string; endedOn: string | null }[]
  rooms: number
}

const sum = <T>(items: T[], value: (item: T) => number) =>
  items.reduce((total, item) => total + value(item), 0)

const STATUSES = ['paid', 'partial', 'waiting', 'late'] as const

export function summarize({ bills, money, expenses, stays, rooms }: Facts, period: Period, today: string) {
  const within = (day: string) => day >= period.from && day <= period.to
  const byDay = period.kind === 'days'
  const counts = (month: string, day: string) => within(byDay ? day : `${month}-01`)
  const mine = bills.filter(({ month, dueOn }) => counts(month, dueOn))
  const spent = expenses.filter(({ month, spentOn }) => counts(month, spentOn))
  const received = sum(
    money.filter(({ month, on }) => counts(month, on)),
    ({ amount }) => amount,
  )
  const left = ({ total, paid }: Facts['bills'][number]) => Math.max(0, total - paid)
  const statusOf = (bill: Facts['bills'][number]): (typeof STATUSES)[number] => {
    if (left(bill) === 0) return 'paid'
    if (bill.dueOn < today) return 'late'
    return bill.paid > 0 ? 'partial' : 'waiting'
  }
  const categories: Partial<Record<Category, number>> = {}
  for (const { category, amount } of spent) categories[category] = (categories[category] ?? 0) + amount
  return {
    period: period.key,
    bills: mine.length,
    due: sum(mine, ({ total }) => total),
    received,
    left: sum(mine, left),
    spent: sum(spent, ({ amount }) => amount),
    statuses: STATUSES.map((status) => {
      const group = mine.filter((bill) => statusOf(bill) === status)
      return { status, count: group.length, left: sum(group, left) }
    }),
    categories,
    occupied: occupied(stays, bills, period, today),
    rooms,
    electricity: sum(mine, ({ electricity }) => electricity),
    water: sum(mine, ({ water }) => water),
  }
}

export type Summary = ReturnType<typeof summarize>

/** Rooms with somebody in them at the end of each month, on average. Months without bills say nothing yet. */
function occupied(
  stays: Facts['stays'],
  bills: Facts['bills'],
  period: Period,
  today: string,
): number | null {
  const months = monthsIn(period).filter(
    (month) => month === today.slice(0, 7) || bills.some((bill) => bill.month === month),
  )
  if (months.length === 0) return null
  const counts = months.map((month) => {
    const end = lastDay(month) < today ? lastDay(month) : today
    const lived = stays.filter(
      ({ startedOn, endedOn }) => startedOn <= end && (endedOn === null || endedOn >= end),
    )
    return new Set(lived.map(({ roomId }) => roomId)).size
  })
  return sum(counts, (count) => count) / counts.length
}
