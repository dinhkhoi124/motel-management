import { Field } from '../ui/Field'
import { NumberField } from '../ui/NumberField'
import { Select } from '../ui/Select'
import { FIELDS, type FieldName } from './columns'

const NUMBERS: FieldName[] = ['rent', 'electricity', 'water', 'occupants', 'deposit']
const DATES: FieldName[] = ['startedOn', 'endsOn', 'readOn']
const ADDRESSES = { em: 'em', con: 'con', bạn: 'bạn', anh: 'anh', chị: 'chị' }

/** The input that fits one field of a row. `name` differs where the same field is on the page twice. */
export function DraftField(props: { field: FieldName; name?: string; start: string; error?: string }) {
  const { field, name = field, start, error } = props
  const common = { name, label: FIELDS[field], error }
  if (field === 'address') return <Select {...common} defaultValue={start || 'em'} options={ADDRESSES} />
  if (NUMBERS.includes(field)) return <NumberField {...common} start={start ? Number(start) : undefined} />
  if (DATES.includes(field)) return <Field {...common} type="date" defaultValue={start} />
  const inputMode = field === 'phone' ? 'tel' : field === 'idNumber' ? 'numeric' : undefined
  return <Field {...common} inputMode={inputMode} defaultValue={start} />
}

/** What the inputs hold, in the form that a draft keeps. */
export function draftValue(field: FieldName, text: string): string {
  return NUMBERS.includes(field) ? text.replace(/\D/g, '') : text.trim()
}
