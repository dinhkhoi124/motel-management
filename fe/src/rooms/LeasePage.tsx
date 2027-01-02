import { useQuery, useQueryClient } from '@tanstack/react-query'
import { type ReactNode, useState } from 'react'
import { Navigate, useNavigate, useParams } from 'react-router'
import { api } from '../api'
import { dayBefore, numberOf, today, yearAfter } from '../format'
import { Button } from '../ui/Button'
import { Checkbox } from '../ui/Checkbox'
import { Card } from '../ui/Facts'
import { Field } from '../ui/Field'
import { Notice } from '../ui/Notice'
import { NumberField } from '../ui/NumberField'
import { LoadFailed, Loading, Page } from '../ui/Page'
import { Select } from '../ui/Select'
import { useForm } from '../ui/useForm'
import { type Lease, leasesQuery, type Room, reloadRooms, roomQuery } from './rooms'

/** Lets an empty room, or corrects the lease of an occupied one. */
export function LeasePage({ edit = false }: { edit?: boolean }) {
  const { id = '' } = useParams()
  const room = useQuery(roomQuery(id))
  const leases = useQuery(leasesQuery)
  if (room.isPending || leases.isPending) return <Loading />
  if (!room.data) return <LoadFailed error={room.error} onRetry={room.refetch} />
  if (!leases.data) return <LoadFailed error={leases.error} onRetry={leases.refetch} />
  const lease = leases.data.find(({ roomId }) => roomId === id)
  if (Boolean(lease) !== edit) return <Navigate to={`/phong/${id}`} replace />
  return <LeaseForm room={room.data} lease={lease} />
}

function LeaseForm({ room, lease }: { room: Room; lease?: Lease }) {
  const queries = useQueryClient()
  const navigate = useNavigate()
  const back = `/phong/${room.id}`
  const [startedOn, setStartedOn] = useState(lease?.startedOn ?? today())
  const [readOn, setReadOn] = useState<string>()
  // Later readings are calculated from this one, so it is fixed after that.
  const withReading = !lease || room.reading?.kind === 'move_in'
  const form = useForm(
    async (values) => {
      const body = {
        name: values.name,
        phone: values.phone,
        address: values.address,
        idNumber: values.idNumber,
        idNumberConsent: values.idNumberConsent === 'on',
        occupants: numberOf(values.occupants),
        startedOn: values.startedOn,
        endsOn: values.endsOn,
        rent: numberOf(values.rent),
        deposit: numberOf(values.deposit),
      }
      const reading = {
        readOn: values.readOn,
        electricity: numberOf(values.electricity),
        water: numberOf(values.water),
      }
      if (lease) await api('PUT', `/leases/${lease.id}`, { ...body, ...(withReading && { reading }) })
      else await api('POST', '/leases', { roomId: room.id, ...body, ...reading })
      await reloadRooms(queries)
      navigate(back)
    },
    {
      name: 'Nhập họ tên',
      phone: 'Nhập số điện thoại',
      occupants: 'Nhập số người ở',
      startedOn: 'Chọn ngày vào',
      endsOn: 'Chọn ngày hết hạn',
      rent: 'Nhập giá thuê',
      deposit: 'Nhập tiền cọc, không có thì nhập 0',
      readOn: 'Chọn ngày đọc số',
      electricity: 'Nhập số điện trên đồng hồ',
      water: 'Nhập số nước trên đồng hồ',
    },
  )
  const { errors } = form
  return (
    <Page title={lease ? `Sửa hợp đồng phòng ${room.code}` : `Cho thuê phòng ${room.code}`} back={back}>
      <form {...form.props} className="flex flex-col gap-5">
        <Card title="Người thuê">
          <Field name="name" label="Họ tên" defaultValue={lease?.name} error={errors.name} />
          <Columns>
            <Field
              name="phone"
              label="Điện thoại"
              inputMode="tel"
              defaultValue={lease?.phone}
              error={errors.phone}
            />
            <Select
              name="address"
              label="Gọi trong tin nhắn"
              defaultValue={lease?.address ?? 'em'}
              options={{ con: 'con', em: 'em', bạn: 'bạn', anh: 'anh', chị: 'chị' }}
              error={errors.address}
            />
            <NumberField
              name="occupants"
              label="Số người ở"
              start={lease?.occupants ?? 1}
              error={errors.occupants}
            />
            <Field
              name="idNumber"
              label="Số CCCD, không bắt buộc"
              inputMode="numeric"
              placeholder={lease?.idNumberLast4 ? `•••• ${lease.idNumberLast4}` : undefined}
              error={errors.idNumber}
            />
          </Columns>
          <Checkbox
            name="idNumberConsent"
            label="Người thuê đồng ý cho lưu CCCD"
            defaultChecked={Boolean(lease?.idNumberLast4)}
          />
          {lease?.idNumberLast4 && (
            <p className="text-ink-soft text-small">
              Bỏ chọn rồi lưu là xóa số CCCD đang giữ. Người thuê dọn đi được 12 tháng thì số này tự xóa.
            </p>
          )}
        </Card>
        <Card title="Hợp đồng">
          <Columns>
            <Field
              name="startedOn"
              type="date"
              label="Ngày vào"
              value={startedOn}
              onChange={(event) => setStartedOn(event.target.value)}
              error={errors.startedOn}
            />
            <Field
              name="endsOn"
              type="date"
              label="Hợp đồng đến"
              defaultValue={lease?.endsOn ?? dayBefore(yearAfter(today()))}
              error={errors.endsOn}
            />
            <NumberField
              name="rent"
              label="Giá thuê"
              start={lease?.nextRent?.rent ?? lease?.rent ?? room.rent}
              error={errors.rent}
            />
            <NumberField
              name="deposit"
              label="Tiền cọc"
              start={lease?.deposit ?? room.rent}
              error={errors.deposit}
            />
          </Columns>
        </Card>
        {withReading && (
          <Card title="Đồng hồ">
            <p className="mb-4 text-ink-soft">
              Người mới vào thì nhập số hôm nhận phòng. Người đang ở sẵn thì nhập ngày và số của lần chốt gần
              nhất.
            </p>
            <Field
              name="readOn"
              type="date"
              label="Ngày đọc số"
              value={readOn ?? (lease ? room.reading?.readOn : startedOn)}
              onChange={(event) => setReadOn(event.target.value)}
              error={errors.readOn}
            />
            <Columns>
              <NumberField
                name="electricity"
                label="Số điện"
                start={room.reading?.electricity}
                error={errors.electricity}
              />
              <NumberField name="water" label="Số nước" start={room.reading?.water} error={errors.water} />
            </Columns>
          </Card>
        )}
        <div>
          {form.problem && <Notice look="warning">{form.problem}</Notice>}
          <Button type="submit" look="primary" className="w-full" busy={form.busy}>
            Lưu hợp đồng
          </Button>
        </div>
      </form>
    </Page>
  )
}

const Columns = ({ children }: { children: ReactNode }) => (
  <div className="grid gap-x-4 wide:grid-cols-2">{children}</div>
)
