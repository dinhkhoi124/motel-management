import { useQuery } from '@tanstack/react-query'
import { useState } from 'react'
import { ApiError } from '../api'
import type { Invoice } from '../billing/invoices'
import { CopyButton } from '../money/CopyButton'
import { linkOf, zaloOf } from '../money/send'
import { explain } from '../texts'
import { Button } from '../ui/Button'
import { Dialog } from '../ui/Dialog'
import { Notice } from '../ui/Notice'
import { TextArea } from '../ui/TextArea'
import { askReminder, noteOf } from './drafts'

/** A reminder to read and change. The app sends nothing by itself. */
export function ReminderDialog({ invoice, onClose }: { invoice: Invoice; onClose: () => void }) {
  const [attempt, setAttempt] = useState(0)
  const draft = useQuery({
    queryKey: ['drafts', 'reminder', invoice.id, attempt],
    queryFn: () => askReminder(invoice.id, attempt),
    staleTime: Number.POSITIVE_INFINITY,
    // Each time the dialog opens, the amount may be another one.
    gcTime: 0,
    retry: false,
  })
  const [typed, setTyped] = useState<{ attempt: number; text: string }>()
  const text =
    typed?.attempt === attempt ? typed.text : (draft.data?.text.replaceAll('{link}', linkOf(invoice)) ?? '')
  return (
    <Dialog title={`Nhắc phòng ${invoice.room}`} onClose={onClose}>
      {draft.error instanceof ApiError && <Notice look="warning">{explain(draft.error)}</Notice>}
      <TextArea
        name="reminder"
        label="Tin nhắn"
        rows={8}
        value={draft.isFetching ? 'Đang soạn…' : text}
        disabled={draft.isFetching}
        onChange={(event) => setTyped({ attempt, text: event.target.value })}
      />
      <p className="-mt-2 mb-4 min-h-6 text-ink-soft text-small">{draft.data && noteOf(draft.data)}</p>
      <div className="grid grid-cols-2 gap-3">
        <Button busy={draft.isFetching} onClick={() => setAttempt(attempt + 1)}>
          Viết lại
        </Button>
        <a
          href={zaloOf(invoice.phone)}
          target="_blank"
          rel="noreferrer"
          // Not awaited: browsers only open Zalo right after the tap.
          onClick={() => navigator.clipboard.writeText(text).catch(() => {})}
          aria-disabled={!text}
          className="inline-flex min-h-[54px] items-center justify-center rounded-control bg-primary px-3 text-center font-semibold text-white hover:bg-primary-hover aria-disabled:pointer-events-none aria-disabled:opacity-70"
        >
          Chép tin, mở Zalo
        </a>
      </div>
      <div className="mt-2 flex justify-center">
        <CopyButton text={text} label="Chỉ chép tin" />
      </div>
    </Dialog>
  )
}
