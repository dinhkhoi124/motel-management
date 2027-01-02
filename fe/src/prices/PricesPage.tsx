import { useQuery, useQueryClient } from '@tanstack/react-query'
import { useState } from 'react'
import { api } from '../api'
import { dong, monthText, numberOf } from '../format'
import { electricityQuery, highPriceText, isTooHigh } from '../money/expenses'
import { Button } from '../ui/Button'
import { Card, Fact, Facts } from '../ui/Facts'
import { Notice } from '../ui/Notice'
import { NumberField } from '../ui/NumberField'
import { LoadFailed, Loading, Page } from '../ui/Page'
import { Select } from '../ui/Select'
import { useForm } from '../ui/useForm'

interface PriceList {
  month: string
  electricity: number
  water: number
  trash: number
  internet: number
}

const LABELS = {
  electricity: 'Điện, mỗi kWh',
  water: 'Nước, mỗi khối',
  trash: 'Rác, mỗi phòng',
  internet: 'Wifi, mỗi phòng',
}
const KINDS = Object.keys(LABELS) as (keyof typeof LABELS)[]

export function PricesPage() {
  const prices = useQuery({
    queryKey: ['prices'],
    queryFn: () => api<{ months: string[]; lists: PriceList[] }>('GET', '/prices'),
  })
  const electricity = useQuery(electricityQuery).data?.electricity
  const [chosen, setChosen] = useState<string>()
  if (prices.isPending) return <Loading />
  if (!prices.data) return <LoadFailed error={prices.error} onRetry={prices.refetch} />
  const { months, lists } = prices.data
  // The first prices are for the oldest open month, and a change is usually for the next one.
  const month = chosen ?? (lists.length ? months.at(-1) : months[0]) ?? ''
  const current = lists.find((list) => list.month <= month)
  return (
    <Page title="Giá điện, nước, phí" back="/cai-dat">
      <div className="flex flex-col gap-5">
        {electricity && isTooHigh(electricity) && (
          <Notice look="warning">{highPriceText(electricity)}</Notice>
        )}
        <PricesForm key={month} month={month} months={months} current={current} onMonth={setChosen} />
        {lists.map((list) => (
          <Card key={list.month} title={`Từ ${monthText(list.month).toLowerCase()}`}>
            <Facts>
              {KINDS.map((kind) => (
                <Fact key={kind} label={LABELS[kind]}>
                  {dong(list[kind])}
                </Fact>
              ))}
            </Facts>
          </Card>
        ))}
      </div>
    </Page>
  )
}

function PricesForm(props: {
  month: string
  months: string[]
  current?: PriceList
  onMonth: (month: string) => void
}) {
  const queries = useQueryClient()
  const [saved, setSaved] = useState(false)
  const form = useForm(
    async (values) => {
      setSaved(false)
      const amounts = Object.fromEntries(KINDS.map((kind) => [kind, numberOf(values[kind])]))
      await api('PUT', '/prices', { month: values.month, ...amounts })
      // Stays on this month, although the one shown first may now be another.
      props.onMonth(props.month)
      await Promise.all([['prices'], ['billing']].map((queryKey) => queries.invalidateQueries({ queryKey })))
      setSaved(true)
    },
    Object.fromEntries(KINDS.map((kind) => [kind, 'Nhập giá, không thu thì nhập 0'])),
  )
  return (
    <form {...form.props}>
      <Card>
        {form.problem && <Notice look="warning">{form.problem}</Notice>}
        {saved && <Notice>Đã lưu giá từ {monthText(props.month).toLowerCase()}.</Notice>}
        <Select
          name="month"
          label="Áp dụng từ"
          value={props.month}
          onChange={(event) => props.onMonth(event.target.value)}
          options={Object.fromEntries(props.months.map((month) => [month, monthText(month)]))}
          error={form.errors.month}
        />
        <div className="grid gap-x-4 wide:grid-cols-2">
          {KINDS.map((kind) => (
            <NumberField
              key={kind}
              name={kind}
              label={LABELS[kind]}
              start={props.current?.[kind]}
              error={form.errors[kind]}
            />
          ))}
        </div>
        <p className="mb-4 text-ink-soft text-small">
          Giá của tháng nào tính cho điện nước dùng trong tháng đó, thu cùng hóa đơn tháng sau. Các tháng
          trước giữ nguyên giá cũ.
        </p>
        <Button type="submit" look="primary" className="w-full" busy={form.busy}>
          Lưu giá
        </Button>
      </Card>
    </form>
  )
}
