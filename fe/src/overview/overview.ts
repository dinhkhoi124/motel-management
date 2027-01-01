import { queryOptions } from '@tanstack/react-query'
import { api } from '../api'
import type { Category } from '../money/expenses'
import type { Kind } from './periods'

export type Status = 'paid' | 'partial' | 'waiting' | 'late'

interface Summary {
  period: string
  bills: number
  due: number
  received: number
  left: number
  spent: number
  statuses: { status: Status; count: number; left: number }[]
  categories: Partial<Record<Category, number>>
  /** An average for more than one month. Null when nothing is known. */
  occupied: number | null
  rooms: number
  electricity: number
  water: number
}

export interface Bar {
  period: string
  received: number
  spent: number
  electricity: number
  water: number
}

interface MostUsed {
  roomId: string
  room: string
  used: number
}

export interface Overview extends Summary {
  kind: Kind
  previous: Summary | null
  bars: Bar[]
  most: { electricity: MostUsed | null; water: MostUsed | null } | null
}

/** Without a period, the API chooses the month that says the most. */
export const overviewQuery = (period = '') =>
  queryOptions({
    queryKey: ['overview', period],
    queryFn: () => api<Overview>('GET', `/overview/${period}`),
  })
