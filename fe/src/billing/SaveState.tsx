import { useQueryClient } from '@tanstack/react-query'
import { Button } from '../ui/Button'
import { flush, useQueue } from './queue'

/** Whether the numbers have reached the server. Takes its place also when empty, so that nothing jumps. */
export function SaveState() {
  const queries = useQueryClient()
  const { status } = useQueue()
  if (status === 'offline')
    return (
      <p
        role="status"
        className="mb-4 rounded-control bg-partial-soft px-3.5 py-3 font-semibold text-partial"
      >
        Mất mạng. Cứ nhập tiếp, số được giữ trên máy này.
      </p>
    )
  if (status === 'failed')
    return (
      <div
        role="status"
        className="mb-4 flex items-center gap-3 rounded-control bg-partial-soft px-3.5 py-2 font-semibold text-partial"
      >
        <span className="flex-1">Máy chủ chưa lưu được. Số vẫn giữ trên máy này.</span>
        <Button onClick={() => flush(queries)}>Lưu lại</Button>
      </div>
    )
  return (
    <p role="status" className="mb-3 min-h-6 text-ink-soft text-small">
      {status === 'saving' && 'Đang lưu'}
    </p>
  )
}
