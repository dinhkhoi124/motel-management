import type { QueryClient } from '@tanstack/react-query'
import { useSyncExternalStore } from 'react'
import { ApiError, api } from '../api'
import { endSession } from '../session/session'
import { billingQuery, type Reading, type ReadingValues, type Row } from './billing'

/**
 * Meter numbers on their way to the server. Each is written to this device first, so that nothing typed gets
 * lost when the network or the page goes away. Only numbers and IDs are kept here, no names.
 */
export interface Waiting {
  month: string
  leaseId: string
  values: ReadingValues
  /** The revision on the server that these numbers replace. */
  revision: number
  /** What was sent before, because an answer may have got lost. */
  sent?: ReadingValues[]
  /** Other numbers from another device. The person has to choose. */
  other?: Reading
}
type Status = 'idle' | 'saving' | 'offline' | 'failed'
interface State {
  items: Record<string, Waiting>
  status: Status
}

const STORE = 'readings'
const AFTER_TYPING = 600
const RETRY = 5000

let state: State = { items: load(), status: 'idle' }
let timer: ReturnType<typeof setTimeout> | undefined
let running = false
const listeners = new Set<() => void>()

function load(): State['items'] {
  try {
    return JSON.parse(localStorage.getItem(STORE) ?? '{}')
  } catch {
    return {}
  }
}

function change(next: Partial<State>): void {
  state = { ...state, ...next }
  if (next.items) localStorage.setItem(STORE, JSON.stringify(next.items))
  for (const listener of listeners) listener()
}

const keyOf = (month: string, leaseId: string) => `${month}/${leaseId}`

function put(key: string, item: Waiting | null): void {
  const { [key]: _, ...others } = state.items
  change({ items: item ? { ...others, [key]: item } : others })
}

export const useQueue = () =>
  useSyncExternalStore(
    (listener) => {
      listeners.add(listener)
      return () => listeners.delete(listener)
    },
    () => state,
  )

export const waitingCount = () => Object.keys(state.items).length

export function clearQueue(): void {
  clearTimeout(timer)
  change({ items: {}, status: 'idle' })
}

const EMPTY: ReadingValues = {
  electricity: null,
  water: null,
  electricityReplaced: false,
  waterReplaced: false,
  electricityUsed: null,
  waterUsed: null,
}

const valuesOf = ({ revision, ...values }: Reading): ReadingValues => values

/** What the person sees: their own numbers until the server has them. */
export const currentValues = (items: State['items'], month: string, row: Row): ReadingValues =>
  items[keyOf(month, row.leaseId)]?.values ?? (row.reading ? valuesOf(row.reading) : EMPTY)

export const waitingFor = (items: State['items'], month: string, leaseId: string) =>
  items[keyOf(month, leaseId)]

export function edit(queries: QueryClient, month: string, row: Row, patch: Partial<ReadingValues>): void {
  const key = keyOf(month, row.leaseId)
  const old = state.items[key]
  put(key, {
    ...old,
    month,
    leaseId: row.leaseId,
    values: { ...currentValues(state.items, month, row), ...patch },
    revision: old?.revision ?? row.reading?.revision ?? 0,
  })
  change({ status: state.status === 'idle' ? 'saving' : state.status })
  clearTimeout(timer)
  timer = setTimeout(() => flush(queries), AFTER_TYPING)
}

export function keepMine(queries: QueryClient, item: Waiting): void {
  const { other, ...mine } = item
  put(keyOf(item.month, item.leaseId), { ...mine, revision: other?.revision ?? item.revision })
  flush(queries)
}

export function takeOther(queries: QueryClient, item: Waiting): void {
  put(keyOf(item.month, item.leaseId), null)
  queries.invalidateQueries({ queryKey: ['billing'] })
}

/** Sends what is waiting, one after the other. Tries again by itself when it does not work. */
export async function flush(queries: QueryClient): Promise<void> {
  if (running) return
  running = true
  clearTimeout(timer)
  try {
    for (;;) {
      const entry = Object.entries(state.items).find(([, item]) => !item.other)
      if (!entry) return change({ status: 'idle' })
      const [key, item] = entry
      change({ status: 'saving' })
      try {
        await send(queries, key, item)
      } catch (error) {
        if (!(error instanceof ApiError)) throw error
        if (error.status === 401) {
          change({ status: 'idle' })
          return endSession(queries, true)
        }
        if (error.status !== 0 && error.status < 500) refused(queries, key, error)
        else {
          change({ status: error.status === 0 ? 'offline' : 'failed' })
          timer = setTimeout(() => flush(queries), RETRY)
          return
        }
      }
    }
  } finally {
    running = false
  }
}

async function send(queries: QueryClient, key: string, item: Waiting): Promise<void> {
  const sending = { ...item, sent: [...(item.sent ?? []), item.values].slice(-3) }
  put(key, sending)
  const body = { ...item.values, revision: item.revision }
  const row = await api<Row>('PUT', `/billing/${item.month}/readings/${item.leaseId}`, body)
  const { queryKey } = billingQuery(item.month)
  // A list that is still loading would bring the numbers from before.
  await queries.cancelQueries({ queryKey })
  queries.setQueryData(
    queryKey,
    (data) => data && { ...data, rows: data.rows.map((old) => (old.leaseId === row.leaseId ? row : old)) },
  )
  const now = state.items[key]
  // More was typed in the meantime.
  if (now && now !== sending) put(key, { ...now, revision: row.reading?.revision ?? 0 })
  else put(key, null)
}

function refused(queries: QueryClient, key: string, error: ApiError): void {
  const item = state.items[key]
  if (!item) return
  const other = error.details.current as Reading | undefined
  if (!other) {
    // The bill exists already or the tenant left, so nobody needs the number any more.
    put(key, null)
    queries.invalidateQueries({ queryKey: ['billing'] })
  } else if (item.sent?.some((sent) => isSame(sent, valuesOf(other))))
    put(key, { ...item, revision: other.revision })
  else put(key, { ...item, other })
}

const isSame = (a: ReadingValues, b: ReadingValues) =>
  (Object.keys(EMPTY) as (keyof ReadingValues)[]).every((key) => a[key] === b[key])
