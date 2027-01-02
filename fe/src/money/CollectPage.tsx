import { useQuery } from '@tanstack/react-query'
import { Link, useSearchParams } from 'react-router'
import { billingMonth, billMonths } from '../billing/billing'
import { InvoiceTag } from '../billing/InvoiceTag'
import { type InvoiceSummary, invoicesQuery, unpaidQuery } from '../billing/invoices'
import { dayOf, dong, monthText } from '../format'
import { ButtonLink } from '../ui/Button'
import { Card } from '../ui/Facts'
import { Icon } from '../ui/icons'
import { LinkRow, List } from '../ui/List'
import { Notice } from '../ui/Notice'
import { LoadFailed, Loading, Page } from '../ui/Page'
import { Progress } from '../ui/Progress'
import { Select } from '../ui/Select'
import { Tabs } from '../ui/Tabs'
import { bankQuery, isBankSilent, type Transaction } from './bank'
import { RefundsCard } from './RefundsCard'

// Transfers arrive while the page is open.
const LIVE = { refetchInterval: 30_000 }
type Tab = 'due' | 'paid' | 'unclear'

export function CollectPage() {
  const [search, setSearch] = useSearchParams()
  const month = search.get('thang') ?? billingMonth()
  const tab = (search.get('xem') ?? 'due') as Tab
  const change = (values: Record<string, string>) =>
    setSearch({ ...Object.fromEntries(search), ...values }, { replace: true })
  const invoices = useQuery({ ...invoicesQuery(month), ...LIVE })
  const unpaid = useQuery({ ...unpaidQuery, ...LIVE })
  const bank = useQuery({ ...bankQuery, ...LIVE })
  if (invoices.isPending || unpaid.isPending || bank.isPending) return <Loading />
  for (const { data, error, refetch } of [invoices, unpaid, bank])
    if (!data) return <LoadFailed error={error ?? new Error('No data')} onRetry={refetch} />
  if (!invoices.data || !unpaid.data || !bank.data) return null

  const { unclear, ignored, checkedAt } = bank.data
  const paid = invoices.data.filter(({ left }) => left === 0)
  const total = invoices.data.reduce((sum, one) => sum + one.total, 0)
  const left = invoices.data.reduce((sum, one) => sum + one.left, 0)
  const due = [...unpaid.data].sort((a, b) => (a.dueOn < b.dueOn ? -1 : a.dueOn > b.dueOn ? 1 : 0))
  const unsent = due.filter(({ sentAt }) => !sentAt).length
  return (
    <Page title="Thu tiền">
      {isBankSilent(checkedAt) && (
        <Notice look="warning">
          Không kiểm tra được ngân hàng từ {dayOf(checkedAt ?? '')}. Tiền chuyển khoản có thể chưa được ghi.
          Báo người hỗ trợ.
        </Notice>
      )}
      <Select
        name="month"
        label="Tháng"
        value={month}
        onChange={(event) => change({ thang: event.target.value })}
        options={Object.fromEntries(billMonths().map((one) => [one, monthText(one)]))}
      />
      <div className="mb-4">
        <Card>
          <p className="text-ink-soft">Đã thu {monthText(month).toLowerCase()}</p>
          <p className="font-bold text-[32px] tabular-nums leading-tight">{dong(total - left)}</p>
          <Progress value={total ? (total - left) / total : 0} />
          <p className="mt-2 text-ink-soft tabular-nums">
            Còn {dong(left)}, {invoices.data.length} hóa đơn
          </p>
        </Card>
      </div>
      {unsent > 0 && (
        <ButtonLink look="primary" to="/gui-hoa-don" className="mb-4 w-full">
          Gửi {unsent} hóa đơn
        </ButtonLink>
      )}
      <RefundsCard />
      <Tabs
        active={tab}
        onChange={(key) => change({ xem: key })}
        tabs={[
          { key: 'due', label: 'Chưa đóng', count: due.length },
          { key: 'paid', label: 'Đã đóng', count: paid.length },
          { key: 'unclear', label: 'Chưa rõ phòng', count: unclear.length },
        ]}
      />
      {tab === 'due' && <Invoices invoices={due} month={month} />}
      {tab === 'paid' && <Invoices invoices={paid} month={month} />}
      {tab === 'unclear' && <Transactions unclear={unclear} ignored={ignored} />}
    </Page>
  )
}

const Empty = () => <p className="px-4 py-8 text-center text-ink-soft">Không có khoản nào.</p>

function Invoices({ invoices, month }: { invoices: InvoiceSummary[]; month: string }) {
  if (invoices.length === 0) return <Empty />
  return (
    <List>
      {invoices.map((invoice) => (
        <li key={invoice.id}>
          <Link
            to={`/hoa-don/${invoice.id}`}
            className="flex min-h-[60px] items-center gap-3 px-4 py-3 hover:bg-page"
          >
            <span className="min-w-0 flex-1">
              <b className="block font-semibold">Phòng {invoice.room}</b>
              <span className="text-ink-soft text-small">
                {invoice.name}
                {invoice.month !== month && `, ${monthText(invoice.month).toLowerCase()}`}
              </span>
            </span>
            <span className="text-right">
              <span className="block font-semibold tabular-nums">{dong(invoice.left || invoice.total)}</span>
              <InvoiceTag invoice={invoice} />
            </span>
            <Icon name="next" />
          </Link>
        </li>
      ))}
    </List>
  )
}

function Transactions({ unclear, ignored }: { unclear: Transaction[]; ignored: Transaction[] }) {
  const rows = (transactions: Transaction[]) => (
    <List>
      {transactions.map(({ id, left, content, receivedAt }) => (
        <LinkRow
          key={id}
          to={`/khoan-tien/${id}`}
          title={dong(left)}
          detail={`${dayOf(receivedAt)}, ${content || 'không có nội dung'}`}
        />
      ))}
    </List>
  )
  return (
    <>
      {unclear.length > 0 ? rows(unclear) : <Empty />}
      {ignored.length > 0 && (
        <details className="mt-5">
          <summary className="flex min-h-12 cursor-pointer items-center font-semibold text-primary">
            Không phải tiền trọ ({ignored.length})
          </summary>
          {rows(ignored)}
        </details>
      )}
    </>
  )
}
