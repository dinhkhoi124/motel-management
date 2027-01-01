import { z } from 'zod'
import { money } from '../../http/fields'

export const pricesSchema = z.object({
  month: z.string('required').regex(/^\d{4}-\d{2}$/, 'required'),
  electricity: money,
  water: money,
  trash: money,
  internet: money,
})
export type PricesBody = z.infer<typeof pricesSchema>
