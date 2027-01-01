/** Filters above a list. Each shows how many items it has. */
export function Tabs<Key extends string>(props: {
  tabs: { key: Key; label: string; count: number }[]
  active: Key
  onChange: (key: Key) => void
}) {
  return (
    <div className="mb-4 flex gap-[18px] overflow-x-auto border-line-strong/40 border-b">
      {props.tabs.map(({ key, label, count }) => (
        <button
          key={key}
          type="button"
          aria-pressed={key === props.active}
          onClick={() => props.onChange(key)}
          className="min-h-12 flex-none border-transparent border-b-3 font-semibold text-ink-soft aria-pressed:border-primary aria-pressed:text-primary"
        >
          {label} {count}
        </button>
      ))}
    </div>
  )
}
