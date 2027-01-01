import { useQuery, useQueryClient } from '@tanstack/react-query'
import { useRef, useState } from 'react'
import { api } from '../api'
import { Button } from '../ui/Button'
import { Card } from '../ui/Facts'
import { CONTROL, FieldError } from '../ui/Field'
import { Notice } from '../ui/Notice'
import { LoadFailed, Loading, Page } from '../ui/Page'
import { useForm } from '../ui/useForm'
import { type CollectionSettings, settingsQuery } from './settings'

const SAMPLES: Record<string, string> = {
  gọi: 'em',
  tên: 'Thử',
  phòng: '101',
  tháng: '12',
  tiền: '2.986.000đ',
  hạn: '05/01/2027',
  link: 'https://vi-du.vn/h/…',
}

export function MessagePage() {
  const { data, error, isPending, refetch } = useQuery(settingsQuery)
  if (isPending) return <Loading />
  if (!data) return <LoadFailed error={error} onRetry={refetch} />
  return (
    <Page title="Tin gửi hóa đơn" back="/cai-dat">
      <MessageForm settings={data} />
    </Page>
  )
}

function MessageForm({ settings }: { settings: CollectionSettings }) {
  const queries = useQueryClient()
  const box = useRef<HTMLTextAreaElement>(null)
  const [text, setText] = useState(settings.message)
  const [saved, setSaved] = useState(false)
  const form = useForm(
    async () => {
      setSaved(false)
      await api('PUT', '/settings/message', { message: text })
      await Promise.all(
        [['settings'], ['invoices']].map((queryKey) => queries.invalidateQueries({ queryKey })),
      )
      setSaved(true)
    },
    { message: 'Nhập nội dung tin' },
  )
  const insert = (word: string) => {
    const { selectionStart = text.length, selectionEnd = text.length } = box.current ?? {}
    setText(`${text.slice(0, selectionStart)}{${word}}${text.slice(selectionEnd)}`)
    box.current?.focus()
  }
  const preview = text.normalize('NFC').replace(/\{([^{}]*)\}/g, (all, word: string) => SAMPLES[word] ?? all)
  return (
    <form {...form.props} className="flex flex-col gap-5">
      <Card>
        {form.problem && <Notice look="warning">{form.problem}</Notice>}
        {saved && <Notice>Đã lưu.</Notice>}
        <div className="mb-3 flex flex-col gap-1.5">
          <label htmlFor="message" className="font-semibold text-small">
            Nội dung
          </label>
          <textarea
            ref={box}
            id="message"
            name="message"
            rows={6}
            value={text}
            onChange={(event) => setText(event.target.value)}
            aria-invalid={form.errors.message ? true : undefined}
            aria-describedby={form.errors.message ? 'message-error' : undefined}
            className={CONTROL}
          />
          <FieldError name="message" error={form.errors.message} />
        </div>
        <p className="mb-2 text-ink-soft text-small">Bấm để chèn chỗ web tự điền:</p>
        <div className="mb-4 flex flex-wrap gap-2">
          {Object.keys(SAMPLES).map((word) => (
            <Button key={word} onClick={() => insert(word)}>
              {word}
            </Button>
          ))}
        </div>
        <Button type="submit" look="primary" className="w-full" busy={form.busy}>
          Lưu tin
        </Button>
        {text !== settings.defaultMessage && (
          <Button look="link" className="mt-2 w-full" onClick={() => setText(settings.defaultMessage)}>
            Dùng lại tin có sẵn
          </Button>
        )}
      </Card>
      <Card title="Xem trước">
        <p className="whitespace-pre-wrap [overflow-wrap:anywhere]">{preview}</p>
      </Card>
    </form>
  )
}
