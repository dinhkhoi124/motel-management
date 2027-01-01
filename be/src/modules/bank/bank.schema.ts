import { z } from 'zod'
import { money } from '../../http/fields'
import { sepayTime } from './sepay.client'

const text = z
  .string()
  .nullish()
  .transform((value) => value ?? '')

/** A message of SePay. Fields that are not used are left out. */
export const messageSchema = z.object({
  id: z.coerce.string().min(1),
  transactionDate: sepayTime,
  accountNumber: z.string(),
  transferType: z.enum(['in', 'out']),
  transferAmount: z.number().int().positive(),
  content: text,
  referenceCode: text,
})
export type Message = z.infer<typeof messageSchema>

export const assignSchema = z.object({
  invoiceId: z.guid(),
  amount: money.refine((amount) => amount > 0, 'required'),
})
export type AssignBody = z.infer<typeof assignSchema>
