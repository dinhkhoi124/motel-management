import type { ComponentProps } from 'react'

export function Checkbox({
  name,
  label,
  ...props
}: ComponentProps<'input'> & { name: string; label: string }) {
  return (
    <label className="flex min-h-12 cursor-pointer items-center gap-3">
      <input {...props} type="checkbox" name={name} className="size-6 flex-none accent-primary" />
      {label}
    </label>
  )
}
