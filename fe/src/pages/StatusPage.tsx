import { useEffect, useState } from 'react'
import { type Health, readHealth } from './health'

// Shows that the parts reach each other. It opens without signing in, because sign-in may be what is broken.
export function StatusPage() {
  const [health, setHealth] = useState<Health | null>()
  const [attempt, setAttempt] = useState(0)

  // biome-ignore lint/correctness/useExhaustiveDependencies: a new attempt reads again
  useEffect(() => {
    const controller = new AbortController()
    readHealth(controller.signal).then((result) => {
      if (!controller.signal.aborted) setHealth(result)
    })
    return () => controller.abort()
  }, [attempt])

  const retry = () => {
    setHealth(undefined)
    setAttempt(attempt + 1)
  }

  return (
    <main className="mx-auto max-w-[480px] px-5 py-10">
      <h1 className="mb-6 font-bold text-title">Kiểm tra hệ thống</h1>
      <dl className="rounded-card border border-line bg-surface px-5" aria-busy={health === undefined}>
        <Row name="Máy chủ" state={health === undefined ? undefined : health !== null} />
        <Row name="Cơ sở dữ liệu" state={health === undefined ? undefined : health?.database === 'up'} />
        <Row
          name="AI"
          state={health === undefined ? undefined : health?.ai === 'on'}
          off={health ? 'Chưa bật' : 'Chưa rõ'}
        />
      </dl>
      <p className="mt-3 min-h-6 text-ink-soft text-small">{health && `Phiên bản ${health.version}`}</p>
      <button
        type="button"
        onClick={retry}
        disabled={health === undefined}
        className="mt-3 min-h-[54px] w-full rounded-control bg-primary px-5 font-semibold text-white hover:bg-primary-hover disabled:opacity-60"
      >
        Kiểm tra lại
      </button>
      <a href="/" className="mt-3 flex min-h-12 items-center justify-center font-semibold text-primary">
        Về trang chính
      </a>
    </main>
  )
}

function Row({ name, state, off }: { name: string; state: boolean | undefined; off?: string }) {
  const [label, color] =
    state === undefined
      ? ['Đang kiểm tra', 'bg-unpaid-soft text-unpaid']
      : state
        ? ['Hoạt động', 'bg-paid-soft text-paid']
        : off
          ? [off, 'bg-unpaid-soft text-unpaid']
          : ['Không kết nối được', 'bg-overdue-soft text-overdue']
  return (
    <div className="flex min-h-[60px] items-center justify-between gap-3 border-line border-b last:border-b-0">
      <dt className="font-semibold">{name}</dt>
      <dd className={`rounded-badge px-2.5 py-1 font-semibold text-small ${color}`}>{label}</dd>
    </div>
  )
}
