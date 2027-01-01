import type { ReactNode } from 'react'

const LOOKS = {
  info: 'bg-unpaid-soft text-unpaid',
  warning: 'bg-partial-soft text-partial',
  error: 'bg-overdue-soft text-overdue',
}

export function Notice({ look = 'info', children }: { look?: keyof typeof LOOKS; children: ReactNode }) {
  return (
    <p role="alert" className={`mb-4 rounded-control px-3.5 py-3 font-semibold ${LOOKS[look]}`}>
      {children}
    </p>
  )
}
