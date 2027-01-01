import { useQuery } from '@tanstack/react-query'
import { useState } from 'react'
import { useParams } from 'react-router'
import { dateText, dong, spacedNumber } from '../format'
import { Button } from '../ui/Button'
import { Card, Fact, Facts } from '../ui/Facts'
import { LoadFailed, Loading, Page } from '../ui/Page'
import { RoomDialog } from './RoomDialog'
import { roomQuery } from './rooms'

export function RoomPage() {
  const { id = '' } = useParams()
  const { data: room, error, isPending, refetch } = useQuery(roomQuery(id))
  const [editing, setEditing] = useState(false)
  if (isPending) return <Loading />
  if (!room) return <LoadFailed error={error} onRetry={refetch} />
  return (
    <Page
      title={`Phòng ${room.code}`}
      back="/phong"
      action={<Button onClick={() => setEditing(true)}>Sửa</Button>}
    >
      <Card>
        <Facts>
          <Fact label="Giá thuê">{dong(room.rent)}</Fact>
          {room.reading && (
            <>
              <Fact label="Số điện">{spacedNumber(room.reading.electricity)}</Fact>
              <Fact label="Số nước">{spacedNumber(room.reading.water)}</Fact>
              <Fact label="Ngày đọc số">{dateText(room.reading.readOn)}</Fact>
            </>
          )}
        </Facts>
      </Card>
      {editing && <RoomDialog room={room} onClose={() => setEditing(false)} />}
    </Page>
  )
}
