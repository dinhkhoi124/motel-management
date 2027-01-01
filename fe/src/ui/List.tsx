import type { ReactNode } from 'react'
import { Link } from 'react-router'
import { Icon } from './icons'

const ROW = 'flex min-h-[60px] w-full items-center gap-3 px-4 py-3 text-left'

export function List({ children }: { children: ReactNode }) {
  return (
    <ul className="divide-y divide-line overflow-hidden rounded-card border border-line bg-surface">
      {children}
    </ul>
  )
}

export function LinkRow({ to, title, detail }: { to: string; title: string; detail?: string }) {
  return (
    <li>
      <Link to={to} className={`${ROW} hover:bg-page`}>
        <span className="min-w-0 flex-1">
          <b className="block font-semibold">{title}</b>
          {detail && <span className="text-ink-soft text-small">{detail}</span>}
        </span>
        <Icon name="next" />
      </Link>
    </li>
  )
}
