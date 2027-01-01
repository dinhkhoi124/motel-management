import type { ComponentProps } from 'react'
import { Link } from 'react-router'

const BASE =
  'inline-flex min-h-12 items-center justify-center gap-2 rounded-control border py-2.5 font-semibold disabled:opacity-70'
const LOOKS = {
  primary: 'min-h-[54px] border-primary px-[18px] bg-primary text-white hover:bg-primary-hover',
  secondary: 'border-line-strong bg-surface px-[18px] text-ink hover:bg-page',
  danger: 'border-danger bg-danger px-[18px] text-white',
  link: 'border-transparent text-primary',
}
type Look = { look?: keyof typeof LOOKS }

export function Button({
  look = 'secondary',
  busy = false,
  className = '',
  children,
  ...props
}: ComponentProps<'button'> & Look & { busy?: boolean }) {
  return (
    <button
      type="button"
      {...props}
      disabled={props.disabled || busy}
      aria-busy={busy || undefined}
      className={`${BASE} ${LOOKS[look]} ${className}`}
    >
      {busy && (
        <span className="size-5 animate-spin rounded-full border-3 border-current border-r-transparent motion-reduce:animate-none" />
      )}
      {children}
    </button>
  )
}

export function ButtonLink({
  look = 'secondary',
  className = '',
  ...props
}: ComponentProps<typeof Link> & Look) {
  return <Link {...props} className={`${BASE} ${LOOKS[look]} ${className}`} />
}
