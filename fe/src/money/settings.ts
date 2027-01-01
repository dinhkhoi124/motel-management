import { queryOptions } from '@tanstack/react-query'
import { api } from '../api'

export interface CollectionSettings {
  account: { bin: string; bank: string; number: string; name: string } | null
  message: string
  defaultMessage: string
  /** Names by their number. */
  banks: Record<string, string>
}

export const settingsQuery = queryOptions({
  queryKey: ['settings'],
  queryFn: () => api<CollectionSettings>('GET', '/settings'),
})
