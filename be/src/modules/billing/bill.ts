import { addMonths, daysIn, firstDay, lastDay } from '../../dates'

export type LineKind =
  | 'rent'
  /** Rent that was paid for days after the tenant left. */
  | 'refund'
  | 'electricity'
  | 'water'
  | 'trash'
  | 'internet'
  /** An amount that only this tenant pays every month, such as parking. */
  | 'service'
  | 'other'
  | 'rounding'
  | 'credit'

/** One line of a bill, with everything that is needed to explain its amount. */
export interface Line {
  kind: LineKind
  /** The reason, for a line that a person added. */
  label: string | null
  /** What the meter showed before and after. Empty when the meter was replaced. */
  from: number | null
  to: number | null
  /** kWh, cubic metres or days. */
  quantity: number | null
  /** The days of the month, for a rent by the day. */
  outOf: number | null
  unitPrice: number | null
  amount: number
}

export interface Meters {
  electricity: number
  water: number
}

/** What was used in the month before. */
export interface Usage {
  prices: { electricity: number; water: number; trash: number; internet: number }
  charges: { label: string; amount: number }[]
  from: Meters
  /** `…Used` is what was used when a meter was replaced, because the numbers then say nothing. */
  to: Meters & { electricityUsed: number | null; waterUsed: number | null }
}

export interface BillInput {
  /** 2027-01 */
  month: string
  startedOn: string
  endedOn: string | null
  /** In the order of their start. */
  terms: { startsOn: string; rent: number }[]
  /** Empty for the first bill of a new tenant, who has used nothing yet. */
  usage: Usage | null
  /** The rent on the bill of the month before. */
  rentBefore: number
  /** What the tenant paid too much before. */
  credit: number
}

export interface Bill {
  lines: Line[]
  total: number
}

const ROUND_TO = 1000

/**
 * What a tenant owes: the rent of the month in advance, and what was used in the month before. Whole VND only, and
 * the same input always gives the same bill.
 */
export function calculateBill({ usage, credit, ...lease }: BillInput): Bill {
  const { month, startedOn, endedOn } = lease
  const lines = livedIn(month, startedOn, endedOn) ? [rentLine(lease)] : []
  if (usage) {
    const { prices, charges, from, to } = usage
    lines.push(
      meterLine('electricity', from.electricity, to.electricity, to.electricityUsed, prices.electricity),
      meterLine('water', from.water, to.water, to.waterUsed, prices.water),
      line({ kind: 'trash', amount: prices.trash }),
      line({ kind: 'internet', amount: prices.internet }),
      ...charges.map(({ label, amount }) => line({ kind: 'service', label, amount })),
    )
  }
  return totalUp([...lines, ...refundLines(lease)], credit)
}

/**
 * Rounds the total and then takes off the credit, each in a line of its own. Lines of that kind from before are
 * replaced. The credit never takes more than the bill, and the rest waits for the next one.
 */
export function totalUp(lines: Line[], credit: number): Bill {
  const kept = lines.filter(
    ({ kind, amount }) => kind !== 'rounding' && kind !== 'credit' && (amount !== 0 || kind === 'rent'),
  )
  const sum = kept.reduce((total, { amount }) => total + amount, 0)
  const rounded = divide(sum, ROUND_TO) * ROUND_TO
  const used = Math.max(0, Math.min(credit, rounded))
  return {
    total: rounded - used,
    lines: [
      ...kept,
      ...(rounded === sum ? [] : [line({ kind: 'rounding', amount: rounded - sum })]),
      ...(used === 0 ? [] : [line({ kind: 'credit', amount: -used })]),
    ],
  }
}

export const line = (values: Partial<Line> & Pick<Line, 'kind' | 'amount'>): Line => ({
  label: null,
  from: null,
  to: null,
  quantity: null,
  outOf: null,
  unitPrice: null,
  ...values,
})

/** Whether the tenant lived there on any day of the month. */
export const livedIn = (month: string, startedOn: string, endedOn: string | null) =>
  startedOn <= lastDay(month) && (endedOn === null || endedOn >= firstDay(month))

type LeaseMonth = Pick<BillInput, 'month' | 'startedOn' | 'endedOn' | 'terms'>

export function rentLine({ month, startedOn, endedOn, terms }: LeaseMonth): Line {
  const first = startedOn > firstDay(month) ? startedOn : firstDay(month)
  const last = endedOn && endedOn < lastDay(month) ? endedOn : lastDay(month)
  // A new rent in the middle of a month counts from the next one.
  const term = terms.findLast(({ startsOn }) => startsOn <= first) ?? terms[0]
  if (!term) throw new Error('A lease without terms')
  // The day of arrival and the day of leaving both count.
  const days = Number(last.slice(8)) - Number(first.slice(8)) + 1
  const outOf = daysIn(month)
  if (days === outOf) return line({ kind: 'rent', amount: term.rent })
  const amount = divide(term.rent * days, outOf)
  return line({ kind: 'rent', quantity: days, outOf, unitPrice: term.rent, amount })
}

/** The rent is paid at the beginning of the month, so whoever leaves before its end gets the other days back. */
function refundLines({ rentBefore, ...lease }: LeaseMonth & { rentBefore: number }): Line[] {
  const { startedOn, endedOn } = lease
  const month = addMonths(lease.month, -1)
  if (!endedOn?.startsWith(month) || !livedIn(month, startedOn, endedOn)) return []
  const { amount, unitPrice } = rentLine({ ...lease, month })
  if (rentBefore <= amount) return []
  const outOf = daysIn(month)
  const quantity = outOf - Number(endedOn.slice(8))
  return [line({ kind: 'refund', quantity, outOf, unitPrice, amount: amount - rentBefore })]
}

function meterLine(
  kind: 'electricity' | 'water',
  from: number,
  to: number,
  used: number | null,
  unitPrice: number,
): Line {
  const quantity = used ?? to - from
  if (quantity < 0) throw new Error(`The ${kind} meter counts backwards`)
  const numbers = used === null ? { from, to } : {}
  return { ...line({ kind, quantity, unitPrice, amount: quantity * unitPrice }), ...numbers }
}

/** Divides whole numbers and rounds halves up, without the small errors of fractions. */
function divide(amount: number, by: number): number {
  const rest = ((amount % by) + by) % by
  return (amount - rest) / by + (rest * 2 >= by ? 1 : 0)
}
