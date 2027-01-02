import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { useState } from 'react'
import { ApiError, api } from '../api'
import { dong, spacedPhone } from '../format'
import { explain } from '../texts'
import { Button } from '../ui/Button'
import { Dialog } from '../ui/Dialog'
import { Card } from '../ui/Facts'
import { Notice } from '../ui/Notice'
import { type Refund, refundsQuery } from './refunds'

/** Money from tenants who had left already. No next bill can use it, so a person gives it back. */
export function RefundsCard() {
  const { data = [] } = useQuery(refundsQuery)
  const [open, setOpen] = useState<Refund | null>(null)
  if (data.length === 0) return null
  return (
    <div className="mb-4">
      <Card title="Trả lại người đã dọn đi">
        <ul className="divide-y divide-line">
          {data.map((refund) => (
            <li key={refund.leaseId} className="flex items-center justify-between gap-4 py-2">
              <span className="min-w-0 flex-1">
                <b className="block font-semibold tabular-nums">{dong(refund.amount)}</b>
                <span className="text-ink-soft text-small">
                  Phòng {refund.room}, {refund.name}
                </span>
              </span>
              <Button onClick={() => setOpen(refund)}>Đã trả lại</Button>
            </li>
          ))}
        </ul>
      </Card>
      {open && <RefundDialog refund={open} onClose={() => setOpen(null)} />}
    </div>
  )
}

function RefundDialog({ refund, onClose }: { refund: Refund; onClose: () => void }) {
  const { leaseId, amount, name, phone } = refund
  const queries = useQueryClient()
  const save = useMutation({
    mutationFn: () => api('POST', `/move-outs/${leaseId}/refund`, { amount }),
    onSuccess: onClose,
    onSettled: () =>
      Promise.all(
        [['refunds'], ['invoices'], ['overview']].map((queryKey) => queries.invalidateQueries({ queryKey })),
      ),
  })
  return (
    <Dialog title={`Đã trả ${dong(amount)}?`} onClose={onClose}>
      {save.error instanceof ApiError && <Notice look="warning">{explain(save.error)}</Notice>}
      <p className="mb-5">
        Chỉ bấm khi đã đưa hoặc chuyển tiền cho {name}, {spacedPhone(phone)}. Web không tự chuyển tiền.
      </p>
      <div className="grid grid-cols-2 gap-3">
        <Button onClick={onClose}>Chưa</Button>
        <Button look="primary" busy={save.isPending} onClick={() => save.mutate()}>
          Đã trả
        </Button>
      </div>
    </Dialog>
  )
}
