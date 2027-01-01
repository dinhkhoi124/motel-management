import { useQueryClient } from '@tanstack/react-query'
import { type ReactNode, useEffect, useState } from 'react'
import { ApiError, api } from '../api'
import { Button } from '../ui/Button'
import { Field, PasswordField } from '../ui/Field'
import { House } from '../ui/House'
import { Logo } from '../ui/icons'
import { Notice } from '../ui/Notice'
import { useForm } from '../ui/useForm'
import { expiredKey, meQuery } from './session'

/** Takes the place of the page that was asked for, so that page opens after signing in. */
export function SignIn() {
  const expired = useQueryClient().getQueryData(expiredKey) === true
  const [view, setView] = useState<'form' | 'forgot' | { lockedUntil: number }>('form')
  const back = () => setView('form')
  if (view === 'forgot')
    return (
      <SignInFrame title="Quên mật khẩu">
        <p className="mb-6">
          Gọi người hỗ trợ để nhận mật khẩu tạm qua điện thoại. Lần đăng nhập sau sẽ đổi lại mật khẩu riêng.
        </p>
        <Button look="primary" className="w-full" onClick={back}>
          Về đăng nhập
        </Button>
      </SignInFrame>
    )
  if (view !== 'form') return <Locked until={view.lockedUntil} onBack={back} />
  return (
    <SignInForm
      expired={expired}
      onForgot={() => setView('forgot')}
      onLocked={(seconds) => setView({ lockedUntil: Date.now() + seconds * 1000 })}
    />
  )
}

function SignInForm(props: { expired: boolean; onForgot: () => void; onLocked: (seconds: number) => void }) {
  const queries = useQueryClient()
  const form = useForm(
    async ({ phone, password }) => {
      try {
        await api('POST', '/auth/sign-in', { phone, password })
      } catch (error) {
        if (!(error instanceof ApiError)) throw error
        if (error.code === 'locked') return props.onLocked(Number(error.details.retryAfterSeconds))
        if (error.code !== 'wrong_credentials') throw error
        const left = Number(error.details.attemptsLeft)
        setPassword('')
        return setWrong({ left })
      }
      await queries.invalidateQueries({ queryKey: meQuery.queryKey })
    },
    { phone: 'Nhập số điện thoại', password: 'Nhập mật khẩu' },
  )
  const [wrong, setWrong] = useState<{ left: number }>()
  const [password, setPassword] = useState('')

  useEffect(() => {
    if (wrong) document.getElementById('password')?.focus()
  }, [wrong])

  const passwordError =
    form.errors.password ??
    (wrong && `Sai số điện thoại hoặc mật khẩu${wrong.left <= 2 ? `. Còn ${wrong.left} lần` : ''}`)
  return (
    <SignInFrame title="Đăng nhập">
      <form {...form.props}>
        {form.problem ? (
          <Notice look="warning">{form.problem}</Notice>
        ) : (
          props.expired && !wrong && <Notice>Lâu rồi chưa dùng, mời đăng nhập lại.</Notice>
        )}
        <Field
          name="phone"
          label="Số điện thoại"
          inputMode="tel"
          autoComplete="username"
          error={form.errors.phone}
        />
        <PasswordField
          name="password"
          label="Mật khẩu"
          autoComplete="current-password"
          value={password}
          onChange={(event) => {
            setPassword(event.target.value)
            setWrong(undefined)
          }}
          error={passwordError}
        />
        <Button type="submit" look="primary" className="w-full" busy={form.busy}>
          {form.busy ? 'Đang vào' : 'Đăng nhập'}
        </Button>
        <Button look="link" className="mt-2" onClick={props.onForgot}>
          Quên mật khẩu
        </Button>
      </form>
    </SignInFrame>
  )
}

function Locked({ until, onBack }: { until: number; onBack: () => void }) {
  const [now, setNow] = useState(Date.now)
  useEffect(() => {
    const timer = setInterval(() => setNow(Date.now()), 1000)
    return () => clearInterval(timer)
  }, [])
  const left = Math.max(0, Math.ceil((until - now) / 1000))
  const time = `${Math.floor(left / 60)}:${String(left % 60).padStart(2, '0')}`
  return (
    <SignInFrame title="Tạm khóa đăng nhập">
      <p className="mb-6">
        Đã nhập sai quá nhiều lần.{' '}
        {left > 0 ? (
          <>
            Thử lại sau <b className="tabular-nums">{time}</b>, hoặc gọi người hỗ trợ để đặt lại mật khẩu.
          </>
        ) : (
          'Bây giờ có thể thử lại.'
        )}
      </p>
      <Button look="primary" className="w-full" onClick={onBack} disabled={left > 0}>
        Về đăng nhập
      </Button>
    </SignInFrame>
  )
}

export function FirstPassword() {
  const queries = useQueryClient()
  const form = useForm(async ({ password, again }) => {
    if (password && password !== again) return form.setErrors({ again: 'Hai lần nhập chưa giống nhau' })
    await api('POST', '/auth/password', { password })
    await queries.invalidateQueries({ queryKey: meQuery.queryKey })
  })
  return (
    <SignInFrame title="Đặt mật khẩu mới">
      <form {...form.props}>
        {form.problem && <Notice look="warning">{form.problem}</Notice>}
        <PasswordField
          name="password"
          label="Mật khẩu mới, ít nhất 8 ký tự"
          autoComplete="new-password"
          error={form.errors.password}
        />
        <PasswordField name="again" label="Nhập lại" autoComplete="new-password" error={form.errors.again} />
        <Button type="submit" look="primary" className="w-full" busy={form.busy}>
          Lưu và vào web
        </Button>
      </form>
    </SignInFrame>
  )
}

function SignInFrame({ title, children }: { title: string; children: ReactNode }) {
  return (
    <div className="flex min-h-dvh flex-col bg-surface wide:flex-row">
      <div className="relative h-[250px] flex-none overflow-hidden bg-[#dfe9fa] p-5 wide:h-auto wide:flex-[1.1] wide:p-9">
        <span className="relative z-1 flex items-center gap-2.5 font-bold text-[19px]">
          <Logo />
          Quản lý nhà trọ
        </span>
        <House className="-translate-x-1/2 wide:-translate-y-[46%] absolute top-11 left-[56%] h-[236px] wide:top-1/2 wide:left-1/2 wide:h-auto wide:w-[86%]" />
      </div>
      <main className="mx-auto w-full max-w-[440px] flex-1 px-5 pt-7 pb-6 wide:flex wide:max-w-none wide:flex-col wide:justify-center wide:p-10">
        <div className="wide:mx-auto wide:w-full wide:max-w-[400px]">
          <h1 className="mb-5 font-bold text-title leading-tight">{title}</h1>
          {children}
        </div>
      </main>
    </div>
  )
}
