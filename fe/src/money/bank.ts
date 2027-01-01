import { queryOptions } from '@tanstack/react-query'
import { api } from '../api'

/** Money that arrived. `left` is what no bill has got yet. */
export interface Transaction {
  id: string
  amount: number
  left: number
  content: string
  receivedAt: string
}

export const bankQuery = queryOptions({
  queryKey: ['bank'],
  queryFn: () =>
    api<{ unclear: Transaction[]; ignored: Transaction[]; isOn: boolean; checkedAt: string | null }>(
      'GET',
      '/bank',
    ),
})

/** The API compares with the bank every six hours, so a day without it means that something is broken. */
export const isBankSilent = (checkedAt: string | null) =>
  checkedAt !== null && Date.now() - new Date(checkedAt).getTime() > 24 * 60 * 60 * 1000
