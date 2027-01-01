import { useQueries, useQuery } from '@tanstack/react-query'
import { billingQuery } from '../billing/billing'
import { leasesQuery, roomsQuery } from '../rooms/rooms'
import { ButtonLink } from '../ui/Button'
import { Card } from '../ui/Facts'
import { LinkRow, List } from '../ui/List'
import { LoadFailed, Loading, Page } from '../ui/Page'
import { taskMonths, tasksOf } from './tasks'

/** The next thing to do is large. The rest waits below it. */
export function TasksPage() {
  const rooms = useQuery(roomsQuery)
  const leases = useQuery(leasesQuery)
  const months = taskMonths()
  const billing = useQueries({ queries: months.map(billingQuery) })
  const all = [rooms, leases, ...billing]
  if (all.some(({ isPending }) => isPending)) return <Loading />
  const failed = all.find(({ data }) => !data)
  if (failed?.error || !rooms.data || !leases.data)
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
            {first.progress !== undefined && (
              <div
                role="img"
                aria-label={`Đã xong ${Math.round(first.progress * 100)}%`}
                className="mt-4 h-2.5 overflow-hidden rounded-full bg-unpaid-soft"
              >
                <div className="h-full bg-primary" style={{ width: `${first.progress * 100}%` }} />
              </div>
            )}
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
