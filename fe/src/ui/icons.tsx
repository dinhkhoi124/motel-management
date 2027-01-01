import type { ReactNode } from 'react'

const SHAPES = {
  overview: <path d="M4 20h16M6.5 20v-7M12 20V5M17.5 20v-10" />,
  cash: <path d="M7 4v15M3.5 15.5L7 19l3.5-3.5M17 20V5M13.5 8.5L17 5l3.5 3.5" />,
  tasks: <path d="M9 6h11M9 12h11M9 18h11M4 6l.8.8L6.4 5M4 12l.8.8L6.4 11M4 18l.8.8L6.4 17" />,
  money: (
    <>
      <rect x="3" y="6" width="18" height="12" rx="2" />
      <circle cx="12" cy="12" r="2.6" />
      <path d="M6.5 12h.01M17.5 12h.01" />
    </>
  ),
  rooms: <path d="M4 20V9l8-5 8 5v11M9 20v-6h6v6M3 20h18" />,
  settings: (
    <>
      <path d="M4 7h10M18 7h2M4 17h2M10 17h10" />
      <circle cx="16" cy="7" r="2" />
      <circle cx="8" cy="17" r="2" />
    </>
  ),
  back: <path d="M15 5l-7 7 7 7" />,
  next: <path d="M9 5l7 7-7 7" />,
  close: <path d="M6 6l12 12M18 6L6 18" />,
} satisfies Record<string, ReactNode>

export type IconName = keyof typeof SHAPES

export function Icon({ name }: { name: IconName }) {
  return (
    <svg
      viewBox="0 0 24 24"
      aria-hidden="true"
      className="size-[22px] flex-none fill-none stroke-current stroke-[1.9]"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      {SHAPES[name]}
    </svg>
  )
}

export function Logo() {
  return (
    <svg viewBox="0 0 36 36" aria-hidden="true" className="size-9 flex-none">
      <rect width="36" height="36" rx="9" className="fill-primary" />
      <path d="M8 17l10-8 10 8v11H8z" fill="#fff" />
      <path d="M12 19h4v3h-4zM20 19h4v3h-4zM16 24h4v4h-4z" className="fill-primary" />
    </svg>
  )
}
