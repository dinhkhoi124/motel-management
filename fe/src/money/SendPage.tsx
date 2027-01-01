import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { useState } from 'react'
import { useSearchParams } from 'react-router'
import { ApiError, api } from '../api'
import { type Invoice, invoiceQuery, unpaidQuery } from '../billing/invoices'
import { dong, monthText, spacedPhone } from '../format'
import { explain } from '../texts'
import { Button, ButtonLink } from '../ui/Button'
import { Dialog } from '../ui/Dialog'
import { Card, Fact, Facts } from '../ui/Facts'
import { Footer } from '../ui/Footer'
import { Notice } from '../ui/Notice'
import { LoadFailed, Loading, Page } from '../ui/Page'
import { CopyButton } from './CopyButton'
import { linkOf, messageOf, openedFor, rememberOpened, zaloOf } from './send'

/** One tenant at a time. `hoa-don` is the bill to send, also when it was sent before. */
export function SendPage() {
  const [search, setSearch] = useSearchParams()
  const unpaid = useQuery(unpaidQuery)
  const waiting = (unpaid.data ?? []).filter(({ sentAt }) => !sentAt)
  const id = search.get('hoa-don') ?? waiting[0]?.id
  const invoice = useQuery({ ...invoiceQuery(id ?? ''), enabled: id !== undefined })
  if (unpaid.isPending) return <Loading />
  if (!unpaid.data) return <LoadFailed error={unpaid.error} onRetry={unpaid.refetch} />
  if (!id)
    return (
      <Page title="Gửi hóa đơn" back="/viec">
        <p className="px-4 py-8 text-center text-ink-soft">Đã gửi hết hóa đơn.</p>
        <ButtonLink look="primary" to="/thu-tien" className="w-full">
          Xem thu tiền
        </ButtonLink>
      </Page>
    )
  if (invoice.isPending) return <Loading />
  if (!invoice.data) return <LoadFailed error={invoice.error} onRetry={invoice.refetch} />

  const place = waiting.findIndex((one) => one.id === id)
  const later = waiting[(place + 1) % waiting.length]
  return (
    <Page title="Gửi hóa đơn" back="/viec">
      <p className="mb-4 text-ink-soft">
        {waiting.length > 0 ? `Còn ${waiting.length} phòng chưa gửi` : 'Gửi lại hóa đơn'}
      </p>
      <SendCard
        key={id}
        invoice={invoice.data}
        onSent={() => setSearch({}, { replace: true })}
        onLater={
          later && later.id !== id ? () => setSearch({ 'hoa-don': later.id }, { replace: true }) : undefined
        }
      />
    </Page>
  )
}

function SendCard(props: { invoice: Invoice; onSent: () => void; onLater?: () => void }) {
  const { invoice } = props
  const queries = useQueryClient()
  const [opened, setOpened] = useState(openedFor() === invoice.id)
  const [copyFailed, setCopyFailed] = useState(false)
  const [otherWay, setOtherWay] = useState(false)
  const sent = useMutation({
    mutationFn: () => api('POST', `/invoices/${invoice.id}/sent`),
    onSuccess: async () => {
      await queries.invalidateQueries({ queryKey: ['invoices'] })
      props.onSent()
    },
  })
  const message = messageOf(invoice)
  const open = () => {
    // Not awaited: browsers only open Zalo right after the tap.
    navigator.clipboard.writeText(message).catch(() => setCopyFailed(true))
    rememberOpened(invoice.id)
    setOpened(true)
  }
  const sentButton = (
    <Button look="primary" busy={sent.isPending} onClick={() => sent.mutate()}>
      Đã gửi {invoice.room}
    </Button>
  )
  return (
    <>
      {invoice.voidedAt && <Notice look="warning">Hóa đơn này đã hủy.</Notice>}
      {sent.error instanceof ApiError && <Notice look="warning">{explain(sent.error)}</Notice>}
      {copyFailed && (
        <Notice look="warning">Chưa chép được tin. Giữ vào tin bên dưới để chép, rồi dán vào Zalo.</Notice>
      )}
      <Card>
        <div className="mb-3.5 flex items-baseline justify-between gap-3">
          <span>
            <b className="block text-[26px] leading-tight">Phòng {invoice.room}</b>
            <span className="text-ink-soft">
              {invoice.name}, {monthText(invoice.month).toLowerCase()}
            </span>
          </span>
          <b className="text-[20px] tabular-nums">{dong(invoice.left)}</b>
        </div>
        <p className="whitespace-pre-wrap rounded-control bg-page p-3.5 [overflow-wrap:anywhere]">
          {message}
        </p>
        <div className="mt-2 flex flex-wrap gap-x-5">
          <a
            href={linkOf(invoice)}
            target="_blank"
            rel="noreferrer"
            className="inline-flex min-h-12 items-center font-semibold text-primary"
          >
            Xem hóa đơn
          </a>
          <Button look="link" onClick={() => setOtherWay(true)}>
            Không mở được Zalo
          </Button>
        </div>
      </Card>
      <Footer>
        {!opened && props.onLater && (
          <Button className="flex-none!" onClick={props.onLater}>
            Để sau
          </Button>
        )}
        <a
          href={zaloOf(invoice.phone)}
          target="_blank"
          rel="noreferrer"
          onClick={open}
          className={
            opened
              ? 'inline-flex min-h-12 items-center justify-center rounded-control border border-line-strong px-3 font-semibold hover:bg-page'
              : 'inline-flex min-h-[54px] items-center justify-center rounded-control bg-primary px-3 text-center font-semibold text-white hover:bg-primary-hover'
          }
        >
          {opened ? 'Mở lại Zalo' : 'Chép tin, mở Zalo'}
        </a>
        {opened && sentButton}
      </Footer>
      {otherWay && (
        <Dialog title={`Gửi phòng ${invoice.room} cách khác`} onClose={() => setOtherWay(false)}>
          <Facts>
            <Fact label={spacedPhone(invoice.phone)}>
              <CopyButton text={invoice.phone} label="Chép số" />
            </Fact>
            <Fact label="Tin nhắn">
              <CopyButton text={message} label="Chép tin" />
            </Fact>
          </Facts>
          <div className="mt-4 grid">{sentButton}</div>
        </Dialog>
      )}
    </>
  )
}
