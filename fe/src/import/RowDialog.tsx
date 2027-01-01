import type { FormEvent } from 'react'
import { Button } from '../ui/Button'
import { Dialog } from '../ui/Dialog'
import { Notice } from '../ui/Notice'
import { FIELDS } from './columns'
import { DraftField, draftValue } from './DraftField'
import { type Draft, FIELD_NAMES, missingFields } from './drafts'

/** One row of the file, to complete or correct by hand. */
export function RowDialog(props: { draft: Draft; onSave: (draft: Draft) => void; onClose: () => void }) {
  const { draft } = props
  const missing = missingFields(draft)
  const unread = FIELD_NAMES.filter((field) => draft.unread[field])

  function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const data = new FormData(event.currentTarget)
    const values = Object.fromEntries(
      FIELD_NAMES.map((field) => [field, draftValue(field, String(data.get(field) ?? ''))]),
    ) as Draft['values']
    props.onSave({ ...draft, values, unread: {}, errors: {}, skipped: false })
  }

  return (
    <Dialog title={draft.values.code ? `Phòng ${draft.values.code}` : 'Sửa dòng này'} onClose={props.onClose}>
      <form onSubmit={save} noValidate>
        {unread.length > 0 && (
          <Notice look="warning">
            Chưa hiểu phần này trong file:{' '}
            {unread.map((field) => `${FIELDS[field].toLowerCase()} “${draft.unread[field]}”`).join(', ')}.
          </Notice>
        )}
        <div className="grid gap-x-4 wide:grid-cols-2">
          {FIELD_NAMES.map((field) => (
            <DraftField
              key={field}
              field={field}
              start={draft.values[field]}
              error={draft.errors[field] ?? (missing.includes(field) ? 'Chưa có' : undefined)}
            />
          ))}
        </div>
        <p className="mb-4 text-ink-soft text-small">
          Phòng trống thì để trống họ tên, điện thoại và các ô bên dưới.
        </p>
        <div className="flex flex-col gap-2.5">
          <Button type="submit" look="primary">
            Xong
          </Button>
          <Button onClick={() => props.onSave({ ...draft, errors: {}, skipped: !draft.skipped })}>
            {draft.skipped ? 'Lấy lại phòng này' : 'Bỏ qua phòng này'}
          </Button>
        </div>
      </form>
    </Dialog>
  )
}
