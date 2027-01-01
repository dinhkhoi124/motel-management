import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { useState } from 'react'
import { useNavigate, useParams } from 'react-router'
import { ApiError, api } from '../api'
import { type InvoiceSummary, unpaidQuery } from '../billing/invoices'
import { dayOf, dong, monthText, numberOf } from '../format'
import { explain } from '../texts'
import { Button } from '../ui/Button'
import { Dialog } from '../ui/Dialog'
import { Card, Fact, Facts } from '../ui/Facts'
import { List } from '../ui/List'
import { Notice } from '../ui/Notice'
import { NumberField } from '../ui/NumberField'
import { LoadFailed, Loading, NotFound, Page } from '../ui/Page'
import { Tag } from '../ui/Tag'
import { useForm } from '../ui/useForm'
import { bankQuery, type Transaction } from './bank'

const BACK = '/thu-tien?xem=unclear'

export function TransactionPage() {
  const { id } = useParams()
  const navigate = useNavigate()
  const queries = useQueryClient()
  const bank = useQuery(bankQuery)
  const unpaid = useQuery(unpaidQuery)
  const [chosen, setChosen] = useState<InvoiceSummary>()
  const done = async () => {
    navigate(BACK, { replace: true })
    await Promise.all(
      [['bank'], ['invoices'], ['overview']].map((queryKey) => queries.invalidateQueries({ queryKey })),
    )
  }
  const mark = useMutation({
    mutationFn: (action: 'ignore' | 'restore') => api('POST', `/bank/${id}/${action}`),
    onSuccess: done,
  })
  if (bank.isPending || unpaid.isPending) return <Loading />
  if (!bank.data) return <LoadFailed error={bank.error} onRetry={bank.refetch} />
  if (!unpaid.data) return <LoadFailed error={unpaid.error} onRetry={unpaid.refetch} />
  const isIgnored = bank.data.ignored.some((one) => one.id === id)
  const transaction = [...bank.data.unclear, ...bank.data.ignored].find((one) => one.id === id)
  if (!transaction) return <NotFound />
  const { amount, left, content, receivedAt } = transaction
  const fits = (invoice: InvoiceSummary) => Number(invoice.left === left)
  const invoices = [...unpaid.data].sort((a, b) => fits(b) - fits(a))
  return (
    <Page title="Tiền này của phòng nào?" back={BACK}>
      {mark.error instanceof ApiError && <Notice look="warning">{explain(mark.error)}</Notice>}
      <div className="flex flex-col gap-5">
        <Card>
          <p className="mb-2.5 font-bold text-[32px] tabular-nums leading-tight">{dong(left)}</p>
          <Facts>
            {left < amount && <Fact label="Tổng khoản chuyển">{dong(amount)}</Fact>}
            <Fact label="Ngày">{dayOf(receivedAt)}</Fact>
            <Fact label="Nội dung">
              <span className="[overflow-wrap:anywhere]">{content || 'Không có'}</span>
            </Fact>
          </Facts>
        </Card>
        {invoices.length > 0 && (
          <List>
            {invoices.map((invoice) => (
              <li key={invoice.id}>
                <button
                  type="button"
                  onClick={() => setChosen(invoice)}
                  className="flex min-h-[60px] w-full items-center gap-3 px-4 py-3 text-left hover:bg-page"
                >
                  <span className="min-w-0 flex-1">
                    <b className="block font-semibold">Phòng {invoice.room}</b>
                    <span className="text-ink-soft text-small">
                      {invoice.name}, {monthText(invoice.month).toLowerCase()}
                    </span>
                  </span>
                  <span className="text-right">
                    <span className="block font-semibold tabular-nums">{dong(invoice.left)}</span>
                    {invoice.left === left && <Tag look="paid">Khớp số tiền</Tag>}
                  </span>
                </button>
              </li>
            ))}
          </List>
        )}
        <Button busy={mark.isPending} onClick={() => mark.mutate(isIgnored ? 'restore' : 'ignore')}>
          {isIgnored ? 'Đưa lại vào Chưa rõ phòng' : 'Không phải tiền trọ'}
        </Button>
      </div>
      {chosen && (
        <AssignDialog
          transaction={transaction}
          invoice={chosen}
          onDone={done}
          onClose={() => setChosen(undefined)}
        />
      )}
    </Page>
  )
}

function AssignDialog(props: {
  transaction: Transaction
  invoice: InvoiceSummary
  onDone: () => Promise<void>
  onClose: () => void
}) {
  const { transaction, invoice } = props
  const form = useForm(
    async ({ amount }) => {
      const body = { invoiceId: invoice.id, amount: numberOf(amount) }
      await api('POST', `/bank/${transaction.id}/assign`, body)
      await props.onDone()
    },
    { amount: 'Nhập số tiền' },
  )
  return (
    <Dialog title={`Ghi cho phòng ${invoice.room}`} onClose={props.onClose}>
      <form {...form.props}>
        {form.problem && <Notice look="warning">{form.problem}</Notice>}
        <p className="mb-4">
          Phòng này còn thiếu {dong(invoice.left)}. Phần dư trừ vào tháng khác của cùng người thuê.
        </p>
        <NumberField name="amount" label="Số tiền" start={transaction.left} error={form.errors.amount} />
        <Button type="submit" look="primary" className="w-full" busy={form.busy}>
          Ghi đã đóng
        </Button>
      </form>
    </Dialog>
  )
}
