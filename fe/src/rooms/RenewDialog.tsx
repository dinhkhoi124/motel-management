import { useQueryClient } from '@tanstack/react-query'
import { api } from '../api'
import { dateText, numberOf, yearAfter } from '../format'
import { Button } from '../ui/Button'
import { Dialog } from '../ui/Dialog'
import { Field } from '../ui/Field'
import { Notice } from '../ui/Notice'
import { NumberField } from '../ui/NumberField'
import { useForm } from '../ui/useForm'
import { type Lease, type Room, reloadRooms } from './rooms'

interface Props {
  room: Room
  lease: Lease
  onClose: () => void
}

export function RenewDialog({ room, lease, onClose }: Props) {
  const queries = useQueryClient()
  const form = useForm(
    async ({ endsOn, rent }) => {
      await api('POST', `/leases/${lease.id}/renew`, { endsOn, rent: numberOf(rent) })
      await reloadRooms(queries)
      onClose()
    },
    { endsOn: 'Chọn ngày hết hạn mới', rent: 'Nhập giá thuê' },
  )
  return (
    <Dialog title={`Gia hạn phòng ${room.code}`} onClose={onClose}>
      <form {...form.props}>
        {form.problem && <Notice look="warning">{form.problem}</Notice>}
        <p className="mb-4">Hợp đồng hiện tại đến {dateText(lease.endsOn)}. Giá mới tính từ ngày hôm sau.</p>
        <Field
          name="endsOn"
          type="date"
          label="Hợp đồng đến"
          defaultValue={yearAfter(lease.endsOn)}
          error={form.errors.endsOn}
        />
        <NumberField
          name="rent"
          label="Giá thuê"
          start={lease.nextRent?.rent ?? lease.rent}
          error={form.errors.rent}
        />
        <Button type="submit" look="primary" className="w-full" busy={form.busy}>
          Gia hạn
        </Button>
      </form>
    </Dialog>
  )
}
