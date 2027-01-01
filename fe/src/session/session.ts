import { type QueryClient, queryOptions } from '@tanstack/react-query'
import { ApiError, api } from '../api'

export interface Me {
  name: string
  role: 'owner' | 'support'
  propertyName: string
  mustChangePassword: boolean
}

export const ROLE_NAMES: Record<Me['role'], string> = { owner: 'Chủ nhà', support: 'Người hỗ trợ' }

/** Null when nobody is signed in. */
export const meQuery = queryOptions({
  queryKey: ['me'],
  staleTime: 5 * 60 * 1000,
  queryFn: async (): Promise<Me | null> => {
    try {
      return await api<Me>('GET', '/auth/me')
    } catch (error) {
      if (error instanceof ApiError && error.status === 401) return null
      throw error
    }
  },
})

/** True after a session ended by itself, so that the sign-in form can say why it is back. */
export const expiredKey = ['expired']

/** Shows the sign-in form and removes what was loaded, so that the next person does not see it. */
export function endSession(queries: QueryClient, expired: boolean) {
  queries.setQueryData(expiredKey, expired)
  queries.setQueryData(meQuery.queryKey, null)
  queries.removeQueries({ predicate: ({ queryKey }) => !['me', 'expired'].includes(String(queryKey[0])) })
}
