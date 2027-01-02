import { useMutation, useQueryClient } from '@tanstack/react-query'
import { useState } from 'react'
import { ApiError, api } from '../api'
import { dong, numberOf } from '../format'
import { explain } from '../texts'
import { Button } from '../ui/Button'
import { Dialog } from '../ui/Dialog'
import { Card } from '../ui/Facts'
import { Field } from '../ui/Field'
import { Notice } from '../ui/Notice'
import { NumberField } from '../ui/NumberField'
import { useForm } from '../ui/useForm'
import { type Lease, type Room, reloadRooms } from './rooms'

/** What only this tenant pays every month, such as parking. */
export function ChargesCard({ room, lease }: { room: Room; lease: Lease }) {
  const queries = useQueryClient()
  const [isOpen, setOpen] = useState(false)
  const remove = useMutation({
    mutationFn: (id: string) => api('DELETE', `/leases/${lease.id}/charges/${id}`),
    onSettled: () => reloadRooms(queries),
  })
  return (
    <Card title="Thu thêm mỗi tháng">
      {remove.error instanceof ApiError && <Notice look="warning">{explain(remove.error)}</Notice>}
      {lease.charges.length === 0 ? (
        <p className="text-ink-soft">Ví dụ gửi xe, máy giặt. Cộng vào mỗi hóa đơn của phòng này.</p>
      ) : (
        <dl className="divide-y divide-line">
          {lease.charges.map(({ id, label, amount }) => (
            <div key={id} className="flex items-center justify-between gap-4 py-1">
              <dt className="min-w-0 flex-1 break-words">{label}</dt>
              <dd className="flex items-center gap-3">
                <span className="font-semibold tabular-nums">{dong(amount)}</span>
                <Button
                  look="link"
                  aria-label={`Bỏ ${label}`}
                  busy={remove.isPending && remove.variables === id}
                  onClick={() => remove.mutate(id)}
                >
                  Bỏ
                </Button>
              </dd>
            </div>
          ))}
        </dl>
      )}
      <Button className="mt-4 w-full" onClick={() => setOpen(true)}>
        Thêm khoản
      </Button>
      {isOpen && <ChargeDialog room={room} lease={lease} onClose={() => setOpen(false)} />}
    </Card>
  )
}

function ChargeDialog({ room, lease, onClose }: { room: Room; lease: Lease; onClose: () => void }) {
  const queries = useQueryClient()
  const form = useForm(
    async ({ label, amount }) => {
      await api('POST', `/leases/${lease.id}/charges`, { label, amount: numberOf(amount) })
      await reloadRooms(queries)
      onClose()
    },
    { label: 'Nhập tên khoản thu', amount: 'Nhập số tiền mỗi tháng' },
  )
  return (
    <Dialog title={`Thu thêm phòng ${room.code}`} onClose={onClose}>
      <form {...form.props}>
        {form.problem && <Notice look="warning">{form.problem}</Notice>}
        <p className="mb-4">Tính cả tháng, từ hóa đơn tạo sau lúc này. Hóa đơn đã tạo không đổi.</p>
        <Field name="label" label="Tên khoản, người thuê sẽ thấy" error={form.errors.label} />
        <NumberField name="amount" label="Số tiền mỗi tháng" error={form.errors.amount} />
        <Button type="submit" look="primary" className="w-full" busy={form.busy}>
          Thêm
        </Button>
      </form>
    </Dialog>
  )
}
