import { type QueryClient, queryOptions } from '@tanstack/react-query'
import { api } from '../api'
import { addDays, today } from '../format'

export interface RoomSummary {
  id: string
  code: string
  rent: number
}

export interface Room extends RoomSummary {
  reading: {
    readOn: string
    electricity: number
    water: number
    kind: 'initial' | 'move_in' | 'move_out' | 'monthly'
  } | null
}

export const roomsQuery = queryOptions({
  queryKey: ['rooms'],
  queryFn: () => api<RoomSummary[]>('GET', '/rooms'),
})

export const roomQuery = (id: string) =>
  queryOptions({ queryKey: ['rooms', id], queryFn: () => api<Room>('GET', `/rooms/${id}`) })

/** The lease of an occupied room. */
export interface Lease {
  id: string
  roomId: string
  name: string
  phone: string
  address: string
  idNumberLast4: string | null
  occupants: number
  deposit: number
  startedOn: string
  endsOn: string
  rent: number
  nextRent: { from: string; rent: number } | null
  /** What only this tenant pays every month. */
  charges: { id: string; label: string; amount: number }[]
}

export const leasesQuery = queryOptions({
  queryKey: ['leases'],
  queryFn: () => api<Lease[]>('GET', '/leases'),
})

/** Within 30 days, or already past. */
export const endsSoon = (lease: Lease) => lease.endsOn <= addDays(today(), 30)

export async function reloadRooms(queries: QueryClient): Promise<void> {
  await Promise.all([
    queries.invalidateQueries({ queryKey: ['rooms'] }),
    queries.invalidateQueries({ queryKey: ['leases'] }),
    queries.invalidateQueries({ queryKey: ['billing'] }),
    queries.invalidateQueries({ queryKey: ['overview'] }),
  ])
}
