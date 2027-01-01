import type { ComponentProps } from 'react'
import { CONTROL, FieldError } from './Field'

export function Select({
  name,
  label,
  error,
  options,
  ...props
}: ComponentProps<'select'> & {
  name: string
  label: string
  error?: string
  options: Record<string, string>
}) {
  return (
    <div className="mb-4 flex flex-col gap-1.5">
      <label htmlFor={name} className="font-semibold text-small">
        {label}
      </label>
      <select id={name} name={name} {...props} className={CONTROL}>
        {Object.entries(options).map(([value, text]) => (
          <option key={value} value={value}>
            {text}
          </option>
        ))}
      </select>
      <FieldError name={name} error={error} />
    </div>
  )
}
