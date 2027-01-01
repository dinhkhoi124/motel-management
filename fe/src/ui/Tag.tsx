import type { ReactNode } from 'react'

const LOOKS = {
  paid: 'bg-paid-soft text-paid',
  partial: 'bg-partial-soft text-partial',
  unpaid: 'bg-unpaid-soft text-unpaid',
  overdue: 'bg-overdue-soft text-overdue',
}

export function Tag({ look, children }: { look: keyof typeof LOOKS; children: ReactNode }) {
  return (
    <span
      className={`inline-block max-w-full truncate rounded-badge px-2 py-0.5 font-semibold text-small ${LOOKS[look]}`}
    >
      {children}
    </span>
  )
}
