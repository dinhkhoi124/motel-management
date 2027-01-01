import type { ComponentProps } from 'react'
import { CONTROL, FieldError } from './Field'

type Props = ComponentProps<'textarea'> & { name: string; label: string; error?: string }

export function TextArea({ name, label, error, ...props }: Props) {
  return (
    <div className="mb-4 flex flex-col gap-1.5">
      <label htmlFor={name} className="font-semibold text-small">
        {label}
      </label>
      <textarea
        id={name}
        name={name}
        {...props}
        aria-invalid={error ? true : undefined}
        aria-describedby={error ? `${name}-error` : undefined}
        className={`${CONTROL} disabled:text-ink-soft`}
      />
      <FieldError name={name} error={error} />
    </div>
  )
}
