import { useQuery, useQueryClient } from '@tanstack/react-query'
import { useState } from 'react'
import { useNavigate, useParams } from 'react-router'
import { api } from '../api'
import { dateText, dong, monthText, numberOf } from '../format'
import { Button, ButtonLink } from '../ui/Button'
import { Dialog } from '../ui/Dialog'
import { Card } from '../ui/Facts'
import { Field } from '../ui/Field'
import { Notice } from '../ui/Notice'
import { NumberField } from '../ui/NumberField'
import { LoadFailed, Loading, Page } from '../ui/Page'
import { Select } from '../ui/Select'
import { useForm } from '../ui/useForm'
import { type Invoice, invoiceQuery, lineDetail, lineName } from './invoices'

export function InvoicePage() {
  const { id = '' } = useParams()
  const { data: invoice, error, isPending, refetch } = useQuery(invoiceQuery(id))
  const [open, setOpen] = useState<'adjust' | 'void' | null>(null)
  if (isPending) return <Loading />
  if (!invoice) return <LoadFailed error={error} onRetry={refetch} />
  const close = () => setOpen(null)
  return (
    <Page title={`Phòng ${invoice.room}`} back={`/thu-tien?thang=${invoice.month}`}>
      {invoice.voidedAt && <Notice>Hóa đơn này đã hủy.</Notice>}
      <div className="flex flex-col gap-5">
        <Card>
          <p className="text-ink-soft">
            {monthText(invoice.month)}, {invoice.name}
          </p>
          <p className="mb-3 font-bold text-[32px] tabular-nums leading-tight">{dong(invoice.total)}</p>
          <dl className="divide-y divide-line">
            {invoice.lines.map((line) => (
              <div
                key={`${line.kind}-${line.label}-${line.amount}`}
                className="flex justify-between gap-4 py-2.5"
              >
                <dt className="flex-1">
                  {lineName(line)}
                  <span className="block text-ink-soft text-small tabular-nums">{lineDetail(line)}</span>
                </dt>
                <dd className="text-right font-semibold tabular-nums">{dong(line.amount)}</dd>
              </div>
            ))}
            <div className="flex justify-between gap-4 pt-3 font-bold">
              <dt>Tổng</dt>
              <dd className="tabular-nums">{dong(invoice.total)}</dd>
            </div>
          </dl>
        </Card>
        <p className="text-ink-soft">Hạn đóng {dateText(invoice.dueOn)}</p>
        {invoice.replacedBy && (
          <ButtonLink to={`/hoa-don/${invoice.replacedBy}`}>Xem hóa đơn thay thế</ButtonLink>
        )}
        {!invoice.voidedAt && (
          <div className="grid grid-cols-2 gap-3">
            <Button onClick={() => setOpen('adjust')}>Giảm, thu thêm</Button>
            <Button onClick={() => setOpen('void')}>Hủy, nhập lại số</Button>
          </div>
        )}
      </div>
      {open === 'adjust' && <AdjustDialog invoice={invoice} onClose={close} />}
      {open === 'void' && <VoidDialog invoice={invoice} onClose={close} />}
    </Page>
  )
}

type Props = { invoice: Invoice; onClose: () => void }

function useReload() {
  const queries = useQueryClient()
  return () =>
    Promise.all(
      [['billing'], ['invoices'], ['prices']].map((queryKey) => queries.invalidateQueries({ queryKey })),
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
