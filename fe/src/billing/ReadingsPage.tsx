import { useQuery, useQueryClient } from '@tanstack/react-query'
import { useRef, useState } from 'react'
import { useNavigate, useParams, useSearchParams } from 'react-router'
import { dong, monthText, shortMonth, spacedNumber } from '../format'
import { Button, ButtonLink } from '../ui/Button'
import { Checkbox } from '../ui/Checkbox'
import { Dialog } from '../ui/Dialog'
import { Card, Fact, Facts } from '../ui/Facts'
import { FieldError } from '../ui/Field'
import { Footer } from '../ui/Footer'
import { LoadFailed, Loading, Page } from '../ui/Page'
import { Select } from '../ui/Select'
import {
  billingQuery,
  billMonths,
  highText,
  KIND_NAMES,
  type Kind,
  type ReadingValues,
  type Row,
  toRead,
  UNITS,
  usedMonth,
} from './billing'
import { MeterInput } from './MeterInput'
import { currentValues, edit, keepMine, takeOther, useQueue, type Waiting, waitingFor } from './queue'
import { SaveState } from './SaveState'

const KINDS = ['electricity', 'water'] as const

/** `?phong=` opens one room, for a correction. */
export function ReadingsPage() {
  const { month = '' } = useParams()
  const [search] = useSearchParams()
  const navigate = useNavigate()
  const queue = useQueue()
  const { data, error, isPending, refetch } = useQuery(billingQuery(month))
  const [mode, setMode] = useState<'one' | 'list'>('one')
  if (isPending) return <Loading />
  if (!data) return <LoadFailed error={error} onRetry={refetch} />

  const only = search.get('phong')
  const rows = toRead(data.rows).filter(({ leaseId }) => !only || leaseId === only)
  const conflict = Object.values(queue.items).find((item) => item.month === month && item.other)
  const conflictRoom = data.rows.find(({ leaseId }) => leaseId === conflict?.leaseId)
  const check = `/chot-so/${month}/kiem-tra`
  return (
    <Page
      title={`Chốt số ${monthText(usedMonth(month)).toLowerCase()}`}
      back={only ? check : '/viec'}
      wide={mode === 'list'}
    >
      {/* Out of the way while the numbers of one room are typed. */}
      {!only && (mode === 'list' || rows.length === 0) && (
        <Select
          name="month"
          label="Hóa đơn của"
          value={month}
          onChange={(event) => navigate(`/chot-so/${event.target.value}`, { replace: true })}
          options={Object.fromEntries(billMonths().map((one) => [one, monthText(one)]))}
        />
      )}
      {rows.length === 0 ? (
        <>
          <p className="py-8 text-center text-ink-soft">
            {data.rows.length ? 'Không còn phòng nào cần nhập số.' : 'Tháng này chưa có ai thuê.'}
          </p>
          {data.rows.length > 0 && (
            <ButtonLink look="primary" to={check} className="w-full">
              Kiểm tra
            </ButtonLink>
          )}
        </>
      ) : (
        <>
          {!only && (
            <div className="mb-4 flex gap-[18px] border-line-strong/40 border-b">
              {(['one', 'list'] as const).map((key) => (
                <button
                  key={key}
                  type="button"
                  aria-pressed={key === mode}
                  onClick={() => setMode(key)}
                  className="min-h-12 border-transparent border-b-3 font-semibold text-ink-soft aria-pressed:border-primary aria-pressed:text-primary"
                >
                  {key === 'one' ? 'Từng phòng' : 'Cả danh sách'}
                </button>
              ))}
            </div>
          )}
          <SaveState />
          {mode === 'list' && !only ? (
            <WholeList month={month} rows={rows} />
          ) : (
            <OneRoom key={month} month={month} rows={rows} isOnly={Boolean(only)} />
          )}
        </>
      )}
      {conflict && conflictRoom && <ConflictDialog item={conflict} row={conflictRoom} />}
    </Page>
  )
}

/** The numbers as they are on this screen, which can be ahead of the server. */
function useReading(month: string, row: Row) {
  const queries = useQueryClient()
  const { items } = useQueue()
  const values = currentValues(items, month, row)
  const used = (kind: Kind) => {
    if (values[`${kind}Replaced`]) return values[`${kind}Used`]
    const value = values[kind]
    return value === null ? null : value - row.from[kind]
  }
  return {
    values,
    used,
    isComplete: KINDS.every((kind) => values[kind] !== null && (used(kind) ?? -1) >= 0),
    // The amount comes from the server, so it waits until the numbers are there.
    saved: waitingFor(items, month, row.leaseId) ? null : row,
    change: (patch: Partial<ReadingValues>) => edit(queries, month, row, patch),
  }
}

const isDone = (items: ReturnType<typeof useQueue>['items'], month: string, row: Row) => {
  const values = currentValues(items, month, row)
  return values.electricity !== null && values.water !== null
}

function OneRoom({ month, rows, isOnly }: { month: string; rows: Row[]; isOnly: boolean }) {
  const navigate = useNavigate()
  const { items } = useQueue()
  const first = useRef<HTMLInputElement>(null)
  const [at, setAt] = useState(
    () => (rows.find((row) => !isDone(items, month, row)) ?? rows[0])?.leaseId ?? '',
  )
  const index = Math.max(
    0,
    rows.findIndex(({ leaseId }) => leaseId === at),
  )
  const row = rows[index] as Row
  const { used } = useReading(month, row)
  const isLower = KINDS.some((kind) => (used(kind) ?? 0) < 0)
  const go = (to?: Row) => {
    if (!to) return navigate(`/chot-so/${month}/kiem-tra`)
    setAt(to.leaseId)
    // Within the tap, so that the iPhone keeps its keyboard open.
    first.current?.focus()
  }
  return (
    <form
      onSubmit={(event) => {
        event.preventDefault()
        if (!isLower) go(isOnly ? undefined : rows[index + 1])
      }}
    >
      <div className="mb-3 flex items-baseline justify-between gap-3">
        <h2>
          <b className="block text-[26px] leading-tight">Phòng {row.room}</b>
          <span className="text-ink-soft">{row.name}</span>
        </h2>
        {!isOnly && (
          <span className="text-ink-soft tabular-nums">
            {rows.filter((one) => isDone(items, month, one)).length}/{rows.length} phòng
          </span>
        )}
      </div>
      <div className="flex flex-col gap-4">
        <Card>
          <Meter month={month} row={row} kind="electricity" input={first} />
          <Meter month={month} row={row} kind="water" />
        </Card>
        <Estimate month={month} row={row} />
      </div>
      <Footer>
        {!isOnly && index > 0 && <Button onClick={() => go(rows[index - 1])}>Phòng trước</Button>}
        <Button type="submit" look="primary" disabled={isLower}>
          {isOnly ? 'Xong' : index === rows.length - 1 ? 'Kiểm tra' : 'Phòng tiếp'}
        </Button>
      </Footer>
    </form>
  )
}

function Meter(props: { month: string; row: Row; kind: Kind; input?: React.Ref<HTMLInputElement> }) {
  const { month, row, kind } = props
  const { values, used, saved, change } = useReading(month, row)
  const isReplaced = values[`${kind}Replaced`]
  const isLower = (used(kind) ?? 0) < 0
  const high = saved?.high.find((one) => one.kind === kind)
  return (
    <div className="mb-3 last:mb-0">
      <div className="mb-1.5 flex items-baseline justify-between gap-3">
        <label htmlFor={kind} className="font-semibold">
          {KIND_NAMES[kind]}
          {isReplaced && ', số trên đồng hồ mới'}
        </label>
        {!isReplaced && (
          <span className="text-ink-soft">
            Số cũ <b className="text-ink tabular-nums">{spacedNumber(row.from[kind])}</b>
          </span>
        )}
      </div>
      <MeterInput
        ref={props.input}
        id={kind}
        value={values[kind]}
        onChange={(value) => change({ [kind]: value })}
        aria-invalid={isLower || undefined}
        aria-describedby={isLower ? `${kind}-error` : undefined}
        className="min-h-[60px] font-semibold text-[24px]"
      />
      <FieldError name={kind} error={isLower ? `Nhỏ hơn số cũ ${spacedNumber(row.from[kind])}` : undefined} />
      {high && (
        <p role="status" className="mt-1.5 font-semibold text-partial text-small">
          {highText(high)}
        </p>
      )}
      {isReplaced && (
        <div className="mt-3">
          <label htmlFor={`${kind}Used`} className="mb-1.5 block font-semibold">
            Số {UNITS[kind]} đã dùng trong tháng
          </label>
          <MeterInput
            id={`${kind}Used`}
            value={values[`${kind}Used`]}
            onChange={(value) => change({ [`${kind}Used`]: value })}
          />
        </div>
      )}
      <Checkbox
        name={`${kind}Replaced`}
        label={`Đã thay đồng hồ ${KIND_NAMES[kind].toLowerCase()}`}
        checked={isReplaced}
        onChange={(event) => change({ [`${kind}Replaced`]: event.target.checked, [`${kind}Used`]: null })}
      />
    </div>
  )
}

function Estimate({ month, row }: { month: string; row: Row }) {
  const { used, saved } = useReading(month, row)
  const amount = (kind: Kind) => {
    const value = used(kind)
    return value === null || value < 0 ? '–' : `${spacedNumber(value)} ${UNITS[kind]}`
  }
  return (
    <Card>
      <Facts>
        <Fact label="Điện">{amount('electricity')}</Fact>
        <Fact label="Nước">{amount('water')}</Fact>
        <Fact label={`Cộng tiền phòng ${shortMonth(month)}`}>
          {saved?.bill ? dong(saved.bill.total) : '–'}
        </Fact>
      </Facts>
    </Card>
  )
}

function WholeList({ month, rows }: { month: string; rows: Row[] }) {
  return (
    <>
      <div className="overflow-x-auto rounded-card border border-line bg-surface">
        <table className="w-full text-left">
          <thead className="text-small">
            <tr className="*:px-2 *:py-3 first:*:pl-4">
              <th>Phòng</th>
              <th className="hidden text-right wide:table-cell">Điện cũ</th>
              <th>Điện mới</th>
              <th className="hidden text-right wide:table-cell">Nước cũ</th>
              <th>Nước mới</th>
              <th className="hidden text-right wide:table-cell">Tiền</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-line">
            {rows.map((row) => (
              <ListRow key={row.leaseId} month={month} row={row} />
            ))}
          </tbody>
        </table>
      </div>
      <Footer>
        <ButtonLink look="primary" to={`/chot-so/${month}/kiem-tra`}>
          Xong, kiểm tra
        </ButtonLink>
      </Footer>
    </>
  )
}

function ListRow({ month, row }: { month: string; row: Row }) {
  const { values, used, saved, change } = useReading(month, row)
  return (
    <tr className="*:px-2 *:py-1.5">
      <th scope="row" className="pl-4">
        {row.room}
      </th>
      {KINDS.map((kind) => {
        const isLower = (used(kind) ?? 0) < 0
        return [
          <td key={`${kind}-from`} className="hidden text-right tabular-nums wide:table-cell">
            {spacedNumber(row.from[kind])}
          </td>,
          <td key={kind}>
            <MeterInput
              aria-label={`${KIND_NAMES[kind]} phòng ${row.room}`}
              value={values[kind]}
              onChange={(value) => change({ [kind]: value })}
              aria-invalid={isLower || undefined}
              className="min-w-[88px]"
            />
            {isLower && <p className="text-overdue text-small">Nhỏ hơn {spacedNumber(row.from[kind])}</p>}
          </td>,
        ]
      })}
      <td className="hidden pr-4 text-right tabular-nums wide:table-cell">
        {saved?.bill ? dong(saved.bill.total) : '–'}
      </td>
    </tr>
  )
}

function ConflictDialog({ item, row }: { item: Waiting; row: Row }) {
  const queries = useQueryClient()
  const [tries, setTries] = useState(0)
  if (!item.other) return null
  const choices = [
    { title: 'Máy này', values: item.values, choose: () => keepMine(queries, item) },
    { title: 'Máy khác', values: item.other, choose: () => takeOther(queries, item) },
  ]
  return (
    // Opens again when it is closed, because nothing more is saved for this room until somebody chooses.
    <Dialog
      key={`${item.leaseId}-${tries}`}
      title={`Phòng ${row.room} có hai số khác nhau`}
      onClose={() => setTries(tries + 1)}
    >
      <p className="mb-4">Chọn số đúng theo đồng hồ.</p>
      <div className="divide-y divide-line rounded-card border border-line">
        {choices.map(({ title, values, choose }) => (
          <button
            key={title}
            type="button"
            onClick={choose}
            className="flex min-h-[60px] w-full items-center justify-between gap-3 px-4 py-3 text-left"
          >
            <b className="font-semibold">{title}</b>
            <span className="text-right tabular-nums">
              {KINDS.map((kind) => (
                <span key={kind} className="block">
                  {KIND_NAMES[kind]} {spacedNumber(values[kind] ?? 0)}
                </span>
              ))}
            </span>
          </button>
        ))}
      </div>
    </Dialog>
  )
}
