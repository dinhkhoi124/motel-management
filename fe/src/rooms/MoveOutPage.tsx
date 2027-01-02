import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { useState } from 'react'
import { Navigate, useNavigate, useParams } from 'react-router'
import { ApiError, api } from '../api'
import { lineDetail, lineName } from '../billing/invoices'
import { dong, monthText, numberOf, spacedNumber, today } from '../format'
import { explain } from '../texts'
import { Button } from '../ui/Button'
import { Checkbox } from '../ui/Checkbox'
import { Card } from '../ui/Facts'
import { Field } from '../ui/Field'
import { Notice } from '../ui/Notice'
import { NumberField } from '../ui/NumberField'
import { LoadFailed, Loading, Page } from '../ui/Page'
import { useForm } from '../ui/useForm'
import type { Settlement } from './move-outs'
import { type Lease, leasesQuery, type Room, reloadRooms, roomQuery } from './rooms'

export function MoveOutPage() {
  const { id = '' } = useParams()
  const room = useQuery(roomQuery(id))
  const leases = useQuery(leasesQuery)
  if (room.isPending || leases.isPending) return <Loading />
  if (!room.data) return <LoadFailed error={room.error} onRetry={room.refetch} />
  if (!leases.data) return <LoadFailed error={leases.error} onRetry={leases.refetch} />
  const lease = leases.data.find(({ roomId }) => roomId === id)
  if (!lease) return <Navigate to={`/phong/${id}`} replace />
  return <MoveOutForm room={room.data} lease={lease} />
}

function MoveOutForm({ room, lease }: { room: Room; lease: Lease }) {
  const [replaced, setReplaced] = useState(false)
  const [seen, setSeen] = useState<{ values: object; settlement: Settlement }>()
  const back = `/phong/${room.id}`
  const form = useForm(
    async (input) => {
      const values = {
        endedOn: input.endedOn,
        electricity: numberOf(input.electricity),
        water: numberOf(input.water),
        electricityUsed: replaced ? numberOf(input.electricityUsed) : null,
        waterUsed: replaced ? numberOf(input.waterUsed) : null,
        damage: numberOf(input.damage) ?? 0,
      }
      setSeen({
        values,
        settlement: await api<Settlement>('POST', `/move-outs/${lease.id}/preview`, values),
      })
    },
    {
      endedOn: 'Chọn ngày dọn đi',
      electricity: 'Nhập số điện cuối',
      water: 'Nhập số nước cuối',
      electricityUsed: 'Nhập số kWh đã dùng',
      waterUsed: 'Nhập số khối đã dùng',
    },
  )
  const last = room.reading
  return (
    <Page title={`Trả phòng ${room.code}`} back={back}>
      <div className="flex flex-col gap-5">
        {/* Any change makes what is shown below wrong, so it goes away. */}
        <form {...form.props} onChange={() => setSeen(undefined)}>
          <Card>
            {form.problem && <Notice look="warning">{form.problem}</Notice>}
            <p className="mb-4 text-ink-soft">{lease.name}</p>
            <Field
              name="endedOn"
              type="date"
              label="Ngày dọn đi"
              defaultValue={today()}
              error={form.errors.endedOn ?? form.errors.readOn}
            />
            <div className="grid gap-x-4 wide:grid-cols-2">
              <NumberField
                name="electricity"
                label={`Số điện cuối${last ? `, lần trước ${spacedNumber(last.electricity)}` : ''}`}
                error={form.errors.electricity}
              />
              <NumberField
                name="water"
                label={`Số nước cuối${last ? `, lần trước ${spacedNumber(last.water)}` : ''}`}
                error={form.errors.water}
              />
            </div>
            <Checkbox
              name="replaced"
              label="Đã thay đồng hồ từ lần đọc trước"
              checked={replaced}
              onChange={(event) => setReplaced(event.target.checked)}
            />
            {replaced && (
              <div className="grid gap-x-4 wide:grid-cols-2">
                <NumberField
                  name="electricityUsed"
                  label="Số kWh đã dùng"
                  error={form.errors.electricityUsed}
                />
                <NumberField name="waterUsed" label="Số khối nước đã dùng" error={form.errors.waterUsed} />
              </div>
            )}
            <NumberField name="damage" label="Trừ hư hỏng, nếu có" error={form.errors.damage} />
            {!seen && (
              <Button type="submit" look="primary" className="w-full" busy={form.busy}>
                Tính tiền cọc
              </Button>
            )}
          </Card>
        </form>
        {seen && <Result {...seen} lease={lease} back={back} onStale={() => setSeen(undefined)} />}
      </div>
    </Page>
  )
}

function Result(props: {
  lease: Lease
  values: object
  settlement: Settlement
  back: string
  onStale: () => void
}) {
  const { deposit, credit, debts, bills, balance } = props.settlement
  // A bill below zero shows what it gives back itself.
  const paidBefore = credit + bills.reduce((sum, { total }) => sum + Math.min(0, total), 0)
  const queries = useQueryClient()
  const navigate = useNavigate()
  const confirm = useMutation({
    mutationFn: () => api('POST', `/move-outs/${props.lease.id}`, { ...props.values, balance }),
    onSuccess: async () => {
      navigate(props.back, { replace: true })
      await Promise.all([reloadRooms(queries), queries.invalidateQueries({ queryKey: ['invoices'] })])
    },
  })
  return (
    <Card title={balance < 0 ? 'Cần thu thêm' : 'Hoàn lại người thuê'}>
      {confirm.error instanceof ApiError && <Notice look="warning">{explain(confirm.error)}</Notice>}
      <p className="mb-3 font-bold text-[32px] tabular-nums leading-tight">{dong(Math.abs(balance))}</p>
      <dl className="divide-y divide-line">
        <Row name="Tiền cọc" amount={deposit} />
        {paidBefore > 0 && <Row name="Tiền từng đóng dư" amount={paidBefore} />}
        {debts.map(({ month, left }) => (
          <Row key={month} name={`Còn nợ ${monthText(month).toLowerCase()}`} amount={-left} />
        ))}
        {bills.map(({ month, total, lines }) => (
          <div key={month} className="py-2.5">
            <div className="flex justify-between gap-4">
              <dt>Hóa đơn {monthText(month).toLowerCase()}</dt>
              <dd className="font-semibold tabular-nums">{dong(-total)}</dd>
            </div>
            {lines.map((line) => (
              <p
                key={`${line.kind}-${line.label}`}
                className="flex justify-between gap-4 pt-1 text-ink-soft text-small tabular-nums"
              >
                <span>{[lineName(line, month), lineDetail(line)].filter(Boolean).join(', ')}</span>
                <span>{dong(line.amount)}</span>
              </p>
            ))}
          </div>
        ))}
      </dl>
      <p className="mt-3 mb-4 text-ink-soft text-small">
        {balance < 0
          ? 'Phần còn thiếu nằm trong Thu tiền để thu tiếp.'
          : 'Bấm trả phòng sau khi đã đưa tiền cho người thuê.'}
      </p>
      <Button look="danger" className="w-full" busy={confirm.isPending} onClick={() => confirm.mutate()}>
        Trả phòng
      </Button>
      {confirm.error && (
        <Button className="mt-3 w-full" onClick={props.onStale}>
          Tính lại
        </Button>
      )}
    </Card>
  )
}

const Row = ({ name, amount }: { name: string; amount: number }) => (
  <div className="flex justify-between gap-4 py-2.5">
    <dt>{name}</dt>
    <dd className="font-semibold tabular-nums">{dong(amount)}</dd>
  </div>
)
