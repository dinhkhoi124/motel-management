import { useQuery } from '@tanstack/react-query'
import { useState } from 'react'
import { Link } from 'react-router'
import { api } from '../api'
import { dateText, today } from '../format'
import { leasesQuery, roomsQuery } from '../rooms/rooms'
import { Button } from '../ui/Button'
import { Dialog } from '../ui/Dialog'
import { Card } from '../ui/Facts'
import { PasswordField } from '../ui/Field'
import { List } from '../ui/List'
import { Notice } from '../ui/Notice'
import { LoadFailed, Loading, Page } from '../ui/Page'
import { useForm } from '../ui/useForm'
import { excelFile } from './excel'

interface Resident {
  code: string
  name: string
  idNumber: string | null
  phone: string
  occupants: number
  startedOn: string
  endsOn: string
}

/** Who to register with the police. The screen shows only the end of an ID number, and the file all of it. */
export function ResidencePage() {
  const rooms = useQuery(roomsQuery)
  const leases = useQuery(leasesQuery)
  const [asking, setAsking] = useState(false)
  const [isDone, setDone] = useState(false)
  if (rooms.isPending || leases.isPending) return <Loading />
  if (!rooms.data) return <LoadFailed error={rooms.error} onRetry={rooms.refetch} />
  if (!leases.data) return <LoadFailed error={leases.error} onRetry={leases.refetch} />
  const people = rooms.data.flatMap(({ id, code }) =>
    leases.data.filter(({ roomId }) => roomId === id).map((lease) => ({ ...lease, code })),
  )
  const missing = people.filter(({ idNumberLast4 }) => !idNumberLast4).length
  return (
    <Page title="Danh sách tạm trú" back="/cai-dat">
      {people.length === 0 ? (
        <p className="px-4 py-8 text-center text-ink-soft">Chưa có người thuê.</p>
      ) : (
        <div className="flex flex-col gap-5">
          <Card>
            <p className="mb-4">
              {people.length} người đứng tên thuê.
              {missing > 0 && ` ${missing} người chưa có số CCCD, ô đó trong file để trống.`} Người ở chung
              thì điền thêm vào file.
            </p>
            {isDone && <Notice>Đã tải file. Nộp xong thì xóa file, vì trong đó có số CCCD.</Notice>}
            <Button look="primary" className="w-full" onClick={() => setAsking(true)}>
              Tải file Excel
            </Button>
          </Card>
          <List>
            {people.map(({ id, roomId, code, name, idNumberLast4, startedOn }) => (
              <li key={id}>
                <Link to={`/phong/${roomId}`} className="flex min-h-[60px] items-center gap-3 px-4 py-3">
                  <span className="min-w-0 flex-1">
                    <b className="block font-semibold">{name}</b>
                    <span className="text-ink-soft text-small">
                      Phòng {code}, ở từ {dateText(startedOn)}
                    </span>
                  </span>
                  {idNumberLast4 ? (
                    <span className="text-small tabular-nums">CCCD …{idNumberLast4}</span>
                  ) : (
                    <span className="rounded-badge bg-partial-soft px-2.5 py-1 font-semibold text-partial text-small">
                      Thiếu CCCD
                    </span>
                  )}
                </Link>
              </li>
            ))}
          </List>
        </div>
      )}
      {asking && (
        <PasswordDialog
          onClose={() => setAsking(false)}
          onDone={() => {
            setAsking(false)
            setDone(true)
          }}
        />
      )}
    </Page>
  )
}

function PasswordDialog({ onClose, onDone }: { onClose: () => void; onDone: () => void }) {
  const form = useForm(
    async ({ password }) => {
      save(await api<Resident[]>('POST', '/leases/residence', { password }))
      onDone()
    },
    { password: 'Nhập mật khẩu' },
  )
  return (
    <Dialog title="Nhập lại mật khẩu" onClose={onClose}>
      <form {...form.props}>
        <p className="mb-4">File có đủ số CCCD, nên web hỏi lại mật khẩu đăng nhập và ghi lại lần tải này.</p>
        {form.problem && <Notice look="warning">{form.problem}</Notice>}
        <PasswordField
          name="password"
          label="Mật khẩu"
          autoComplete="current-password"
          error={form.errors.password}
        />
        <Button type="submit" look="primary" className="w-full" busy={form.busy}>
          Tải file
        </Button>
      </form>
    </Dialog>
  )
}

const HEADER = ['Họ tên', 'Số CCCD', 'Điện thoại', 'Phòng', 'Số người ở', 'Ở từ ngày', 'Hết hợp đồng']

function save(residents: Resident[]) {
  const rows = residents.map((one) => [
    ...[one.name, one.idNumber ?? '', one.phone, one.code, String(one.occupants)],
    ...[dateText(one.startedOn), dateText(one.endsOn)],
  ])
  const file = excelFile('Tạm trú', [HEADER, ...rows], [28, 16, 14, 9, 12, 14, 14])
  const type = 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'
  const url = URL.createObjectURL(new Blob([file], { type }))
  const link = document.createElement('a')
  link.href = url
  link.download = `tam-tru-${today()}.xlsx`
  link.click()
  // Safari reads the address a moment after the click.
  setTimeout(() => URL.revokeObjectURL(url), 60_000)
}
