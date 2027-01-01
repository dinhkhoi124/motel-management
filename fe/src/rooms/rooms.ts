import { queryOptions } from '@tanstack/react-query'
import { api } from '../api'

export interface RoomSummary {
  id: string
  code: string
  rent: number
}

export interface Room extends RoomSummary {
  reading: { readOn: string; electricity: number; water: number; canCorrect: boolean } | null
}

export const roomsQuery = queryOptions({
  queryKey: ['rooms'],
  queryFn: () => api<RoomSummary[]>('GET', '/rooms'),
})

export const roomQuery = (id: string) =>
  queryOptions({ queryKey: ['rooms', id], queryFn: () => api<Room>('GET', `/rooms/${id}`) })
