import { Injectable, NotFoundException } from '@nestjs/common'
import { today } from '../../dates'
import { byCode } from '../rooms/rooms.service'
import { OverviewRepository } from './overview.repository'
import { monthPeriod, parsePeriod, periodBars, periodBefore } from './period'
import { type Facts, summarize } from './summary'

@Injectable()
export class OverviewService {
  constructor(private readonly repository: OverviewRepository) {}

  /** Without a text, the month that says the most. */
  async get(propertyId: string, text?: string) {
    const now = today()
    const period =
      text === undefined
        ? monthPeriod((await this.repository.bestMonth(propertyId)) ?? now.slice(0, 7))
        : parsePeriod(text)
    if (!period || period.from > now) throw new NotFoundException({ code: 'not_found' })
    const before = periodBefore(period)
    const bars = periodBars(period)
    const all = [period, ...bars, ...(before ? [before] : [])]
    const from = all.map((one) => one.from).sort()[0] ?? period.from
    const to =
      all
        .map((one) => one.to)
        .sort()
        .at(-1) ?? period.to
    const facts = await this.repository.facts(propertyId, from, to)
    const previous = before && summarize(facts, before, now)
    return {
      kind: period.kind,
      ...summarize(facts, period, now),
      previous: previous && previous.bills > 0 ? previous : null,
      bars: bars.map((bar) => {
        const { received, spent, electricity, water } = summarize(facts, bar, now)
        return { period: bar.key, received, spent, electricity, water }
      }),
      most: period.kind === 'month' ? mostUsed(facts, period.key) : null,
    }
  }
}

export type Overview = Awaited<ReturnType<OverviewService['get']>>

/** The rooms that used the most in a month. */
function mostUsed({ bills }: Facts, month: string) {
  const rooms = bills
    .filter((bill) => bill.month === month)
    .sort((a, b) => byCode({ code: a.room }, { code: b.room }))
  const most = (kind: 'electricity' | 'water') => {
    const top = rooms.reduce(
      (best, one) => (one[kind] > best[kind] ? one : best),
      rooms[0] as (typeof rooms)[0],
    )
    return top && top[kind] > 0 ? { roomId: top.roomId, room: top.room, used: top[kind] } : null
  }
  return { electricity: most('electricity'), water: most('water') }
}
