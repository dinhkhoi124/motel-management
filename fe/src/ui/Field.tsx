import { type ComponentProps, useState } from 'react'

export const CONTROL =
  'min-h-[52px] w-full rounded-control border border-line-strong bg-surface px-3.5 py-2.5 aria-invalid:border-overdue'

type FieldProps = ComponentProps<'input'> & { name: string; label: string; error?: string }

export function Field({ name, label, error, ...props }: FieldProps) {
  return (
    <div className="mb-4 flex flex-col gap-1.5">
      <label htmlFor={name} className="font-semibold text-small">
        {label}
      </label>
      <input
        id={name}
        name={name}
        autoComplete="off"
        {...props}
        aria-invalid={error ? true : undefined}
        aria-describedby={error ? `${name}-error` : undefined}
        className={CONTROL}
      />
      <FieldError name={name} error={error} />
    </div>
  )
}

export function FieldError({ name, error }: { name: string; error?: string }) {
  return (
    error && (
      <p id={`${name}-error`} role="alert" className="font-semibold text-overdue text-small">
        {error}
      </p>
    )
  )
}

export function PasswordField({ name, label, error, ...props }: FieldProps) {
  const [visible, setVisible] = useState(false)
  return (
    <div className="mb-4 flex flex-col gap-1.5">
      <label htmlFor={name} className="font-semibold text-small">
        {label}
      </label>
      <div className="relative">
        <input
          id={name}
          name={name}
          {...props}
          type={visible ? 'text' : 'password'}
          autoCapitalize="none"
          autoCorrect="off"
          spellCheck={false}
          aria-invalid={error ? true : undefined}
          aria-describedby={error ? `${name}-error` : undefined}
          className={`${CONTROL} pr-20`}
        />
        <button
          type="button"
          onClick={() => setVisible(!visible)}
          aria-label={visible ? 'Ẩn mật khẩu' : 'Hiện mật khẩu'}
          className="absolute top-0.5 right-1 min-h-12 min-w-[60px] rounded-badge font-semibold text-primary"
        >
          {visible ? 'Ẩn' : 'Hiện'}
        </button>
      </div>
      <FieldError name={name} error={error} />
    </div>
  )
}
