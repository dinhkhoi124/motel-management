import type { ReactNode } from 'react'
import { Icon } from '../ui/icons'
import { periodText, step } from './periods'

/** The period with buttons to the one before and after. */
export function PeriodStepper({ period, onChange }: { period: string; onChange: (period: string) => void }) {
  const button = (by: 1 | -1, label: string, icon: ReactNode) => {
    const next = step(period, by)
    return (
      <button
        type="button"
        aria-label={label}
        disabled={!next}
        onClick={() => next && onChange(next)}
        className="grid size-[52px] flex-none place-items-center rounded-control border border-line-strong bg-surface hover:bg-page disabled:opacity-35"
      >
        {icon}
      </button>
    )
  }
  return (
    <div className="mb-4 flex min-h-[52px] items-center justify-between gap-2">
      {button(-1, 'Kỳ trước', <Icon name="back" />)}
      <h2 aria-live="polite" className="flex-1 text-center font-bold text-[22px]">
        {periodText(period)}
      </h2>
      {button(1, 'Kỳ sau', <Icon name="next" />)}
    </div>
  )
}
