import { z } from 'zod'
import { ADDRESSES } from '../../database/entities/tenant.entity'
import { date, meterValue, money, name, phone } from '../../http/fields'

const reading = { readOn: date, electricity: meterValue, water: meterValue }

export const leaseFields = {
  name,
  phone,
  address: z.enum(ADDRESSES, 'required'),
  /** 12 digits, or 9 on an old card. Empty when it is not given or does not change. */
  idNumber: z
    .string()
    .transform((text) => text.replace(/[\s.]/g, '') || undefined)
    .pipe(
      z
        .string()
        .regex(/^(\d{9}|\d{12})$/, 'id_number')
        .optional(),
    )
    .optional(),
  idNumberConsent: z.boolean().default(false),
  occupants: z.number('required').int('required').min(1, 'required').max(20, 'too_large'),
  startedOn: date,
  endsOn: date,
  rent: money,
  deposit: money,
}

export const newLeaseSchema = z.object({ roomId: z.guid('required'), ...leaseFields, ...reading })
export type NewLeaseBody = z.infer<typeof newLeaseSchema>

/** The reading is sent only while it can still be corrected. */
export const leaseSchema = z.object({ ...leaseFields, reading: z.object(reading).optional() })
export type LeaseBody = z.infer<typeof leaseSchema>

export const renewalSchema = z.object({ endsOn: date, rent: money })
export type RenewalBody = z.infer<typeof renewalSchema>

export const chargeSchema = z.object({
  label: name,
  amount: money.min(1, 'required'),
})
export type ChargeBody = z.infer<typeof chargeSchema>

export const residenceSchema = z.object({
  password: z.string('required').min(1, 'required').max(128, 'too_long'),
})
export type ResidenceBody = z.infer<typeof residenceSchema>
