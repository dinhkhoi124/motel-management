import { z } from 'zod'
import { name, phone } from '../../http/fields'

export const newUserSchema = z.object({ name, phone, role: z.enum(['owner', 'support'], 'required') })
export type NewUserBody = z.infer<typeof newUserSchema>
