import { z } from 'zod'
import { meterValue } from '../../http/fields'

const value = meterValue.nullable()

export const readingSchema = z
  .object({
    electricity: value,
    water: value,
    electricityReplaced: z.boolean(),
    waterReplaced: z.boolean(),
    electricityUsed: value,
    waterUsed: value,
    revision: z.number().int().min(0),
  })
  .transform((body) => ({
    ...body,
    electricityUsed: body.electricityReplaced ? body.electricityUsed : null,
    waterUsed: body.waterReplaced ? body.waterUsed : null,
  }))
export type ReadingBody = z.infer<typeof readingSchema>

export const createSchema = z.object({
  bills: z
    .array(z.object({ leaseId: z.guid(), total: z.number().int() }))
    .min(1, 'required')
    .max(500, 'too_large'),
})
export type CreateBody = z.infer<typeof createSchema>
