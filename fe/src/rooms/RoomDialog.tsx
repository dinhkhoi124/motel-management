import { useQueryClient } from '@tanstack/react-query'
import { api } from '../api'
import { numberOf } from '../format'
import { Button } from '../ui/Button'
import { Dialog } from '../ui/Dialog'
import { Field } from '../ui/Field'
import { Notice } from '../ui/Notice'
import { NumberField } from '../ui/NumberField'
import { useForm } from '../ui/useForm'
import type { Room } from './rooms'

/** Adds a room, or changes the given one. */
export function RoomDialog({ room, onClose }: { room?: Room; onClose: () => void }) {
  const queries = useQueryClient()
  const withMeters = !room || room.reading?.canCorrect
  const form = useForm(
    async (values) => {
      await api(room ? 'PUT' : 'POST', room ? `/rooms/${room.id}` : '/rooms', {
        code: values.code,
        rent: numberOf(values.rent),
        ...(withMeters && { electricity: numberOf(values.electricity), water: numberOf(values.water) }),
      })
      await queries.invalidateQueries({ queryKey: ['rooms'] })
      onClose()
    },
    {
      code: 'Nhập số phòng',
      rent: 'Nhập giá thuê',
      electricity: 'Nhập số điện trên đồng hồ',
      water: 'Nhập số nước trên đồng hồ',
    },
  )
  const { errors } = form
  return (
    <Dialog title={room ? `Sửa phòng ${room.code}` : 'Thêm phòng'} onClose={onClose}>
      <form {...form.props}>
        {form.problem && <Notice look="warning">{form.problem}</Notice>}
        <Field name="code" label="Số phòng" defaultValue={room?.code} error={errors.code} />
        <NumberField name="rent" label="Giá thuê mỗi tháng" start={room?.rent} error={errors.rent} />
        {withMeters && (
          <div className="grid gap-x-4 wide:grid-cols-2">
            <NumberField
              name="electricity"
              label="Số điện hiện tại"
              start={room?.reading?.electricity}
              error={errors.electricity}
            />
            <NumberField
              name="water"
              label="Số nước hiện tại"
              start={room?.reading?.water}
              error={errors.water}
            />
          </div>
        )}
        <Button type="submit" look="primary" className="w-full" busy={form.busy}>
          {room ? 'Lưu' : 'Thêm phòng'}
        </Button>
      </form>
    </Dialog>
  )
}
