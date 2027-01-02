import { z } from 'zod'
import { date, meterValue, money } from '../../http/fields'

export const moveOutSchema = z.object({
  endedOn: date,
  electricity: meterValue,
  water: meterValue,
  /** What was used since the last reading, when the meter was replaced in between. */
  electricityUsed: meterValue.nullable().default(null),
  waterUsed: meterValue.nullable().default(null),
  /** Taken from the deposit through a line on the last bill. */
  damage: money.default(0),
})
export type MoveOutBody = z.infer<typeof moveOutSchema>

export const refundSchema = z.object({ amount: money })
export type RefundBody = z.infer<typeof refundSchema>

/** `balance` is what the person saw before they agreed. */
export const confirmedMoveOutSchema = moveOutSchema.extend({ balance: z.int() })
export type ConfirmedMoveOutBody = z.infer<typeof confirmedMoveOutSchema>
