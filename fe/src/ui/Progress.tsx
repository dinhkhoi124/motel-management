/** `value` from 0 to 1. */
export function Progress({ value }: { value: number }) {
  return (
    <div
      role="img"
      aria-label={`Đã xong ${Math.round(value * 100)}%`}
      className="mt-4 h-2.5 overflow-hidden rounded-full bg-unpaid-soft"
    >
      <div className="h-full bg-primary" style={{ width: `${value * 100}%` }} />
    </div>
  )
}
