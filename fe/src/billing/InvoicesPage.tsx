import { useQuery } from '@tanstack/react-query'
import { Link, useSearchParams } from 'react-router'
import { dong, monthText } from '../format'
import { Card } from '../ui/Facts'
import { Icon } from '../ui/icons'
import { List } from '../ui/List'
import { LoadFailed, Loading, Page } from '../ui/Page'
import { Select } from '../ui/Select'
import { billingMonth, recentMonths } from './billing'
import { type InvoiceSummary, invoicesQuery } from './invoices'

export function InvoicesPage() {
  const [search, setSearch] = useSearchParams()
  const month = search.get('thang') ?? billingMonth()
  const invoices = useQuery(invoicesQuery(month))
  return (
    <Page title="Hóa đơn">
      <Select
        name="month"
        label="Tháng"
        value={month}
        onChange={(event) => setSearch({ thang: event.target.value }, { replace: true })}
        options={Object.fromEntries(recentMonths().map((one) => [one, monthText(one)]))}
      />
      {invoices.isPending ? (
        <Loading />
      ) : invoices.data ? (
        <Invoices invoices={invoices.data} />
      ) : (
        <LoadFailed error={invoices.error} onRetry={invoices.refetch} />
      )}
    </Page>
  )
}

function Invoices({ invoices }: { invoices: InvoiceSummary[] }) {
  if (invoices.length === 0)
    return <p className="px-4 py-8 text-center text-ink-soft">Tháng này chưa có hóa đơn.</p>
  return (
    <div className="flex flex-col gap-4">
      <Card>
        <p className="text-ink-soft">{invoices.length} phòng</p>
        <p className="font-bold text-[32px] tabular-nums leading-tight">
          {dong(invoices.reduce((sum, { total }) => sum + total, 0))}
        </p>
      </Card>
      <List>
        {invoices.map(({ id, room, name, total }) => (
          <li key={id}>
            <Link
              to={`/hoa-don/${id}`}
              className="flex min-h-[60px] items-center gap-3 px-4 py-3 hover:bg-page"
            >
              <span className="min-w-0 flex-1">
                <b className="block font-semibold">Phòng {room}</b>
                <span className="text-ink-soft text-small">{name}</span>
              </span>
              <span className="font-semibold tabular-nums">{dong(total)}</span>
              <Icon name="next" />
            </Link>
          </li>
        ))}
      </List>
    </div>
  )
}
