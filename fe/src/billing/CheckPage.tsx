import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { Link, useNavigate, useParams } from 'react-router'
import { ApiError, api } from '../api'
import { dong, monthText, shortMonth, spacedNumber } from '../format'
import { explain } from '../texts'
import { Button } from '../ui/Button'
import { Footer } from '../ui/Footer'
import { Icon } from '../ui/icons'
import { LinkRow, List } from '../ui/List'
import { Notice } from '../ui/Notice'
import { LoadFailed, Loading, Page } from '../ui/Page'
import { billingQuery, highText, type Row, usedMonth } from './billing'
import { useQueue } from './queue'
import { SaveState } from './SaveState'

/** The last look before the bills are made, with what is unusual at the top. */
export function CheckPage() {
  const { month = '' } = useParams()
  const navigate = useNavigate()
  const queries = useQueryClient()
  const { items } = useQueue()
  const { data, error, isPending, refetch } = useQuery(billingQuery(month))
  const create = useMutation({
    mutationFn: (rows: Row[]) =>
      api('POST', `/billing/${month}/invoices`, {
        bills: rows.map(({ leaseId, bill }) => ({ leaseId, total: bill?.total })),
      }),
    onSettled: () =>
      Promise.all(
        [['billing'], ['invoices'], ['prices']].map((queryKey) => queries.invalidateQueries({ queryKey })),
      ),
    onSuccess: () => navigate('/gui-hoa-don'),
  })
  if (isPending) return <Loading />
  if (!data) return <LoadFailed error={error} onRetry={refetch} />

  const isOdd = ({ high, unbilled }: Row) => Number(high.length > 0 || unbilled !== null)
  const ready = data.rows.filter(({ bill }) => bill).sort((a, b) => isOdd(b) - isOdd(a))
  const missing = data.rows.filter(({ bill, invoice, isLocked }) => !bill && !invoice && !isLocked)
  const total = ready.reduce((sum, { bill }) => sum + (bill?.total ?? 0), 0)
  const isWaiting = Object.values(items).some((item) => item.month === month)
  const readings = `/chot-so/${month}`
  return (
    <Page title="Kiểm tra trước khi tạo" back={readings}>
      <SaveState />
      {create.error instanceof ApiError && <Notice look="warning">{explain(create.error)}</Notice>}
      {!data.hasPrices && (
        <div className="mb-4">
          <List>
            <LinkRow
              to="/cai-dat/gia"
              title="Chưa có giá điện, nước"
              detail="Nhập giá trước khi tạo hóa đơn"
            />
          </List>
        </div>
      )}
      <p className="font-bold text-[32px] tabular-nums leading-tight">{dong(total)}</p>
      <p className="mb-5 text-ink-soft">
        {ready.length} phòng, hóa đơn {monthText(month).toLowerCase()}. Tiền phòng {shortMonth(month)}, điện
        nước {shortMonth(usedMonth(month))}.
      </p>
      {data.hasPrices && missing.length > 0 && (
        <div className="mb-4">
          <List>
            <LinkRow
              to={readings}
              title={`${missing.length} phòng chưa đủ số`}
              detail={missing.map(({ room }) => room).join(', ')}
            />
          </List>
        </div>
      )}
      {ready.length > 0 && (
        <List>
          {ready.map((row) => (
            <ReadyRow key={row.leaseId} month={month} row={row} />
          ))}
        </List>
      )}
      {ready.length > 0 && (
        <Footer>
          <Button
            look="primary"
            busy={create.isPending}
            disabled={isWaiting}
            onClick={() => create.mutate(ready)}
          >
            {create.isPending ? 'Đang tạo' : 'Tạo'} {ready.length} hóa đơn
          </Button>
        </Footer>
      )}
    </Page>
  )
}

function ReadyRow({ month, row }: { month: string; row: Row }) {
  const { used, bill } = row
  const content = (
    <>
      <span className="min-w-0 flex-1">
        <b className="block font-semibold">Phòng {row.room}</b>
        <span className="block text-ink-soft text-small tabular-nums">
          {row.isNew
            ? 'Mới vào, chỉ có tiền phòng'
            : `${spacedNumber(used.electricity ?? 0)} kWh, ${spacedNumber(used.water ?? 0)} khối`}
          {row.leftOn && ', đã trả phòng'}
        </span>
        {row.high.map((high) => (
          <span key={high.kind} className="block font-semibold text-partial text-small">
            {highText(high)}
          </span>
        ))}
        {row.unbilled && (
          <span className="block font-semibold text-partial text-small">
            {monthText(row.unbilled)} chưa có hóa đơn. Tạo tháng này thì không tạo tháng đó được nữa.
          </span>
        )}
      </span>
      <span className="font-semibold tabular-nums">{dong(bill?.total ?? 0)}</span>
    </>
  )
  const look = 'flex min-h-[60px] items-center gap-3 px-4 py-3'
  // The numbers of somebody who came or left belong to their lease.
  if (row.leftOn || row.isNew) return <li className={look}>{content}</li>
  return (
    <li>
      <Link to={`/chot-so/${month}?phong=${row.leaseId}`} className={`${look} hover:bg-page`}>
        {content}
        <Icon name="next" />
      </Link>
    </li>
  )
}
