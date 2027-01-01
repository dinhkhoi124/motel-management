import { type FormEvent, useState } from 'react'
import { today } from '../format'
import { Button } from '../ui/Button'
import { Card } from '../ui/Facts'
import { Select } from '../ui/Select'
import { FIELDS, type FieldName } from './columns'
import { DraftField, draftValue } from './DraftField'
import { type Draft, missingFields } from './drafts'

// A name or a phone number is never the same for everybody.
const SHARED: FieldName[] = ['readOn', 'startedOn', 'endsOn', 'deposit', 'rent', 'electricity', 'water']

/** Fills one field in every row that misses it, such as the day on which all meters were read. */
export function FillCard({ drafts, onFill }: { drafts: Draft[]; onFill: (drafts: Draft[]) => void }) {
  const [chosen, setChosen] = useState<FieldName>()
  const lacking = (field: FieldName) => drafts.filter((draft) => missingFields(draft).includes(field)).length
  const fields = SHARED.filter(lacking)
  const field = chosen && fields.includes(chosen) ? chosen : fields[0]
  if (!field) return null

  function fill(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (!field) return
    const value = draftValue(field, String(new FormData(event.currentTarget).get('value') ?? ''))
    if (!value) return
    onFill(
      drafts.map((draft) =>
        missingFields(draft).includes(field)
          ? {
              ...draft,
              values: { ...draft.values, [field]: value },
              unread: { ...draft.unread, [field]: undefined },
            }
          : draft,
      ),
    )
  }

  return (
    <Card title="Điền một lần cho các phòng còn thiếu">
      <form onSubmit={fill} noValidate>
        <div className="grid gap-x-4 wide:grid-cols-2">
          <Select
            name="fill"
            label="Ô cần điền"
            value={field}
            onChange={(event) => setChosen(event.target.value as FieldName)}
            options={Object.fromEntries(fields.map((key) => [key, `${FIELDS[key]}, ${lacking(key)} phòng`]))}
          />
          <DraftField key={field} name="value" field={field} start={field === 'readOn' ? today() : ''} />
        </div>
        <Button type="submit" className="w-full">
          Điền cho {lacking(field)} phòng
        </Button>
      </form>
    </Card>
  )
}
