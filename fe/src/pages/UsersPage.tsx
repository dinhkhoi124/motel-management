import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { useState } from 'react'
import { ApiError, api } from '../api'
import { dayOf, spacedPhone } from '../format'
import { type Me, ROLE_NAMES } from '../session/session'
import { explain } from '../texts'
import { Button } from '../ui/Button'
import { Dialog } from '../ui/Dialog'
import { Field } from '../ui/Field'
import { List } from '../ui/List'
import { Notice } from '../ui/Notice'
import { LoadFailed, Loading, Page } from '../ui/Page'
import { Select } from '../ui/Select'
import { useForm } from '../ui/useForm'

interface User {
  id: string
  name: string
  phone: string
  role: Me['role']
  isMe: boolean
  isDisabled: boolean
  hasTemporaryPassword: boolean
  devices: { device: string; lastUsedAt: string }[]
}

type Open =
  | { kind: 'add' }
  | { kind: 'reset' | 'sign-out' | 'disable' | 'enable'; user: User }
  | { kind: 'password'; name: string; password: string }

const DEVICE_NAMES: Record<string, string> = { Macintosh: 'Máy Mac hoặc iPad', '': 'Máy khác' }

function devicesOf({ devices }: User): string {
  const [latest] = devices
  if (!latest) return 'Chưa đăng nhập máy nào'
  const names = [...new Set(devices.map(({ device }) => DEVICE_NAMES[device] ?? device))].join(', ')
  return `${names}. Dùng lần cuối ${dayOf(latest.lastUsedAt)}`
}

export function UsersPage() {
  const users = useQuery({ queryKey: ['users'], queryFn: () => api<User[]>('GET', '/users') })
  const [open, setOpen] = useState<Open | null>(null)
  const close = () => setOpen(null)
  if (users.isPending) return <Loading />
  if (!users.data) return <LoadFailed error={users.error} onRetry={users.refetch} />
  return (
    <Page
      title="Người dùng"
      back="/cai-dat"
      action={<Button onClick={() => setOpen({ kind: 'add' })}>Thêm người</Button>}
    >
      <List>
        {users.data.map((user) => (
          <li key={user.id} className="px-4 py-3.5">
            <b className="block font-semibold">
              {user.name}
              {user.isMe && ' (bạn)'}
            </b>
            <p className="text-ink-soft text-small">
              {ROLE_NAMES[user.role]}, {spacedPhone(user.phone)}
            </p>
            <p className="text-ink-soft text-small">
              {user.isDisabled
                ? 'Đã khóa, không đăng nhập được'
                : `${user.hasTemporaryPassword ? 'Chưa đổi mật khẩu tạm. ' : ''}${devicesOf(user)}`}
            </p>
            {user.isDisabled && (
              <Button look="link" onClick={() => setOpen({ kind: 'enable', user })}>
                Mở lại
              </Button>
            )}
            {!user.isMe && !user.isDisabled && (
              <div className="flex flex-wrap gap-x-6">
                <Button look="link" onClick={() => setOpen({ kind: 'sign-out', user })}>
                  Mất điện thoại
                </Button>
                <Button look="link" onClick={() => setOpen({ kind: 'reset', user })}>
                  Đặt lại mật khẩu
                </Button>
                <Button look="link" onClick={() => setOpen({ kind: 'disable', user })}>
                  Khóa tài khoản
                </Button>
              </div>
            )}
          </li>
        ))}
      </List>
      {open?.kind === 'add' && (
        <AddUser
          onClose={close}
          onAdded={(name, password) => setOpen({ kind: 'password', name, password })}
        />
      )}
      {open?.kind === 'reset' && (
        <Confirm
          title={`Đặt lại mật khẩu của ${open.user.name}?`}
          text="Mật khẩu cũ và mọi máy đang đăng nhập sẽ hết hiệu lực."
          action="Đặt lại"
          onClose={close}
          run={async () => {
            const path = `/users/${open.user.id}/reset-password`
            const { temporaryPassword } = await api<{ temporaryPassword: string }>('POST', path)
            setOpen({ kind: 'password', name: open.user.name, password: temporaryPassword })
          }}
        />
      )}
      {open?.kind === 'sign-out' && (
        <Confirm
          title={`Đăng xuất điện thoại của ${open.user.name}?`}
          text="Mọi máy của người này bị đăng xuất ngay. Mật khẩu vẫn giữ nguyên."
          action="Đăng xuất"
          onClose={close}
          run={async () => {
            await api('POST', `/users/${open.user.id}/sign-out`)
            close()
          }}
        />
      )}
      {open?.kind === 'disable' && (
        <Confirm
          title={`Khóa tài khoản của ${open.user.name}?`}
          text="Người này bị đăng xuất ngay và không vào được nữa. Những gì họ đã ghi vẫn còn. Mở lại lúc nào cũng được."
          action="Khóa"
          onClose={close}
          run={async () => {
            await api('POST', `/users/${open.user.id}/disable`)
            close()
          }}
        />
      )}
      {open?.kind === 'enable' && (
        <Confirm
          title={`Mở lại tài khoản của ${open.user.name}?`}
          text="Người này đăng nhập lại được bằng mật khẩu cũ."
          action="Mở lại"
          onClose={close}
          run={async () => {
            await api('POST', `/users/${open.user.id}/enable`)
            close()
          }}
        />
      )}
      {open?.kind === 'password' && (
        <Dialog key="password" title={`Mật khẩu tạm của ${open.name}`} onClose={close}>
          <p className="mb-4 select-all rounded-control bg-page p-4 text-center font-bold text-[28px] tracking-wider">
            {open.password}
          </p>
          <p className="mb-5">
            Đọc cho {open.name} qua điện thoại. Mật khẩu này chỉ hiện một lần. Lần đăng nhập đầu sẽ đặt mật
            khẩu riêng.
          </p>
          <Button look="primary" className="w-full" onClick={close}>
            Đã đọc xong
          </Button>
        </Dialog>
      )}
    </Page>
  )
}

function AddUser(props: { onClose: () => void; onAdded: (name: string, password: string) => void }) {
  const queries = useQueryClient()
  const form = useForm(
    async (values) => {
      const { temporaryPassword } = await api<{ temporaryPassword: string }>('POST', '/users', values)
      await queries.invalidateQueries({ queryKey: ['users'] })
      props.onAdded(values.name ?? '', temporaryPassword)
    },
    { name: 'Nhập tên gọi', phone: 'Nhập số điện thoại' },
  )
  return (
    <Dialog title="Thêm người" onClose={props.onClose}>
      <form {...form.props}>
        {form.problem && <Notice look="warning">{form.problem}</Notice>}
        <Field name="name" label="Tên gọi" error={form.errors.name} />
        <Field name="phone" label="Số điện thoại" inputMode="tel" error={form.errors.phone} />
        <Select name="role" label="Vai trò" options={ROLE_NAMES} error={form.errors.role} />
        <Button type="submit" look="primary" className="w-full" busy={form.busy}>
          Thêm
        </Button>
      </form>
    </Dialog>
  )
}

function Confirm(props: {
  title: string
  text: string
  action: string
  run: () => Promise<void>
  onClose: () => void
}) {
  const queries = useQueryClient()
  const change = useMutation({
    mutationFn: props.run,
    onSuccess: () => queries.invalidateQueries({ queryKey: ['users'] }),
  })
  return (
    <Dialog title={props.title} onClose={props.onClose}>
      <p className="mb-5">{props.text}</p>
      {change.error instanceof ApiError && <Notice look="error">{explain(change.error)}</Notice>}
      <div className="flex gap-3">
        <Button className="flex-1" onClick={props.onClose}>
          Không
        </Button>
        <Button look="danger" className="flex-1" busy={change.isPending} onClick={() => change.mutate()}>
          {props.action}
        </Button>
      </div>
    </Dialog>
  )
}
