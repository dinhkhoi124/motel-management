import { type ComponentProps, useState } from 'react'
import { spacedNumber } from '../format'
import { Field } from './Field'

type Props = Omit<ComponentProps<typeof Field>, 'value' | 'onChange' | 'defaultValue'> & { start?: number }

/** A whole number that shows its thousands while it is typed, such as 2.500.000. */
export function NumberField({ start, ...props }: Props) {
  const [text, setText] = useState(start === undefined ? '' : spacedNumber(start))
  return (
    <Field
      {...props}
      inputMode="numeric"
      value={text}
      onChange={(event) => {
        const digits = event.target.value.replace(/\D/g, '').slice(0, 12)
        setText(digits && spacedNumber(Number(digits)))
      }}
    />
  )
}
