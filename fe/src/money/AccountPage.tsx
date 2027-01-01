import { useQuery, useQueryClient } from '@tanstack/react-query'
import { useState } from 'react'
import { api } from '../api'
import { Button } from '../ui/Button'
import { Card, Fact, Facts } from '../ui/Facts'
import { Field } from '../ui/Field'
import { Notice } from '../ui/Notice'
import { LoadFailed, Loading, Page } from '../ui/Page'
import { Select } from '../ui/Select'
import { useForm } from '../ui/useForm'
import { type CollectionSettings, settingsQuery } from './settings'

const MB_BANK = '970422'

/** Owners see the account. Only the support person changes it. */
export function AccountPage({ canChange }: { canChange: boolean }) {
  const { data, error, isPending, refetch } = useQuery(settingsQuery)
  if (isPending) return <Loading />
  if (!data) return <LoadFailed error={error} onRetry={refetch} />
  const { account } = data
  return (
    <Page title="Tài khoản nhận tiền" back="/cai-dat">
      {canChange ? (
        <AccountForm settings={data} />
      ) : (
        <Card>
          {account ? (
            <Facts>
              <Fact label="Ngân hàng">{account.bank}</Fact>
              <Fact label="Số tài khoản">{account.number}</Fact>
              <Fact label="Chủ tài khoản">{account.name}</Fact>
            </Facts>
          ) : (
            <p>Chưa có tài khoản.</p>
          )}
          <p className="mt-4 text-ink-soft text-small">Cần đổi thì gọi người hỗ trợ.</p>
        </Card>
      )}
    </Page>
  )
}

function AccountForm({ settings: { account, banks } }: { settings: CollectionSettings }) {
  const queries = useQueryClient()
  const [saved, setSaved] = useState(false)
  const form = useForm(
    async (values) => {
      setSaved(false)
      await api('PUT', '/settings/account', values)
      await queries.invalidateQueries({ queryKey: ['settings'] })
      setSaved(true)
    },
    { number: 'Nhập số tài khoản', name: 'Nhập tên chủ tài khoản' },
  )
  return (
    <form {...form.props}>
      <Card>
        {form.problem && <Notice look="warning">{form.problem}</Notice>}
        {saved && <Notice>Đã lưu. Mã QR của mọi hóa đơn dùng tài khoản này.</Notice>}
        <Select name="bin" label="Ngân hàng" options={banks} defaultValue={account?.bin ?? MB_BANK} />
        <Field
          name="number"
          label="Số tài khoản"
          inputMode="numeric"
          defaultValue={account?.number}
          error={form.errors.number}
        />
        <Field
          name="name"
          label="Chủ tài khoản"
          autoCapitalize="characters"
          defaultValue={account?.name}
          error={form.errors.name}
        />
        <p className="mb-4 text-ink-soft text-small">
          Lưu xong, quét thử mã QR của một hóa đơn bằng app ngân hàng để xem đúng tên chủ tài khoản.
        </p>
        <Button type="submit" look="primary" className="w-full" busy={form.busy}>
          Lưu tài khoản
        </Button>
      </Card>
    </form>
  )
}
