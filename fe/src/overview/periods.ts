import { addMonths, dateText, today } from '../format'

/** A period is a text such as 2027-01, 2027-Q1, 2027 or 2027-01-05_2027-02-04. The API reads the same ones. */
export type Kind = 'month' | 'quarter' | 'year' | 'days'

export function kindOf(period: string): Kind {
  if (period.includes('_')) return 'days'
  if (period.includes('Q')) return 'quarter'
  return period.length === 4 ? 'year' : 'month'
}

export function periodText(period: string): string {
  const year = period.slice(0, 4)
  const names: Record<Kind, () => string> = {
    month: () => `Tháng ${Number(period.slice(5))}/${year}`,
    quarter: () => `Quý ${period.slice(-1)}/${year}`,
    year: () => `Năm ${year}`,
    days: () => period.split('_').map(dateText).join(' đến '),
  }
  return names[kindOf(period)]()
}

/** Short enough for the foot of a column. */
export function barText(period: string, isInYear: boolean): string {
  if (kindOf(period) === 'quarter') return `Quý ${period.slice(-1)}`
  const month = String(Number(period.slice(5, 7)))
  return isInYear ? month : `T${month}`
}

/** The period before or after. Null where there is none, or when it has not begun. */
export function step(period: string, by: 1 | -1): string | null {
  const next = {
    month: () => addMonths(period, by),
    quarter: () => quarterOf(addMonths(`${period.slice(0, 4)}-${firstOfQuarter(period)}`, by * 3)),
    year: () => String(Number(period) + by),
    days: () => null,
  }[kindOf(period)]()
  return next && startOf(next) <= today() && startOf(next) >= '2020-01-01' ? next : null
}

/** The same time, seen as another kind. */
export function asKind(period: string, kind: Kind): string {
  const start = startOf(period)
  const month = start.slice(0, 7)
  if (kind === 'month') return kindOf(period) === 'year' ? lastOpenMonth(start.slice(0, 4)) : month
  if (kind === 'quarter') return quarterOf(month)
  if (kind === 'year') return start.slice(0, 4)
  return `${today().slice(0, 7)}-01_${today()}`
}

const firstOfQuarter = (period: string) => String(Number(period.slice(-1)) * 3 - 2).padStart(2, '0')
const quarterOf = (month: string) => `${month.slice(0, 4)}-Q${Math.ceil(Number(month.slice(5)) / 3)}`
const lastOpenMonth = (year: string) => (today().startsWith(year) ? today().slice(0, 7) : `${year}-12`)

function startOf(period: string): string {
  const kind = kindOf(period)
  if (kind === 'days') return period.slice(0, 10)
  if (kind === 'quarter') return `${period.slice(0, 4)}-${firstOfQuarter(period)}-01`
  return kind === 'year' ? `${period}-01-01` : `${period}-01`
}
