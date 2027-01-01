import { useQuery } from '@tanstack/react-query'
import { useState } from 'react'
import { Link } from 'react-router'
import { dateText } from '../format'
import { Button, ButtonLink } from '../ui/Button'
import { Card } from '../ui/Facts'
import { LoadFailed, Loading, Page } from '../ui/Page'
import { Tabs } from '../ui/Tabs'
import { Tag } from '../ui/Tag'
import { RoomDialog } from './RoomDialog'
import { endsSoon, type Lease, leasesQuery, type RoomSummary, roomsQuery } from './rooms'

const FILTERS = {
  all: { label: 'Tất cả', fits: () => true },
  empty: { label: 'Trống', fits: (lease?: Lease) => !lease },
  soon: { label: 'Sắp hết hạn', fits: (lease?: Lease) => lease !== undefined && endsSoon(lease) },
}
type Filter = keyof typeof FILTERS

export function RoomsPage() {
  const rooms = useQuery(roomsQuery)
  const leases = useQuery(leasesQuery)
  const [adding, setAdding] = useState(false)
  const [filter, setFilter] = useState<Filter>('all')
  if (rooms.isPending || leases.isPending) return <Loading />
  if (!rooms.data) return <LoadFailed error={rooms.error} onRetry={rooms.refetch} />
  if (!leases.data) return <LoadFailed error={leases.error} onRetry={leases.refetch} />
  const byRoom = new Map(leases.data.map((lease) => [lease.roomId, lease]))
  const matching = (key: Filter) => rooms.data.filter(({ id }) => FILTERS[key].fits(byRoom.get(id)))
  const shown = matching(filter)
  const add = () => setAdding(true)
  return (
    <Page title="Phòng" wide action={rooms.data.length > 0 && <Button onClick={add}>Thêm phòng</Button>}>
      {rooms.data.length === 0 ? (
        <Card title="Chưa có phòng nào">
          <p className="mb-5">Nhập từ file Excel, Word, PDF đang có, hoặc thêm từng phòng.</p>
          <div className="flex flex-wrap gap-2.5">
            <ButtonLink look="primary" to="/phong/nhap-file">
              Nhập từ file
            </ButtonLink>
            <Button onClick={add}>Thêm phòng</Button>
          </div>
        </Card>
      ) : (
        <>
          <Tabs
            active={filter}
            onChange={setFilter}
            tabs={(Object.keys(FILTERS) as Filter[]).map((key) => ({
              key,
              label: FILTERS[key].label,
              count: matching(key).length,
            }))}
          />
          {shown.length === 0 && <p className="px-4 py-8 text-center text-ink-soft">Không có phòng nào.</p>}
          <ul className="grid grid-cols-3 gap-2.5 wide:grid-cols-6 wide:gap-3">
            {shown.map((room) => (
              <RoomCard key={room.id} room={room} lease={byRoom.get(room.id)} />
            ))}
          </ul>
          <ButtonLink look="link" to="/phong/nhap-file" className="mt-4">
            Nhập từ file Excel, Word, PDF
          </ButtonLink>
        </>
      )}
      {adding && <RoomDialog onClose={() => setAdding(false)} />}
    </Page>
  )
}

function RoomCard({ room, lease }: { room: RoomSummary; lease?: Lease }) {
  return (
    <li>
      <Link
        to={`/phong/${room.id}`}
        className={`flex h-full min-h-[104px] flex-col items-start gap-0.5 rounded-card border px-2.5 py-3 ${
          lease ? 'border-line bg-surface' : 'border-line-strong border-dashed hover:bg-surface'
        }`}
      >
        <b className="max-w-full truncate text-[21px] leading-tight">{room.code}</b>
        {/* The last two words of a Vietnamese name are enough to know who it is. */}
        <span className="w-full truncate text-ink-soft text-small">
          {lease?.name.split(' ').slice(-2).join(' ')}
        </span>
        <span className="mt-auto max-w-full">
          {!lease && <span className="font-semibold text-small text-unpaid">Trống</span>}
          {lease && endsSoon(lease) && <Tag look="partial">{dateText(lease.endsOn).slice(0, 5)}</Tag>}
        </span>
      </Link>
    </li>
  )
}
