import { useQuery } from '@tanstack/react-query'
import { useState } from 'react'
import { useParams } from 'react-router'
import { dateText, dong, spacedNumber, spacedPhone } from '../format'
import { Button, ButtonLink } from '../ui/Button'
import { Card, Fact, Facts } from '../ui/Facts'
import { LoadFailed, Loading, Page } from '../ui/Page'
import { Tag } from '../ui/Tag'
import { EndDialog, RenewDialog } from './LeaseDialogs'
import { RoomDialog } from './RoomDialog'
import { endsSoon, type Lease, leasesQuery, type Room, roomQuery } from './rooms'

type Open = 'room' | 'renew' | 'end'

export function RoomPage() {
  const { id = '' } = useParams()
  const { data: room, error, isPending, refetch } = useQuery(roomQuery(id))
  const leases = useQuery(leasesQuery)
  const [open, setOpen] = useState<Open | null>(null)
  if (isPending || leases.isPending) return <Loading />
  if (!room) return <LoadFailed error={error} onRetry={refetch} />
  if (!leases.data) return <LoadFailed error={leases.error} onRetry={leases.refetch} />
  const lease = leases.data.find(({ roomId }) => roomId === id)
  const close = () => setOpen(null)
  return (
    <Page
      title={`Phòng ${room.code}`}
      back="/phong"
      action={<Button onClick={() => setOpen('room')}>Sửa phòng</Button>}
    >
      <div className="flex flex-col gap-5">
        {lease ? (
          <LeaseCard lease={lease} onOpen={setOpen} />
        ) : (
          <>
            <Card>
              <Facts>
                {room.reading?.kind === 'move_out' && (
                  <Fact label="Trống từ">{dateText(room.reading.readOn)}</Fact>
                )}
                <Fact label="Giá thuê">{dong(room.rent)}</Fact>
              </Facts>
            </Card>
            <ButtonLink look="primary" to="cho-thue">
              Cho thuê
            </ButtonLink>
          </>
        )}
        {room.reading && <MetersCard reading={room.reading} />}
      </div>
      {open === 'room' && <RoomDialog room={room} onClose={close} />}
      {open === 'renew' && lease && <RenewDialog room={room} lease={lease} onClose={close} />}
      {open === 'end' && lease && <EndDialog room={room} lease={lease} onClose={close} />}
    </Page>
  )
}

function LeaseCard({ lease, onOpen }: { lease: Lease; onOpen: (dialog: Open) => void }) {
  return (
    <Card>
      <Facts>
        <Fact label="Người thuê">{lease.name}</Fact>
        <Fact label="Điện thoại">
          <a href={`tel:${lease.phone}`} className="-my-2.5 inline-block py-2.5 text-primary">
            {spacedPhone(lease.phone)}
          </a>
        </Fact>
        <Fact label="Số người ở">{lease.occupants}</Fact>
        <Fact label="CCCD">{lease.idNumberLast4 ? `•••• ${lease.idNumberLast4}` : 'Chưa có'}</Fact>
        <Fact label="Ngày vào">{dateText(lease.startedOn)}</Fact>
        <Fact label="Hợp đồng đến">
          {endsSoon(lease) ? <Tag look="partial">{dateText(lease.endsOn)}</Tag> : dateText(lease.endsOn)}
        </Fact>
        <Fact label="Giá thuê">{dong(lease.rent)}</Fact>
        {lease.nextRent && (
          <Fact label={`Giá từ ${dateText(lease.nextRent.from)}`}>{dong(lease.nextRent.rent)}</Fact>
        )}
        <Fact label="Tiền cọc">{dong(lease.deposit)}</Fact>
      </Facts>
      <div className="mt-4 grid grid-cols-2 gap-3">
        <Button onClick={() => onOpen('renew')}>Gia hạn</Button>
        <Button onClick={() => onOpen('end')}>Trả phòng</Button>
        <ButtonLink to="hop-dong" className="col-span-2">
          Sửa hợp đồng
        </ButtonLink>
      </div>
    </Card>
  )
}

function MetersCard({ reading }: { reading: NonNullable<Room['reading']> }) {
  return (
    <Card title="Số điện nước gần nhất">
      <Facts>
        <Fact label="Điện">{spacedNumber(reading.electricity)}</Fact>
        <Fact label="Nước">{spacedNumber(reading.water)}</Fact>
        <Fact label="Ngày đọc số">{dateText(reading.readOn)}</Fact>
      </Facts>
    </Card>
  )
}
