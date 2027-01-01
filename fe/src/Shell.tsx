import { useQueryClient } from '@tanstack/react-query'
import { useEffect } from 'react'
import { NavLink, Outlet } from 'react-router'
import { flush } from './billing/queue'
import { type Me, ROLE_NAMES } from './session/session'
import { Icon, type IconName, Logo } from './ui/icons'

// A page is added here when it works.
const MENU: { to: string; label: string; short?: string; icon: IconName }[] = [
  { to: '/tong-quan', label: 'Tổng quan', icon: 'overview' },
  { to: '/viec', label: 'Việc cần làm', short: 'Việc', icon: 'tasks' },
  { to: '/phong', label: 'Phòng', icon: 'rooms' },
  { to: '/thu-tien', label: 'Thu tiền', icon: 'money' },
  { to: '/thu-chi', label: 'Thu chi', icon: 'cash' },
  { to: '/cai-dat', label: 'Cài đặt', icon: 'settings' },
]

export function Shell({ me }: { me: Me }) {
  const queries = useQueryClient()
  // Numbers from before a reload or a lost connection.
  useEffect(() => {
    const send = () => flush(queries)
    send()
    window.addEventListener('online', send)
    return () => window.removeEventListener('online', send)
  }, [queries])
  return (
    <div className="flex h-dvh flex-col wide:flex-row">
      <nav
        aria-label="Menu chính"
        className="hidden w-64 flex-none flex-col gap-1 border-line border-r bg-surface px-3.5 pt-5 pb-3.5 wide:flex"
      >
        <NavLink to="/" className="mb-2.5 flex min-h-12 items-center gap-2.5 px-2 font-bold text-[19px]">
          <Logo />
          {me.propertyName}
        </NavLink>
        {MENU.map(({ to, label, icon }) => (
          <NavLink
            key={to}
            to={to}
            className="flex min-h-[50px] items-center gap-3 rounded-control px-3 font-medium hover:bg-page aria-[current=page]:bg-primary-soft aria-[current=page]:font-semibold aria-[current=page]:text-primary"
          >
            <Icon name={icon} />
            {label}
          </NavLink>
        ))}
        <div className="mt-auto flex items-center gap-3 border-line border-t px-2 pt-3">
          <span
            aria-hidden="true"
            className="grid size-10 place-items-center rounded-full bg-primary-soft font-bold text-primary"
          >
            {me.name[0]}
          </span>
          <span className="leading-snug">
            <b className="block">{me.name}</b>
            <span className="text-ink-soft text-small">{ROLE_NAMES[me.role]}</span>
          </span>
        </div>
      </nav>
      <main className="min-h-0 flex-1 overflow-auto px-5 pt-5 pb-7 wide:px-10 wide:pt-9 wide:pb-10">
        <Outlet />
      </main>
      <nav
        aria-label="Menu chính"
        className="flex flex-none border-line border-t bg-surface pb-[env(safe-area-inset-bottom)] wide:hidden"
      >
        {/* Five fit on a phone. The settings are in the corner of the first page. */}
        {MENU.slice(0, 5).map(({ to, label, short, icon }) => (
          <NavLink
            key={to}
            to={to}
            className="flex min-h-[58px] flex-1 flex-col items-center gap-0.5 pt-2 pb-2 font-semibold text-[13px] text-ink-soft aria-[current=page]:text-primary"
          >
            <Icon name={icon} />
            {short ?? label}
          </NavLink>
        ))}
      </nav>
    </div>
  )
}
