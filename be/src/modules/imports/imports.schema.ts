import { z } from 'zod'
import { date } from '../../http/fields'
import { leaseFields } from '../leases/leases.schema'
import { newRoomSchema } from '../rooms/rooms.schema'

const { rent: _rent, ...tenantFields } = leaseFields

export const importSchema = z.object({
  rows: z
    .array(newRoomSchema.extend({ lease: z.object({ ...tenantFields, readOn: date }).optional() }))
    .min(1, 'required')
    .max(100, 'too_large'),
})
export type ImportBody = z.infer<typeof importSchema>
