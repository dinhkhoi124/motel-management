import type { ComponentProps } from 'react'
import { numberOf, spacedNumber } from '../format'
import { CONTROL } from '../ui/Field'

type Props = Omit<ComponentProps<'input'>, 'value' | 'onChange'> & {
  value: number | null
  onChange: (value: number | null) => void
}

/** A meter number of at most seven digits. Empty is null, which is not the same as 0. */
export function MeterInput({ value, onChange, className = '', ...props }: Props) {
  return (
    <input
      {...props}
      inputMode="numeric"
      autoComplete="off"
      value={value === null ? '' : spacedNumber(value)}
      onChange={(event) => onChange(numberOf(event.target.value.replace(/\D/g, '').slice(0, 7)) ?? null)}
      className={`${CONTROL} tabular-nums ${className}`}
    />
  )
}
