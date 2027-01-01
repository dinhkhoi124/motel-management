import { useMutation, useQueryClient } from '@tanstack/react-query'
import { ApiError, api } from '../api'
import { endSession, type Me } from '../session/session'
import { explain } from '../texts'
import { Button } from '../ui/Button'
import { LinkRow, List } from '../ui/List'
import { Notice } from '../ui/Notice'
import { Page } from '../ui/Page'

export function SettingsPage({ me }: { me: Me }) {
  const queries = useQueryClient()
  const signOut = useMutation({
    mutationFn: () => api('POST', '/auth/sign-out'),
    onSuccess: () => endSession(queries, false),
  })
  return (
    <Page title="Cài đặt">
      <List>
        <LinkRow to="/cai-dat/gia" title="Giá điện, nước, phí" />
        {me.role === 'support' && <LinkRow to="/cai-dat/nguoi-dung" title="Người dùng" />}
        <LinkRow to="/he-thong" title="Kiểm tra hệ thống" />
      </List>
      <Button className="my-6 w-full" busy={signOut.isPending} onClick={() => signOut.mutate()}>
        Đăng xuất
      </Button>
      {signOut.error instanceof ApiError && <Notice look="error">{explain(signOut.error)}</Notice>}
    </Page>
  )
}
