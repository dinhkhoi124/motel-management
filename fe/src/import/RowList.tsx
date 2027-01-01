import { dong } from '../format'
import { Icon } from '../ui/icons'
import { List } from '../ui/List'
import { Tag } from '../ui/Tag'
import { FIELDS } from './columns'
import { type Draft, hasTenant, missingFields } from './drafts'

/** `known` says of each room that is already saved whether somebody lives there. */
export function RowList(props: {
  drafts: Draft[]
  known: Map<string, boolean>
  onOpen: (id: number) => void
}) {
  return (
    <List>
      {props.drafts.map((draft) => (
        <li key={draft.id}>
          <button
            type="button"
            onClick={() => props.onOpen(draft.id)}
            className="flex min-h-[60px] w-full items-center gap-3 px-4 py-3 text-left hover:bg-page"
          >
            <span className={`min-w-0 flex-1 ${draft.skipped ? 'opacity-60' : ''}`}>
              <b className="block font-semibold">
                {draft.values.code ? `Phòng ${draft.values.code}` : 'Chưa có số phòng'}
                {draft.values.name && `, ${draft.values.name}`}
              </b>
              <Status draft={draft} known={props.known} />
            </span>
            <Icon name="next" />
          </button>
        </li>
      ))}
    </List>
  )
}

function Status({ draft, known }: { draft: Draft; known: Map<string, boolean> }) {
  if (draft.skipped) return <span className="text-small">Bỏ qua, không lưu</span>
  const errors = Object.values(draft.errors)
  if (errors.length > 0)
    return <span className="font-semibold text-overdue text-small">{errors.join('. ')}</span>
  const missing = missingFields(draft)
  if (missing.length > 0)
    return (
      <span className="font-semibold text-partial text-small">
        Thiếu {missing.map((field) => FIELDS[field].toLowerCase()).join(', ')}
      </span>
    )
  const { code, rent } = draft.values
  if (known.get(code)) return <span className="text-overdue text-small">Phòng này đã có người thuê</span>
  if (known.has(code) && !hasTenant(draft))
    return <span className="text-overdue text-small">Phòng này đã có trong danh sách</span>
  return (
    <span className="flex flex-wrap items-center gap-x-2 text-ink-soft text-small">
      {dong(Number(rent))}
      {!hasTenant(draft) && ', phòng trống'}
      <Tag look="paid">Đủ thông tin</Tag>
    </span>
  )
}
