import { useMutation, useQueryClient } from '@tanstack/react-query'
import { useState } from 'react'
import { ApiError, api } from '../api'
import { clearQueue, useQueue } from '../billing/queue'
import { endSession, type Me } from '../session/session'
import { explain } from '../texts'
import { Button } from '../ui/Button'
import { Dialog } from '../ui/Dialog'
import { LinkRow, List } from '../ui/List'
import { Notice } from '../ui/Notice'
import { Page } from '../ui/Page'

export function SettingsPage({ me }: { me: Me }) {
  const queries = useQueryClient()
  const waiting = Object.keys(useQueue().items).length
  const [asking, setAsking] = useState(false)
  const signOut = useMutation({
    mutationFn: () => api('POST', '/auth/sign-out'),
    onSuccess: () => {
      clearQueue()
      endSession(queries, false)
    },
  })
  return (
    <Page title="Cài đặt" back="/">
      <List>
        <LinkRow to="/cai-dat/gia" title="Giá điện, nước, phí" />
        <LinkRow to="/cai-dat/tai-khoan" title="Tài khoản nhận tiền" />
        <LinkRow to="/cai-dat/tin-nhan" title="Tin gửi hóa đơn" />
        <LinkRow to="/cai-dat/tam-tru" title="Danh sách tạm trú" />
        {me.role === 'support' && <LinkRow to="/cai-dat/nguoi-dung" title="Người dùng" />}
        <LinkRow to="/he-thong" title="Kiểm tra hệ thống" />
      </List>
      <Button
        className="my-6 w-full"
        busy={signOut.isPending}
        onClick={() => (waiting ? setAsking(true) : signOut.mutate())}
      >
        Đăng xuất
      </Button>
      {asking && (
        <Dialog title={`${waiting} phòng chưa lưu số lên máy chủ`} onClose={() => setAsking(false)}>
          <p className="mb-5">Đăng xuất bây giờ thì mất các số này. Chờ có mạng để web lưu xong.</p>
          <div className="grid grid-cols-2 gap-3">
            <Button onClick={() => setAsking(false)}>Ở lại</Button>
            <Button look="danger" busy={signOut.isPending} onClick={() => signOut.mutate()}>
              Vẫn đăng xuất
            </Button>
          </div>
        </Dialog>
      )}
      {signOut.error instanceof ApiError && <Notice look="error">{explain(signOut.error)}</Notice>}
    </Page>
  )
}
