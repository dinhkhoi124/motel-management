import { keepPreviousData, useQuery } from '@tanstack/react-query'
import type { ReactNode } from 'react'
import { Link, useSearchParams } from 'react-router'
import { SummaryCard } from '../drafts/SummaryCard'
import { dong, spacedNumber } from '../format'
import { CATEGORY_NAMES, type Category } from '../money/expenses'
import { useTasks } from '../tasks/useTasks'
import { Button, ButtonLink } from '../ui/Button'
import { Card, Fact, Facts } from '../ui/Facts'
import { Field } from '../ui/Field'
import { House } from '../ui/House'
import { Icon } from '../ui/icons'
import { LinkRow, List } from '../ui/List'
import { LoadFailed, Loading, Page } from '../ui/Page'
import { Progress } from '../ui/Progress'
import { COLORS, ColumnChart, Ring, useChoice } from './charts'
import { type Overview, overviewQuery, type Status } from './overview'
import { PeriodStepper } from './PeriodStepper'
import { asKind, barText, type Kind, kindOf, periodText } from './periods'

const KINDS: Record<Kind, string> = { month: 'Tháng', quarter: 'Quý', year: 'Năm', days: 'Tự chọn' }

/** Received money may miss a little and still count as the whole. */
const COMPLETE = 0.95

export function OverviewPage() {
  const [search, setSearch] = useSearchParams()
  const { data, error, isPending, refetch } = useQuery({
    ...overviewQuery(search.get('ky') ?? undefined),
    placeholderData: keepPreviousData,
  })
  const [task] = useTasks().tasks ?? []
  const change = (ky: string) => setSearch({ ky }, { replace: true })
  if (isPending) return <Loading />
  if (!data) return <LoadFailed error={error} onRetry={refetch} />
  const period = search.get('ky') ?? data.period
  const kind = kindOf(period)
  return (
    <Page title="Tổng quan" wide header={<Hero />}>
      {task && (
        <div className="mb-5">
          <List>
            <LinkRow to={task.to} title={task.title} detail={task.detail} />
          </List>
        </div>
      )}
      <div className="mb-3 flex gap-[18px] border-line-strong/40 border-b">
        {(Object.keys(KINDS) as Kind[]).map((one) => (
          <button
            key={one}
            type="button"
            aria-pressed={one === kind}
            onClick={() => one !== kind && change(asKind(period, one))}
            className="min-h-12 flex-none border-transparent border-b-3 font-semibold text-ink-soft aria-pressed:border-primary aria-pressed:text-primary"
          >
            {KINDS[one]}
          </button>
        ))}
      </div>
      {kind === 'days' ? (
        <Days period={period} onChange={change} />
      ) : (
        <PeriodStepper period={period} onChange={change} />
      )}
      <div className="grid gap-3 wide:grid-cols-3">
        <Received data={data} />
        <Net data={data} />
        <Occupied data={data} />
      </div>
      <div className="mt-3 grid items-start gap-3 wide:grid-cols-2">
        <CashCard data={data} onSee={change} />
        <StatusCard data={data} />
        <CategoryCard data={data} />
        <UsageCard data={data} />
        {data.bills > 0 && kind !== 'days' && <SummaryCard key={period} period={period} />}
      </div>
    </Page>
  )
}

/** On a phone, the settings have no place in the menu. */
function Hero() {
  return (
    <div className="-mx-5 -mt-5 mb-5 flex h-[132px] items-center overflow-hidden bg-[#dfe9fa] pl-5 wide:mx-0 wide:mt-0 wide:mb-6 wide:rounded-card">
      <h1 className="flex-1 whitespace-nowrap font-bold text-title leading-tight wide:text-[32px]">
        Tổng quan
      </h1>
      <div aria-hidden="true" className="-mb-8 h-[138px] w-[170px] flex-none self-end [&>svg]:size-full">
        <House />
      </div>
      <Link
        to="/cai-dat"
        aria-label="Cài đặt"
        className="grid size-14 flex-none place-items-center self-start wide:hidden"
      >
        <Icon name="settings" />
      </Link>
    </div>
  )
}

function Days({ period, onChange }: { period: string; onChange: (period: string) => void }) {
  const [from = '', to = ''] = period.split('_')
  const change = (start: string, end: string) => {
    // An empty field while typing, or the wrong order, waits for the next change.
    if (start.startsWith('20') && end.startsWith('20') && start <= end) onChange(`${start}_${end}`)
  }
  return (
    <div className="grid grid-cols-2 gap-3">
      <Field
        name="from"
        type="date"
        label="Từ ngày"
        defaultValue={from}
        onChange={(event) => change(event.target.value, to)}
      />
      <Field
        name="to"
        type="date"
        label="Đến ngày"
        defaultValue={to}
        onChange={(event) => change(from, event.target.value)}
      />
    </div>
  )
}

const Big = ({ children }: { children: ReactNode }) => (
  <p className="font-bold text-[30px] tabular-nums leading-tight">{children}</p>
)
const Small = ({ children }: { children: ReactNode }) => (
  <p className="mt-2 text-ink-soft text-small tabular-nums">{children}</p>
)

/** "Ít hơn tháng trước 88.000đ" */
function compare(kind: Kind, now: number, before: number | undefined, text = dong): string | null {
  if (before === undefined) return null
  const last = kind === 'quarter' ? 'quý trước' : 'tháng trước'
  if (now === before) return `Bằng ${last}`
  return `${now > before ? 'Nhiều hơn' : 'Ít hơn'} ${last} ${text(Math.abs(now - before))}`
}

const isComplete = ({ due, received }: Overview) => due > 0 && received / due >= COMPLETE

function Received({ data }: { data: Overview }) {
  const { kind, due, received, left, bills, previous } = data
  const more = isComplete(data) && compare(kind, received, previous?.received)
  return (
    <Card>
      <p className="text-ink-soft">Đã thu</p>
      <Big>{dong(received)}</Big>
      {kind !== 'days' && <Progress value={due ? Math.min(1, Math.max(0, received / due)) : 0} />}
      <div className="mt-3">
        <Facts>
          <Fact label={kind === 'days' ? 'Phải thu, đến hạn trong những ngày này' : 'Phải thu'}>
            {bills === 0 ? 'Chưa có hóa đơn' : dong(due)}
          </Fact>
          {left > 0 && <Fact label="Còn thiếu">{dong(left)}</Fact>}
        </Facts>
      </div>
      {more && <Small>{more}</Small>}
    </Card>
  )
}

function Net({ data }: { data: Overview }) {
  const { kind, received, spent, bills, previous } = data
  const net = received - spent
  const note =
    bills === 0 || kind === 'days'
      ? null
      : isComplete(data)
        ? compare(kind, net, previous ? previous.received - previous.spent : undefined)
        : 'Chưa thu đủ'
  return (
    <Card>
      <p className="text-ink-soft">{net < 0 ? 'Lỗ' : 'Lời'}</p>
      <Big>{dong(Math.abs(net))}</Big>
      {note && <Small>{note}</Small>}
      <div className="mt-3">
        <Facts>
          <Fact label="Đã chi">{dong(spent)}</Fact>
        </Facts>
      </div>
      {previous && <Small>{compare(kind, spent, previous.spent)}</Small>}
    </Card>
  )
}

const oneDigit = (value: number) => String(Math.round(value * 10) / 10).replace('.', ',')

function Occupied({ data: { kind, occupied, rooms, previous } }: { data: Overview }) {
  const isAverage = kind === 'quarter' || kind === 'year'
  if (occupied === null || rooms === 0)
    return (
      <Card>
        <p className="text-ink-soft">Phòng đang ở</p>
        <Small>Chưa có số liệu.</Small>
      </Card>
    )
  return (
    <Card>
      <p className="text-ink-soft">Phòng đang ở{isAverage && ', trung bình'}</p>
      <Big>
        {oneDigit(occupied)}/{rooms}
      </Big>
      <Progress value={Math.min(1, occupied / rooms)} />
      {previous && previous.occupied !== null && (
        <Small>
          {compare(
            kind,
            Math.round(occupied * 10) / 10,
            Math.round(previous.occupied * 10) / 10,
            (value) => `${oneDigit(value)} phòng`,
          )}
        </Small>
      )}
    </Card>
  )
}

/** The column that stands for the period itself, or the last one that has begun. */
const startBar = ({ kind, period, bars }: Overview) => {
  const own = bars.findIndex((bar) => bar.period === period)
  if (kind === 'month' || kind === 'quarter') return Math.max(0, own)
  const last = bars.findLastIndex(({ received, spent }) => received !== 0 || spent !== 0)
  return last === -1 ? bars.length - 1 : last
}

const millions = (value: number) => {
  const text = (value / 1e6).toFixed(Math.abs(value) >= 1e8 ? 0 : 1)
  return text.replace('.', ',').replace(/,0$/, '')
}

const Foot = ({ children }: { children: ReactNode }) => (
  <div className="mt-2 border-line border-t pt-3">{children}</div>
)

function CashCard({ data, onSee }: { data: Overview; onSee: (period: string) => void }) {
  const [chosen, choose] = useChoice(data.period, startBar(data))
  const bar = data.bars[chosen]
  return (
    <Card title="Thu và chi">
      <div className="mb-4 flex gap-[18px] text-small">
        {(
          [
            ['Thu', COLORS.received],
            ['Chi', COLORS.spent],
          ] as const
        ).map(([name, color]) => (
          <span key={name} className="flex items-center gap-[7px]">
            <span aria-hidden="true" className="size-3 rounded-[3px]" style={{ background: color }} />
            {name}
          </span>
        ))}
      </div>
      <ColumnChart
        columns={data.bars.map(({ period, received, spent }) => ({
          key: period,
          label: barText(period, data.kind === 'year'),
          text: `${periodText(period)}: thu ${dong(received)}, chi ${dong(spent)}`,
          values: [received, spent],
        }))}
        colors={[COLORS.received, COLORS.spent]}
        chosen={chosen}
        onChoose={choose}
        axis={(value) => `${millions(value)} tr`}
      />
      {bar && (
        <Foot>
          <b className="mb-2 block">{periodText(bar.period)}</b>
          <Facts>
            <Fact label="Thu">{dong(bar.received)}</Fact>
            <Fact label="Chi">{dong(bar.spent)}</Fact>
            <Fact label={bar.received < bar.spent ? 'Lỗ' : 'Lời'}>
              {dong(Math.abs(bar.received - bar.spent))}
            </Fact>
          </Facts>
          {data.kind !== 'days' && bar.period !== data.period && (
            <Button look="link" onClick={() => onSee(bar.period)}>
              Xem {periodText(bar.period).toLowerCase()}
            </Button>
          )}
        </Foot>
      )}
    </Card>
  )
}

const STATUS_LOOKS: Record<Status, { name: string; color: string }> = {
  paid: { name: 'Đã đóng', color: '#15834F' },
  partial: { name: 'Đóng một phần', color: '#E29A1C' },
  waiting: { name: 'Chưa đóng', color: '#8494A5' },
  late: { name: 'Trễ hạn', color: '#D63B4B' },
}

const Nothing = ({ children }: { children: ReactNode }) => (
  <p className="py-6 text-center text-ink-soft">{children}</p>
)
const noBills = (kind: Kind) =>
  kind === 'days' ? 'Không có hóa đơn đến hạn trong những ngày này.' : 'Chưa có hóa đơn.'

function StatusCard({ data: { kind, period, bills, statuses } }: { data: Overview }) {
  const [chosen, choose] = useChoice<Status | null>(period, null)
  const owed = statuses.find(({ status }) => status === chosen)
  return (
    <Card title="Tình trạng đóng tiền">
      {bills === 0 ? (
        <Nothing>{noBills(kind)}</Nothing>
      ) : (
        <Ring
          parts={statuses.map(({ status, count }) => ({
            ...{ key: status, ...STATUS_LOOKS[status], value: count },
            ...{ note: String(count), big: String(count) },
          }))}
          middle={{ big: String(bills), small: 'hóa đơn' }}
          chosen={chosen}
          onChoose={choose}
        />
      )}
      {owed && owed.count > 0 && (
        <Foot>
          {owed.left > 0 && (
            <Facts>
              <Fact label={`${STATUS_LOOKS[owed.status].name}, còn thiếu`}>{dong(owed.left)}</Fact>
            </Facts>
          )}
          <ButtonLink
            look="link"
            to={`/thu-tien?xem=${owed.status === 'paid' ? 'paid' : 'due'}${kind === 'month' ? `&thang=${period}` : ''}`}
          >
            Xem danh sách
          </ButtonLink>
        </Foot>
      )}
    </Card>
  )
}

const CATEGORY_COLORS: Partial<Record<Category, string>> = {
  electricity: '#1D5FD1',
  water: '#E8890C',
  internet: '#0E9384',
  trash: '#7A5AC8',
  repair: '#D4478A',
}

function CategoryCard({ data: { kind, period, spent, categories } }: { data: Overview }) {
  const [chosen, choose] = useChoice<Category | null>(period, null)
  // Tax is rare and has no colour of its own.
  const { tax = 0, other = 0, ...rest } = categories
  const all: [Category, number][] = [
    ...(Object.keys(CATEGORY_COLORS) as Category[]).map((key): [Category, number] => [
      key,
      (rest as Partial<Record<Category, number>>)[key] ?? 0,
    ]),
    ['other', tax + other],
  ]
  return (
    <Card title="Tiền chi vào đâu">
      {spent === 0 ? (
        <Nothing>Chưa có khoản chi.</Nothing>
      ) : (
        <Ring
          parts={all.map(([key, value]) => ({
            ...{ key, value, name: CATEGORY_NAMES[key], color: CATEGORY_COLORS[key] ?? '#8494A5' },
            ...{ note: dong(value), big: `${Math.round((value / spent) * 100)}%` },
          }))}
          middle={{ big: millions(spent), small: 'triệu' }}
          chosen={chosen}
          onChoose={choose}
        />
      )}
      {chosen && kind === 'month' && (
        <Foot>
          <ButtonLink look="link" to={`/thu-chi?thang=${period}`}>
            Xem khoản chi
          </ButtonLink>
        </Foot>
      )}
    </Card>
  )
}

const USES = {
  electricity: { title: 'Điện, kWh', unit: 'kWh' },
  water: { title: 'Nước, khối', unit: 'khối' },
}

function UsageCard({ data }: { data: Overview }) {
  return (
    <Card title="Điện và nước">
      {data.bills === 0 ? (
        <Nothing>{noBills(data.kind)}</Nothing>
      ) : (
        <div className="flex flex-col gap-6">
          <Usage data={data} kind="electricity" />
          <Usage data={data} kind="water" />
        </div>
      )}
    </Card>
  )
}

function Usage({ data, kind }: { data: Overview; kind: keyof typeof USES }) {
  const [chosen, choose] = useChoice(data.period, startBar(data))
  const { title, unit } = USES[kind]
  const bar = data.bars[chosen]
  const top = data.most?.[kind]
  return (
    <section>
      <h3 className="mb-4 font-semibold">{title}</h3>
      <ColumnChart
        columns={data.bars.map((one) => ({
          key: one.period,
          label: barText(one.period, data.kind === 'year'),
          text: `${periodText(one.period)}: ${spacedNumber(one[kind])} ${unit}`,
          values: [one[kind]],
        }))}
        colors={[COLORS.used]}
        chosen={chosen}
        onChoose={choose}
        axis={spacedNumber}
      />
      {bar && (
        <p className="flex justify-between gap-4 tabular-nums">
          <span>{periodText(bar.period)}</span>
          <b className="font-semibold">
            {spacedNumber(bar[kind])} {unit}
          </b>
        </p>
      )}
      {top && (
        <Link
          to={`/phong/${top.roomId}`}
          className="flex min-h-12 items-center justify-between gap-4 text-primary tabular-nums"
        >
          <span>Dùng nhiều nhất: phòng {top.room}</span>
          <span>
            {spacedNumber(top.used)} {unit}
          </span>
        </Link>
      )}
    </section>
  )
}
