import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router'
import { ApiError, api } from '../api'
import { InvoiceTag } from '../billing/InvoiceTag'
import { roomInvoicesQuery } from '../billing/invoices'
import { ListingDialog } from '../drafts/ListingDialog'
import { dateText, dong, monthText, spacedNumber, spacedPhone } from '../format'
import { explain } from '../texts'
import { Button, ButtonLink } from '../ui/Button'
import { Dialog } from '../ui/Dialog'
import { Card, Fact, Facts } from '../ui/Facts'
import { List } from '../ui/List'
import { Notice } from '../ui/Notice'
import { LoadFailed, Loading, Page } from '../ui/Page'
import { Tag } from '../ui/Tag'
import { ChargesCard } from './ChargesCard'
import { lastMoveOutQuery } from './move-outs'
import { RenewDialog } from './RenewDialog'
import { RoomDialog } from './RoomDialog'
import { endsSoon, type Lease, leasesQuery, type Room, reloadRooms, roomQuery } from './rooms'

type Open = 'room' | 'renew' | 'listing' | 'remove'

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
          <>
            <LeaseCard lease={lease} onOpen={setOpen} />
            <ChargesCard room={room} lease={lease} />
          </>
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
            <Button onClick={() => setOpen('listing')}>Soạn bài đăng</Button>
            <MoveOutCard roomId={id} />
            {room.reading?.kind === 'initial' && (
              <Button look="link" onClick={() => setOpen('remove')}>
                Thêm nhầm, xóa phòng này
              </Button>
            )}
          </>
        )}
        <InvoicesCard roomId={id} />
        {room.reading && <MetersCard reading={room.reading} />}
      </div>
      {open === 'room' && <RoomDialog room={room} onClose={close} />}
      {open === 'remove' && <RemoveDialog room={room} onClose={close} />}
      {open === 'listing' && <ListingDialog room={room} onClose={close} />}
      {open === 'renew' && lease && <RenewDialog room={room} lease={lease} onClose={close} />}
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
        <ButtonLink to="tra-phong">Trả phòng</ButtonLink>
        <ButtonLink to="hop-dong" className="col-span-2">
          Sửa hợp đồng
        </ButtonLink>
      </div>
    </Card>
  )
}

function RemoveDialog({ room, onClose }: { room: Room; onClose: () => void }) {
  const queries = useQueryClient()
  const navigate = useNavigate()
  const remove = useMutation({
    mutationFn: () => api('DELETE', `/rooms/${room.id}`),
    onSuccess: async () => {
      navigate('/phong', { replace: true })
      queries.removeQueries({ queryKey: ['rooms', room.id] })
      await reloadRooms(queries)
    },
  })
  return (
    <Dialog title={`Xóa phòng ${room.code}?`} onClose={onClose}>
      {remove.error instanceof ApiError && <Notice look="warning">{explain(remove.error)}</Notice>}
      <p className="mb-5">Phòng và số điện nước ban đầu bị xóa hẳn. Muốn có lại thì thêm phòng mới.</p>
      <div className="grid grid-cols-2 gap-3">
        <Button onClick={onClose}>Không</Button>
        <Button look="danger" busy={remove.isPending} onClick={() => remove.mutate()}>
          Xóa phòng
        </Button>
      </div>
    </Dialog>
  )
}

/** The tenant who left last, for as long as the room is empty. */
function MoveOutCard({ roomId }: { roomId: string }) {
  const queries = useQueryClient()
  const { data } = useQuery(lastMoveOutQuery(roomId))
  const undo = useMutation({
    mutationFn: (leaseId: string) => api('POST', `/move-outs/${leaseId}/undo`),
    onSuccess: () =>
      Promise.all([reloadRooms(queries), queries.invalidateQueries({ queryKey: ['invoices'] })]),
  })
  const last = data?.moveOut
  if (!last) return null
  return (
    <Card title="Người thuê trước">
      {undo.error instanceof ApiError && <Notice look="warning">{explain(undo.error)}</Notice>}
      <Facts>
        <Fact label="Tên">{last.name}</Fact>
        <Fact label="Ngày dọn đi">{dateText(last.endedOn)}</Fact>
        <Fact label="Tiền cọc">{dong(last.deposit)}</Fact>
        <Fact label={last.balance < 0 ? 'Thiếu lúc trả phòng' : 'Đã hoàn lại'}>
          {dong(Math.abs(last.balance))}
        </Fact>
      </Facts>
      <Button className="mt-4 w-full" busy={undo.isPending} onClick={() => undo.mutate(last.leaseId)}>
        Ghi nhầm, hoàn tác trả phòng
      </Button>
    </Card>
  )
}

function InvoicesCard({ roomId }: { roomId: string }) {
  const { data = [] } = useQuery(roomInvoicesQuery(roomId))
  if (data.length === 0) return null
  return (
    <section>
      <h2 className="mb-3 font-bold text-[19px]">Hóa đơn</h2>
      <List>
        {data.map((invoice) => (
          <li key={invoice.id}>
            <Link
              to={`/hoa-don/${invoice.id}`}
              className="flex min-h-[60px] items-center gap-3 px-4 py-3 hover:bg-page"
            >
              <span className="min-w-0 flex-1">
                <b className="block font-semibold">{monthText(invoice.month)}</b>
                <span className="text-ink-soft text-small">{invoice.name}</span>
              </span>
              <span className="text-right">
                <span className="block font-semibold tabular-nums">
                  {dong(invoice.left || invoice.total)}
                </span>
                <InvoiceTag invoice={invoice} />
              </span>
            </Link>
          </li>
        ))}
      </List>
    </section>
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
