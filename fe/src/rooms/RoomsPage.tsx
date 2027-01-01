import { useQuery } from '@tanstack/react-query'
import { useState } from 'react'
import { Link } from 'react-router'
import { Button } from '../ui/Button'
import { Card } from '../ui/Facts'
import { LoadFailed, Loading, Page } from '../ui/Page'
import { RoomDialog } from './RoomDialog'
import { roomsQuery } from './rooms'

export function RoomsPage() {
  const rooms = useQuery(roomsQuery)
  const [adding, setAdding] = useState(false)
  if (rooms.isPending) return <Loading />
  if (!rooms.data) return <LoadFailed error={rooms.error} onRetry={rooms.refetch} />
  const add = () => setAdding(true)
  return (
    <Page title="Phòng" wide action={rooms.data.length > 0 && <Button onClick={add}>Thêm phòng</Button>}>
      {rooms.data.length === 0 ? (
        <Card title="Chưa có phòng nào">
          <p className="mb-5">Thêm từng phòng kèm giá thuê và số điện nước hiện tại.</p>
          <Button look="primary" onClick={add}>
            Thêm phòng
          </Button>
        </Card>
      ) : (
        <ul className="grid grid-cols-3 gap-2.5 wide:grid-cols-6 wide:gap-3">
          {rooms.data.map((room) => (
            <li key={room.id}>
              <Link
                to={`/phong/${room.id}`}
                className="flex h-full min-h-24 flex-col items-start gap-0.5 rounded-card border border-line-strong border-dashed px-2.5 py-3 hover:bg-surface"
              >
                <b className="max-w-full truncate text-[21px] leading-tight">{room.code}</b>
                <span className="mt-auto font-semibold text-small text-unpaid">Trống</span>
              </Link>
            </li>
          ))}
        </ul>
      )}
      {adding && <RoomDialog onClose={() => setAdding(false)} />}
    </Page>
  )
}
