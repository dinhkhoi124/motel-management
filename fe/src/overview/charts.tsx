import { useState } from 'react'

// The approved colours. Each belongs to one thing and never changes with its rank.
export const COLORS = { received: '#1D5FD1', spent: '#E07B12', used: '#1D5FD1' }

const STEPS = [1, 1.5, 2, 3, 4, 5, 6, 8, 10]

/** The next round number above the highest column. */
function niceMax(value: number): number {
  const power = 10 ** Math.floor(Math.log10(value || 1))
  return (STEPS.find((step) => step * power >= value) ?? 10) * power
}

export interface Column {
  key: string
  label: string
  /** Read out and shown as a tooltip. */
  text: string
  values: number[]
}

/** Columns that start at zero. The whole height of a column can be tapped. */
export function ColumnChart(props: {
  columns: Column[]
  colors: string[]
  chosen: number
  onChoose: (index: number) => void
  axis: (value: number) => string
}) {
  const top = niceMax(Math.max(1, ...props.columns.flatMap(({ values }) => values)))
  return (
    <div className="mb-2.5 flex gap-2">
      <div
        aria-hidden="true"
        className="flex h-40 flex-none flex-col justify-between text-right text-[13px] text-ink-soft tabular-nums leading-none [&>span]:-my-1.5"
      >
        <span>{props.axis(top)}</span>
        <span>{props.axis(top / 2)}</span>
        <span>0</span>
      </div>
      <div className="relative flex flex-1">
        {['top-0', 'top-20', 'top-40'].map((line) => (
          <span key={line} aria-hidden="true" className={`absolute inset-x-0 h-px bg-line ${line}`} />
        ))}
        {props.columns.map(({ key, label, text, values }, index) => (
          <button
            key={key}
            type="button"
            aria-pressed={index === props.chosen}
            aria-label={text}
            title={text}
            onClick={() => props.onChoose(index)}
            className="group relative min-w-0 flex-1"
          >
            <span className="flex h-40 items-end justify-center gap-0.5 rounded-t-lg px-0.5 group-aria-pressed:bg-primary/[0.07]">
              {values.map((value, kind) => (
                <span
                  key={props.colors[kind]}
                  style={{
                    height: `${value > 0 ? Math.max(1.5, (value / top) * 100) : 0}%`,
                    background: props.colors[kind],
                  }}
                  className="max-w-[18px] flex-1 rounded-t opacity-45 group-hover:opacity-75 group-aria-pressed:opacity-100"
                />
              ))}
            </span>
            <span className="block whitespace-nowrap text-[13px] text-ink-soft leading-8 group-aria-pressed:font-bold group-aria-pressed:text-ink wide:text-small">
              {label}
            </span>
          </button>
        ))}
      </div>
    </div>
  )
}

export interface Part<Key extends string> {
  key: Key
  name: string
  color: string
  value: number
  /** Beside the name in the list. */
  note: string
  /** In the middle of the ring while it is chosen. */
  big: string
}

const RADIUS = 42
const AROUND = 2 * Math.PI * RADIUS

/** A ring with a list of its parts, so that colour alone never says which is which. */
export function Ring<Key extends string>(props: {
  parts: Part<Key>[]
  middle: { big: string; small: string }
  chosen: Key | null
  onChoose: (key: Key | null) => void
}) {
  const parts = props.parts.filter(({ value }) => value > 0)
  const total = parts.reduce((sum, { value }) => sum + value, 0)
  const chosen = parts.find(({ key }) => key === props.chosen)
  const gap = parts.length > 1 ? 1.6 : 0
  let start = 0
  return (
    <div className="grid justify-items-center gap-3">
      <div className="relative size-[200px]">
        <svg viewBox="0 0 120 120" aria-hidden="true" className="size-full">
          <g transform="rotate(-90 60 60)">
            {parts.map(({ key, value, color }) => {
              const length = (value / total) * AROUND
              const offset = -start
              start += length
              return (
                <circle
                  key={key}
                  cx="60"
                  cy="60"
                  r={RADIUS}
                  fill="none"
                  stroke={color}
                  strokeWidth={key === chosen?.key ? 21 : 16}
                  strokeDasharray={`${Math.max(0.6, length - gap)} ${AROUND}`}
                  strokeDashoffset={offset}
                />
              )
            })}
          </g>
        </svg>
        <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center text-center">
          <b className="text-[28px] tabular-nums leading-tight">{chosen?.big ?? props.middle.big}</b>
          <span className="max-w-[100px] text-ink-soft text-small leading-tight">
            {chosen?.name ?? props.middle.small}
          </span>
        </div>
      </div>
      <div className="w-full divide-y divide-line">
        {parts.map(({ key, name, color, note }) => (
          <button
            key={key}
            type="button"
            aria-pressed={key === chosen?.key}
            onClick={() => props.onChoose(key === chosen?.key ? null : key)}
            className="flex min-h-12 w-full items-center gap-2.5 px-2 text-left aria-pressed:bg-primary-soft"
          >
            <span
              aria-hidden="true"
              className="size-3 flex-none rounded-[3px]"
              style={{ background: color }}
            />
            <span className="flex-1">{name}</span>
            <b className="font-semibold tabular-nums">{note}</b>
          </button>
        ))}
      </div>
    </div>
  )
}

/** Keeps what was tapped until the period changes. */
export function useChoice<T>(period: string, start: T): [T, (value: T) => void] {
  const [choice, setChoice] = useState({ period, value: start })
  return [choice.period === period ? choice.value : start, (value) => setChoice({ period, value })]
}
