import { addMonths, lastDay } from '../../dates'

/** A month, quarter or year counts bills by their month. `days` counts money by the day it moved. */
export type Kind = 'month' | 'quarter' | 'year' | 'days'

export interface Period {
  /** 2027-01, 2027-Q1, 2027 or 2027-01-05_2027-02-04. */
  key: string
  kind: Kind
  /** The first and the last day. */
  from: string
  to: string
}

const LONGEST = 24

export const monthPeriod = (month: string): Period => ({
  ...{ key: month, kind: 'month' },
  ...{ from: `${month}-01`, to: lastDay(month) },
})

const quarterPeriod = (year: number, quarter: number): Period => ({
  ...{ key: `${year}-Q${quarter}`, kind: 'quarter' },
  from: `${year}-${String(quarter * 3 - 2).padStart(2, '0')}-01`,
  to: lastDay(`${year}-${String(quarter * 3).padStart(2, '0')}`),
})

const daysPeriod = (from: string, to: string): Period => ({ key: `${from}_${to}`, kind: 'days', from, to })

/** Returns null when the text means nothing. */
export function parsePeriod(text: string): Period | null {
  if (/^20\d\d-(0[1-9]|1[0-2])$/.test(text)) return monthPeriod(text)
  if (/^20\d\d$/.test(text)) return { key: text, kind: 'year', from: `${text}-01-01`, to: `${text}-12-31` }
  const quarter = /^(20\d\d)-Q([1-4])$/.exec(text)
  if (quarter) return quarterPeriod(Number(quarter[1]), Number(quarter[2]))
  const [from = '', to = '', ...more] = text.split('_')
  if (more.length > 0 || !isDay(from) || !isDay(to) || from > to) return null
  return monthsIn({ from, to }).length > LONGEST ? null : daysPeriod(from, to)
}

const isDay = (text: string) =>
  /^20\d\d-\d\d-\d\d$/.test(text) && new Date(`${text}T00:00:00Z`).toJSON()?.startsWith(text) === true

export function monthsIn({ from, to }: Pick<Period, 'from' | 'to'>): string[] {
  const months: string[] = []
  for (let month = from.slice(0, 7); month <= to.slice(0, 7); month = addMonths(month, 1)) months.push(month)
  return months
}

/** What to compare with. Years and chosen days stand alone. */
export function periodBefore({ kind, from }: Period): Period | null {
  if (kind === 'month') return monthPeriod(addMonths(from.slice(0, 7), -1))
  if (kind !== 'quarter') return null
  const month = addMonths(from.slice(0, 7), -1)
  return quarterPeriod(Number(month.slice(0, 4)), Number(month.slice(5)) / 3)
}

/** The columns of the charts: the period with the ones around it, or its parts. */
export function periodBars(period: Period): Period[] {
  const { kind, from, to } = period
  if (kind === 'month')
    return [-5, -4, -3, -2, -1, 0].map((count) => monthPeriod(addMonths(from.slice(0, 7), count)))
  if (kind === 'quarter')
    return [1, 2, 3, 4].map((quarter) => quarterPeriod(Number(from.slice(0, 4)), quarter))
  if (kind === 'year') return monthsIn(period).map(monthPeriod)
  return monthsIn(period).map((month) => {
    const whole = monthPeriod(month)
    const [, start = from] = [whole.from, from].sort()
    const [end = to] = [whole.to, to].sort()
    return daysPeriod(start, end)
  })
}
