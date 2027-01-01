import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { useState } from 'react'
import { useSearchParams } from 'react-router'
import { ApiError, api } from '../api'
import { recentMonths } from '../billing/billing'
import { dateText, dong, monthText, numberOf, spacedNumber, today } from '../format'
import { overviewQuery } from '../overview/overview'
import { PeriodStepper } from '../overview/PeriodStepper'
import { explain } from '../texts'
import { Button, ButtonLink } from '../ui/Button'
import { Dialog } from '../ui/Dialog'
import { Card, Fact, Facts } from '../ui/Facts'
import { Field } from '../ui/Field'
import { Notice } from '../ui/Notice'
import { NumberField } from '../ui/NumberField'
import { LoadFailed, Loading, Page } from '../ui/Page'
import { Progress } from '../ui/Progress'
import { Select } from '../ui/Select'
import { useForm } from '../ui/useForm'
import {
  CATEGORY_NAMES,
  type Category,
  type Expense,
  electricityQuery,
  expensesQuery,
  highPriceText,
  isTooHigh,
} from './expenses'

/** From this yearly revenue on, a family business pays tax. */
const TAX_FROM = 1_000_000_000

export function MoneyPage() {
  const [search, setSearch] = useSearchParams()
  const newest = useQuery({ ...overviewQuery(), enabled: !search.has('thang') })
  const month = search.get('thang') ?? newest.data?.period
  if (month) return <Month month={month} onChange={(thang) => setSearch({ thang }, { replace: true })} />
  return newest.error ? <LoadFailed error={newest.error} onRetry={newest.refetch} /> : <Loading />
}

function Month({ month, onChange }: { month: string; onChange: (month: string) => void }) {
  const [adding, setAdding] = useState(false)
  const [chosen, setChosen] = useState<Expense>()
  const overview = useQuery(overviewQuery(month))
  const expenses = useQuery(expensesQuery(month))
  if (overview.isPending || expenses.isPending) return <Loading />
  if (!overview.data) return <LoadFailed error={overview.error} onRetry={overview.refetch} />
  if (!expenses.data) return <LoadFailed error={expenses.error} onRetry={expenses.refetch} />
  const { received, spent } = overview.data
  return (
    <Page title="Thu chi">
      <PeriodStepper period={month} onChange={onChange} />
      <div className="flex flex-col gap-5">
        <Card>
          <p className="text-ink-soft">{received < spent ? 'Lỗ' : 'Lời'}</p>
          <p className="mb-2 font-bold text-[32px] tabular-nums leading-tight">
            {dong(Math.abs(received - spent))}
          </p>
          <Facts>
            <Fact label="Đã thu">{dong(received)}</Fact>
            <Fact label="Đã chi">{dong(spent)}</Fact>
          </Facts>
        </Card>
        <Card title="Khoản chi">
          <ul className="divide-y divide-line">
            {expenses.data.map((expense) => (
              <li key={expense.id}>
                <button
                  type="button"
                  onClick={() => setChosen(expense)}
                  className="flex min-h-12 w-full items-center justify-between gap-4 py-2.5 text-left"
                >
                  <span className="min-w-0 flex-1">
                    {CATEGORY_NAMES[expense.category]}
                    <span className="block text-ink-soft text-small">
                      {[dateText(expense.spentOn), expense.note].filter(Boolean).join(', ')}
                    </span>
                  </span>
                  <span className="font-semibold tabular-nums">{dong(expense.amount)}</span>
                </button>
              </li>
            ))}
          </ul>
          {expenses.data.length === 0 && <p className="text-ink-soft">Chưa có khoản chi.</p>}
          <Button look="primary" className="mt-4 w-full" onClick={() => setAdding(true)}>
            Thêm khoản chi
          </Button>
        </Card>
        <ElectricityCard />
        <YearCard year={month.slice(0, 4)} />
      </div>
      {adding && <AddDialog month={month} onClose={() => setAdding(false)} />}
      {chosen && <ExpenseDialog expense={chosen} onClose={() => setChosen(undefined)} />}
    </Page>
  )
}

function ElectricityCard() {
  const electricity = useQuery(electricityQuery).data?.electricity
  if (!electricity)
    return (
      <Card title="Tiền điện">
        <p className="text-ink-soft">
          Thêm khoản chi Điện lực kèm số kWh trên hóa đơn để so với giá đang thu.
        </p>
      </Card>
    )
  const { month, amount, kwh, average, price, sold } = electricity
  return (
    <Card title={`Tiền điện ${monthText(month).toLowerCase()}`}>
      {isTooHigh(electricity) && <Notice look="warning">{highPriceText(electricity)}</Notice>}
      <Facts>
        <Fact label="Hóa đơn điện lực">{dong(amount)}</Fact>
        <Fact label="Điện lực đo">{spacedNumber(kwh)} kWh</Fact>
        <Fact label="Trung bình mỗi kWh">{dong(average)}</Fact>
        {price !== null && <Fact label="Giá đang thu">{dong(price)}</Fact>}
        <Fact label="Người thuê trả">{dong(sold.amount)}</Fact>
        <Fact label="Người thuê dùng">{spacedNumber(sold.kwh)} kWh</Fact>
      </Facts>
      <ButtonLink look="link" to="/cai-dat/gia">
        Xem giá điện
      </ButtonLink>
    </Card>
  )
}

/** Counted by the day the money came in, because that is what the tax office asks for. */
function YearCard({ year }: { year: string }) {
  const { data } = useQuery(overviewQuery(`${year}-01-01_${year}-12-31`))
  if (!data) return null
  return (
    <Card title={`Tổng thu năm ${year}`}>
      <p className="font-bold text-[32px] tabular-nums leading-tight">{dong(data.received)}</p>
      <Progress value={Math.min(1, Math.max(0, data.received / TAX_FROM))} />
      <p className="mt-3 text-ink-soft text-small">
        {data.received > TAX_FROM
          ? 'Trên 1 tỷ đồng một năm, có thể phải nộp thuế. Hỏi cơ quan thuế.'
          : 'Dưới mức phải nộp thuế là 1 tỷ đồng một năm.'}{' '}
        Nhớ thông báo doanh thu trước 31/01/{Number(year) + 1}.
      </p>
    </Card>
  )
}

const useReload = () => {
  const queries = useQueryClient()
  return () =>
    Promise.all([['expenses'], ['overview']].map((queryKey) => queries.invalidateQueries({ queryKey })))
}

function AddDialog({ month, onClose }: { month: string; onClose: () => void }) {
  const reload = useReload()
  const [category, setCategory] = useState<Category>('repair')
  // The same for a second try, so that the API records it once.
  const [id] = useState(() => crypto.randomUUID())
  const form = useForm(
    async (values) => {
      const { spentOn, note } = values
      const kwh = category === 'electricity' ? (numberOf(values.kwh) ?? null) : null
      const body = { id, month: values.month, category, spentOn, note, kwh }
      await api('POST', '/expenses', { ...body, amount: numberOf(values.amount) })
      await reload()
      onClose()
    },
    { amount: 'Nhập số tiền', spentOn: 'Chọn ngày chi' },
  )
  const months = [...new Set([month, today().slice(0, 7), ...recentMonths()])].sort().reverse()
  return (
    <Dialog title="Thêm khoản chi" onClose={onClose}>
      <form {...form.props}>
        {form.problem && <Notice look="warning">{form.problem}</Notice>}
        <Select
          name="category"
          label="Loại"
          options={CATEGORY_NAMES}
          value={category}
          onChange={(event) => setCategory(event.target.value as Category)}
        />
        <NumberField name="amount" label="Số tiền" error={form.errors.amount} />
        {category === 'electricity' && (
          <NumberField name="kwh" label="Số kWh trên hóa đơn, nếu có" error={form.errors.kwh} />
        )}
        <Select
          name="month"
          label="Tính cho tháng"
          defaultValue={month}
          options={Object.fromEntries(months.map((one) => [one, monthText(one)]))}
          error={form.errors.month}
        />
        <Field
          name="spentOn"
          type="date"
          label="Ngày chi"
          defaultValue={today()}
          error={form.errors.spentOn}
        />
        <Field name="note" label="Ghi chú, nếu cần" error={form.errors.note} />
        <Button type="submit" look="primary" className="w-full" busy={form.busy}>
          Thêm
        </Button>
      </form>
    </Dialog>
  )
}

function ExpenseDialog({ expense, onClose }: { expense: Expense; onClose: () => void }) {
  const reload = useReload()
  const remove = useMutation({
    mutationFn: () => api('POST', `/expenses/${expense.id}/void`),
    onSuccess: async () => {
      await reload()
      onClose()
    },
  })
  return (
    <Dialog title={CATEGORY_NAMES[expense.category]} onClose={onClose}>
      {remove.error instanceof ApiError && <Notice look="warning">{explain(remove.error)}</Notice>}
      <Facts>
        <Fact label="Số tiền">{dong(expense.amount)}</Fact>
        {expense.kwh && <Fact label="Số kWh">{spacedNumber(expense.kwh)}</Fact>}
        <Fact label="Ngày chi">{dateText(expense.spentOn)}</Fact>
        {expense.note && <Fact label="Ghi chú">{expense.note}</Fact>}
      </Facts>
      <p className="mt-4 mb-3 text-ink-soft text-small">Ghi sai thì gạch bỏ rồi thêm lại khoản đúng.</p>
      <Button look="danger" className="w-full" busy={remove.isPending} onClick={() => remove.mutate()}>
        Gạch bỏ
      </Button>
    </Dialog>
  )
}
