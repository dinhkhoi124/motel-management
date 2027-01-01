import { z } from 'zod'

/** Counts the tries, so that the templates differ as well. */
const attempt = z.number().int().min(0).max(1000).default(0)

export const reminderSchema = z.object({ invoiceId: z.guid('required'), attempt })
export type ReminderBody = z.infer<typeof reminderSchema>

/** Spaces, dots or dashes may be between the digits. Also finds ID numbers, which begin with 0 as well. */
const PHONE = /(?<!\d)(?:\+?84|0)(?:[\s.-]?\d){8,11}(?!\d)/
const LINK = /https?:|www\./i

export const listingSchema = z.object({
  roomId: z.guid('required'),
  place: z.enum(['zalo', 'facebook'], 'required'),
  /** What the person wants to say about the room. It goes to the AI, so it may not hold a phone number. */
  details: z
    .string()
    .trim()
    .max(500, 'too_long')
    .refine((text) => !PHONE.test(text), 'phone_in_text')
    .refine((text) => !LINK.test(text), 'link_in_text')
    .default(''),
  attempt,
})
export type ListingBody = z.infer<typeof listingSchema>

export const summarySchema = z.object({ period: z.string('required').max(21, 'required') })
export type SummaryBody = z.infer<typeof summarySchema>
