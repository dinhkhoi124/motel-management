import { useQueries, useQuery } from '@tanstack/react-query'
import { billingQuery } from '../billing/billing'
import { unpaidQuery } from '../billing/invoices'
import { bankQuery } from '../money/bank'
import { leasesQuery, roomsQuery } from '../rooms/rooms'
import { ButtonLink } from '../ui/Button'
import { Card } from '../ui/Facts'
import { LinkRow, List } from '../ui/List'
import { LoadFailed, Loading, Page } from '../ui/Page'
import { Progress } from '../ui/Progress'
import { taskMonths, tasksOf } from './tasks'

/** The next thing to do is large. The rest waits below it. */
export function TasksPage() {
  const rooms = useQuery(roomsQuery)
  const leases = useQuery(leasesQuery)
  const months = taskMonths()
  const billing = useQueries({ queries: months.map(billingQuery) })
  const unpaid = useQuery(unpaidQuery)
  const bank = useQuery(bankQuery)
  const all = [rooms, leases, unpaid, bank, ...billing]
  if (all.some(({ isPending }) => isPending)) return <Loading />
  const failed = all.find(({ data }) => !data)
  if (failed?.error || !rooms.data || !leases.data || !unpaid.data || !bank.data)
    return (
      <LoadFailed
        error={failed?.error ?? new Error('No data')}
        onRetry={() => {
          for (const query of all) if (!query.data) query.refetch()
        }}
      />
    )
  const [first, ...others] = tasksOf({
    rooms: rooms.data,
    leases: leases.data,
    unpaid: unpaid.data,
    unclear: bank.data.unclear.length,
    billing: Object.fromEntries(
      months.flatMap((month, i) => (billing[i]?.data ? [[month, billing[i].data]] : [])),
    ),
  })
  return (
    <Page title="Việc cần làm">
      {!first ? (
        <p className="px-4 py-8 text-center text-ink-soft">Không còn việc nào.</p>
      ) : (
        <div className="flex flex-col gap-5">
          <Card>
            <p className="font-bold text-[24px] leading-tight">{first.title}</p>
            <p className="mt-1 text-ink-soft">{first.detail}</p>
            {first.progress !== undefined && <Progress value={first.progress} />}
            <ButtonLink look="primary" to={first.to} className="mt-5 w-full">
              {first.button}
            </ButtonLink>
          </Card>
          {others.length > 0 && (
            <List>
              {others.map(({ title, detail, to }) => (
                <LinkRow key={title} to={to} title={title} detail={detail} />
              ))}
            </List>
          )}
        </div>
      )}
    </Page>
  )
}
