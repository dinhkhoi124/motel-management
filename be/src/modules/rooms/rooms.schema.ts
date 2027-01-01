import { z } from 'zod'
import { meterValue, money } from '../../http/fields'

const room = {
  // One way to write it, so that a1 and A1 are not two rooms.
  code: z
    .string('required')
    .transform((text) => text.replace(/\s+/g, '').toUpperCase())
    .pipe(z.string().min(1, 'required').max(10, 'too_long')),
  rent: money,
}

export const newRoomSchema = z.object({ ...room, electricity: meterValue, water: meterValue })
export type NewRoomBody = z.infer<typeof newRoomSchema>

/** The meter values can be corrected until the first lease, and are left out after that. */
export const roomSchema = z.object({
  ...room,
  electricity: meterValue.optional(),
  water: meterValue.optional(),
})
export type RoomBody = z.infer<typeof roomSchema>
