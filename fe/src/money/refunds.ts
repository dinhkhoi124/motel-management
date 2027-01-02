import { queryOptions } from '@tanstack/react-query'
import { api } from '../api'

/** What a tenant paid after they had left and owed nothing any more. */
export interface Refund {
  leaseId: string
  room: string
  name: string
  phone: string
  amount: number
}

export const refundsQuery = queryOptions({
  queryKey: ['refunds'],
  queryFn: () => api<Refund[]>('GET', '/move-outs/refunds'),
})
