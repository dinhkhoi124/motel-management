import { z } from 'zod'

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
