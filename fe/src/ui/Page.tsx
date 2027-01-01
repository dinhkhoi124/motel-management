import { type ReactNode, useEffect, useState } from 'react'
import { Link } from 'react-router'
import { ApiError } from '../api'
import { explain } from '../texts'
import { Button, ButtonLink } from './Button'
import { Icon } from './icons'

/** The title and width of a screen. `back` is the page that holds it. */
export function Page(props: {
  title: string
  back?: string
  action?: ReactNode
  wide?: boolean
  /** Takes the place of the title. */
  header?: ReactNode
  children: ReactNode
}) {
  useEffect(() => {
    document.title = `${props.title} | Quản lý nhà trọ`
  }, [props.title])
  return (
    <div className={`mx-auto ${props.wide ? 'max-w-[960px]' : 'max-w-[600px]'}`}>
      {props.header ?? (
        <header className="mb-6 flex min-h-12 items-center gap-2">
          {props.back && (
            <Link
              to={props.back}
              aria-label="Quay lại"
              className="-ml-3 grid size-12 flex-none place-items-center rounded-control"
            >
              <Icon name="back" />
            </Link>
          )}
          <h1 className="flex-1 font-bold text-title leading-tight wide:text-[32px]">{props.title}</h1>
          {props.action}
        </header>
      )}
      {props.children}
    </div>
  )
}

/** Shown only after a moment, so that quick answers do not flicker. */
export function Loading() {
  const [visible, setVisible] = useState(false)
  useEffect(() => {
    const timer = setTimeout(() => setVisible(true), 300)
    return () => clearTimeout(timer)
  }, [])
  return (
    <div aria-busy="true" className="mx-auto max-w-[960px]">
      {visible && (
        <>
          <span className="sr-only">Đang tải</span>
          {[120, 190, 300].map((height) => (
            <div
              key={height}
              style={{ height }}
              className="mb-5 animate-pulse rounded-card bg-[#e1e7ee] motion-reduce:animate-none"
            />
          ))}
        </>
      )}
    </div>
  )
}

function Blank({ title, text, children }: { title: string; text: string; children: ReactNode }) {
  return (
    <div className="mx-auto max-w-[600px] pt-[12vh]">
      <h1 className="mb-2.5 font-bold text-title leading-tight">{title}</h1>
      <p className="mb-6">{text}</p>
      {children}
    </div>
  )
}

export function LoadFailed({ error, onRetry }: { error: Error; onRetry: () => void }) {
  if (error instanceof ApiError && error.status === 404) return <NotFound />
  if (error instanceof ApiError && error.code === 'support_only') return <SupportOnly />
  return (
    <Blank
      title="Chưa tải được dữ liệu"
      text={error instanceof ApiError ? explain(error) : 'Trang này bị lỗi, thử tải lại.'}
    >
      <Button look="primary" onClick={onRetry}>
        Thử lại
      </Button>
    </Blank>
  )
}

export function NotFound() {
  return (
    <Blank title="Không có trang này" text="Link có thể đã cũ hoặc bị chép thiếu.">
      <ButtonLink look="primary" to="/">
        Về trang chính
      </ButtonLink>
    </Blank>
  )
}

export function SupportOnly() {
  return (
    <Blank
      title="Tài khoản này không xem được phần này"
      text="Chỉ người hỗ trợ mở được. Cần thay đổi thì gọi người hỗ trợ."
    >
      <ButtonLink look="primary" to="/cai-dat">
        Về Cài đặt
      </ButtonLink>
    </Blank>
  )
}
