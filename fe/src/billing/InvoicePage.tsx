import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { useState } from 'react'
import { useNavigate, useParams } from 'react-router'
import { ApiError, api } from '../api'
import { ReminderDialog } from '../drafts/ReminderDialog'
import { dateText, dayOf, dong, monthText, numberOf } from '../format'
import { explain } from '../texts'
import { Button, ButtonLink } from '../ui/Button'
import { Dialog } from '../ui/Dialog'
import { Card } from '../ui/Facts'
import { Field } from '../ui/Field'
import { Notice } from '../ui/Notice'
import { NumberField } from '../ui/NumberField'
import { LoadFailed, Loading, Page } from '../ui/Page'
import { Select } from '../ui/Select'
import { useForm } from '../ui/useForm'
import { InvoiceTag } from './InvoiceTag'
import { type Invoice, invoiceQuery, lineDetail, lineName } from './invoices'

export function InvoicePage() {
  const { id = '' } = useParams()
  const { data: invoice, error, isPending, refetch } = useQuery(invoiceQuery(id))
  const [open, setOpen] = useState<'adjust' | 'void' | 'cash' | 'remind' | null>(null)
  if (isPending) return <Loading />
  if (!invoice) return <LoadFailed error={error} onRetry={refetch} />
  const close = () => setOpen(null)
  return (
    <Page
      title={`Phòng ${invoice.room}`}
      back={`/thu-tien?thang=${invoice.month}`}
      action={!invoice.voidedAt && <InvoiceTag invoice={invoice} />}
    >
      {invoice.voidedAt && <Notice>Hóa đơn này đã hủy.</Notice>}
      <div className="flex flex-col gap-5">
        <Card>
          <p className="text-ink-soft">
            {monthText(invoice.month)}, {invoice.name}
          </p>
          <p className="mb-3 font-bold text-[32px] tabular-nums leading-tight">
            {invoice.total < 0 ? `Trả lại ${dong(-invoice.total)}` : dong(invoice.left || invoice.total)}
          </p>
          <dl className="divide-y divide-line">
            {invoice.lines.map((line) => (
              <div
                key={`${line.kind}-${line.label}-${line.amount}`}
                className="flex justify-between gap-4 py-2.5"
              >
                <dt className="flex-1">
                  {lineName(line, invoice.month)}
                  <span className="block text-ink-soft text-small tabular-nums">{lineDetail(line)}</span>
                </dt>
                <dd className="text-right font-semibold tabular-nums">{dong(line.amount)}</dd>
              </div>
            ))}
            <div className="flex justify-between gap-4 pt-3 pb-2.5 font-bold last:pb-0">
              <dt>Tổng</dt>
              <dd className="tabular-nums">{dong(invoice.total)}</dd>
            </div>
            {invoice.total > 0 && invoice.paid > 0 && invoice.paid !== invoice.total && (
              <PaidRows invoice={invoice} />
            )}
          </dl>
        </Card>
        <p className="text-ink-soft">Hạn đóng {dateText(invoice.dueOn)}</p>
        {invoice.replacedBy && (
          <ButtonLink to={`/hoa-don/${invoice.replacedBy}`}>Xem hóa đơn thay thế</ButtonLink>
        )}
        {invoice.older.map(({ id, month, left }) => (
          <ButtonLink key={id} to={`/hoa-don/${id}`}>
            {monthText(month)} còn thiếu {dong(left)}
          </ButtonLink>
        ))}
        {!invoice.voidedAt && invoice.left > 0 && (
          <>
            <Button look="primary" onClick={() => setOpen('cash')}>
              Đã thu tiền mặt
            </Button>
            <ButtonLink to={`/gui-hoa-don?hoa-don=${invoice.id}`}>
              {invoice.sentAt ? 'Gửi lại qua Zalo' : 'Gửi qua Zalo'}
            </ButtonLink>
            {invoice.sentAt && <Button onClick={() => setOpen('remind')}>Soạn tin nhắc</Button>}
          </>
        )}
        <History invoice={invoice} />
        {!invoice.voidedAt && invoice.paid === 0 && (
          <div className="grid grid-cols-2 gap-3">
            <Button onClick={() => setOpen('adjust')}>Giảm, thu thêm</Button>
            <Button onClick={() => setOpen('void')}>Hủy, nhập lại số</Button>
          </div>
        )}
      </div>
      {open === 'cash' && <CashDialog invoice={invoice} onClose={close} />}
      {open === 'remind' && <ReminderDialog invoice={invoice} onClose={close} />}
      {open === 'adjust' && <AdjustDialog invoice={invoice} onClose={close} />}
      {open === 'void' && <VoidDialog invoice={invoice} onClose={close} />}
    </Page>
  )
}

function PaidRows({ invoice: { paid, total, left } }: { invoice: Invoice }) {
  return (
    <>
      <div className="flex justify-between gap-4 py-2.5">
        <dt>Đã đóng</dt>
        <dd className="font-semibold tabular-nums">{dong(paid)}</dd>
      </div>
      <div className="flex justify-between gap-4 pt-3 font-bold">
        <dt>{left > 0 ? 'Còn lại' : 'Đóng dư'}</dt>
        <dd className="tabular-nums">{dong(Math.abs(total - paid))}</dd>
      </div>
    </>
  )
}

function History({ invoice }: { invoice: Invoice }) {
  const reload = useReload()
  const undo = useMutation({
    mutationFn: (paymentId: string) => api('POST', `/invoices/${invoice.id}/payments/${paymentId}/undo`),
    onSettled: reload,
  })
  return (
    <Card title="Lịch sử">
      {undo.error instanceof ApiError && <Notice look="warning">{explain(undo.error)}</Notice>}
      <dl className="divide-y divide-line">
        {invoice.payments.map(({ id, amount, method, paidOn, isUndone }) => (
          <div key={id} className="flex items-center justify-between gap-4 py-2.5">
            <dt className={`flex-1 ${isUndone ? 'text-ink-soft line-through' : ''}`}>
              {
                {
                  cash: 'Tiền mặt',
                  transfer: 'Chuyển khoản',
                  deposit: 'Trừ tiền cọc',
                  offset: 'Bù trừ khi trả phòng',
                  refund: 'Đã trả lại',
                }[method]
              }
              <span className="block text-ink-soft text-small">{dateText(paidOn)}</span>
            </dt>
            <dd className="text-right">
              <span className={`font-semibold tabular-nums ${isUndone ? 'text-ink-soft line-through' : ''}`}>
                {dong(amount)}
              </span>
              {(method === 'deposit' || method === 'offset') && !isUndone ? null : isUndone ? (
                <span className="block text-ink-soft text-small">Đã hoàn tác</span>
              ) : (
                <Button
                  look="link"
                  className="-my-1 ml-3"
                  busy={undo.isPending}
                  onClick={() => undo.mutate(id)}
                >
                  Hoàn tác
                </Button>
              )}
            </dd>
          </div>
        ))}
        {invoice.sentAt && (
          <div className="flex justify-between gap-4 py-2.5">
            <dt>Đã gửi</dt>
            <dd>{dayOf(invoice.sentAt)}</dd>
          </div>
        )}
        <div className="flex justify-between gap-4 py-2.5">
          <dt>Tạo hóa đơn</dt>
          <dd>{dayOf(invoice.createdAt)}</dd>
        </div>
      </dl>
    </Card>
  )
}

type Props = { invoice: Invoice; onClose: () => void }

function useReload() {
  const queries = useQueryClient()
  return () =>
    Promise.all(
      [['billing'], ['invoices'], ['prices'], ['bank'], ['overview'], ['refunds']].map((queryKey) =>
        queries.invalidateQueries({ queryKey }),
      ),
    )
}

function CashDialog({ invoice, onClose }: Props) {
  const reload = useReload()
  // The same for a second try, so that the API records the money once.
  const [paymentId] = useState(() => crypto.randomUUID())
  const form = useForm(
    async ({ amount }) => {
      await api('POST', `/invoices/${invoice.id}/cash`, { paymentId, amount: numberOf(amount) })
      await reload()
      onClose()
    },
    { amount: 'Nhập số tiền' },
  )
  return (
    <Dialog title={`Thu tiền mặt phòng ${invoice.room}`} onClose={onClose}>
      <form {...form.props}>
        {form.problem && <Notice look="warning">{form.problem}</Notice>}
        <NumberField name="amount" label="Số tiền" start={invoice.left} error={form.errors.amount} />
        <Button type="submit" look="primary" className="w-full" busy={form.busy}>
          Đã thu
        </Button>
      </form>
    </Dialog>
  )
}

function AdjustDialog({ invoice, onClose }: Props) {
  const navigate = useNavigate()
  const reload = useReload()
  const form = useForm(
    async ({ kind, label, amount }) => {
      const value = numberOf(amount)
      const { id } = await api<{ id: string }>('POST', `/invoices/${invoice.id}/adjust`, {
        label,
        amount: value && kind === 'less' ? -value : value,
      })
      await reload()
      navigate(`/hoa-don/${id}`, { replace: true })
      onClose()
    },
    { label: 'Nhập lý do', amount: 'Nhập số tiền' },
  )
  return (
    <Dialog title={`Sửa hóa đơn phòng ${invoice.room}`} onClose={onClose}>
      <form {...form.props}>
        {form.problem && <Notice look="warning">{form.problem}</Notice>}
        <Select name="kind" label="Thay đổi" options={{ less: 'Giảm tiền', more: 'Thu thêm' }} />
        <Field name="label" label="Lý do, người thuê sẽ thấy" error={form.errors.label} />
        <NumberField name="amount" label="Số tiền" error={form.errors.amount} />
        <Button type="submit" look="primary" className="w-full" busy={form.busy}>
          Hủy hóa đơn cũ, tạo mới
        </Button>
      </form>
    </Dialog>
  )
}

function VoidDialog({ invoice, onClose }: Props) {
  const navigate = useNavigate()
  const reload = useReload()
  const form = useForm(async () => {
    await api('POST', `/invoices/${invoice.id}/void`)
    await reload()
    navigate(`/chot-so/${invoice.month}`)
  })
  return (
    <Dialog title={`Hủy hóa đơn phòng ${invoice.room}?`} onClose={onClose}>
      <form {...form.props}>
        {form.problem && <Notice look="warning">{form.problem}</Notice>}
        <p className="mb-5">
          Số điện nước mở lại để sửa, rồi tạo hóa đơn mới. Tiền đã giảm hay thu thêm phải nhập lại.
        </p>
        <div className="grid grid-cols-2 gap-3">
          <Button onClick={onClose}>Không</Button>
          <Button type="submit" look="danger" busy={form.busy}>
            Hủy hóa đơn
          </Button>
        </div>
      </form>
    </Dialog>
  )
}
