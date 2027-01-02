import { useQueries, useQuery } from '@tanstack/react-query'
import { billingQuery } from '../billing/billing'
import { unpaidQuery } from '../billing/invoices'
import { bankQuery } from '../money/bank'
import { refundsQuery } from '../money/refunds'
import { leasesQuery, roomsQuery } from '../rooms/rooms'
import { type Task, taskMonths, tasksOf } from './tasks'

/** What there is to do. `tasks` is missing while it loads, or when something in it failed. */
export function useTasks(): { tasks?: Task[]; error: Error | null; refetch: () => void } {
  const rooms = useQuery(roomsQuery)
  const leases = useQuery(leasesQuery)
  const months = taskMonths()
  const billing = useQueries({ queries: months.map(billingQuery) })
  const unpaid = useQuery(unpaidQuery)
  const bank = useQuery(bankQuery)
  const refunds = useQuery(refundsQuery)
  const all = [rooms, leases, unpaid, bank, refunds, ...billing]
  const refetch = () => {
    for (const query of all) if (!query.data) query.refetch()
  }
  const error = all.find((query) => !query.data && query.error)?.error ?? null
  if (
    !rooms.data ||
    !leases.data ||
    !unpaid.data ||
    !bank.data ||
    !refunds.data ||
    billing.some(({ data }) => !data)
  )
    return { error, refetch }
  const tasks = tasksOf({
    rooms: rooms.data,
    leases: leases.data,
    unpaid: unpaid.data,
    unclear: bank.data.unclear.length,
    refunds: refunds.data,
    billing: Object.fromEntries(
      months.flatMap((month, i) => (billing[i]?.data ? [[month, billing[i].data]] : [])),
    ),
  })
  return { tasks, error: null, refetch }
}
