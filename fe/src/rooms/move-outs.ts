import { queryOptions } from '@tanstack/react-query'
import { api } from '../api'
import type { Line } from '../billing/billing'

/** What happens when the tenant leaves. `balance` goes back to them, or is still owed when it is below zero. */
export interface Settlement {
  deposit: number
  credit: number
  debts: { month: string; left: number }[]
  bills: { month: string; total: number; lines: Line[] }[]
  balance: number
}

export interface MoveOut {
  leaseId: string
  name: string
  endedOn: string
  deposit: number
  balance: number
}

export const lastMoveOutQuery = (roomId: string) =>
  queryOptions({
    queryKey: ['rooms', roomId, 'move-out'],
    queryFn: () => api<{ moveOut: MoveOut | null }>('GET', `/move-outs/room/${roomId}`),
  })
