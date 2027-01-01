import { z } from 'zod'
import { money } from '../../http/fields'

const LIMIT = 1_000_000_000

export const adjustSchema = z.object({
  label: z.string('required').trim().min(1, 'required').max(100, 'too_long'),
  /** Below zero for a discount. */
  amount: z
    .number('required')
    .int('required')
    .min(-LIMIT, 'too_large')
    .max(LIMIT, 'too_large')
    .refine((amount) => amount !== 0, 'required'),
})
export type AdjustBody = z.infer<typeof adjustSchema>

export const cashSchema = z.object({
  paymentId: z.guid(),
  amount: money.refine((amount) => amount > 0, 'required'),
})
export type CashBody = z.infer<typeof cashSchema>
