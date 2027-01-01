import { z } from 'zod'

// Messages are codes. The web app holds the texts.

/** Written in any common way, and stored as 0901234567. */
export const phone = z
  .string('required')
  .transform((text) => text.replace(/[\s.-]/g, '').replace(/^\+?84(?=\d{9}$)/, '0'))
  .pipe(
    z
      .string()
      .min(1, 'required')
      .regex(/^0\d{9}$/, 'phone'),
  )

export const name = z.string('required').trim().min(1, 'required').max(100, 'too_long')

const whole = (max: number) => z.number('required').int('required').min(0, 'required').max(max, 'too_large')

/** Whole VND. The limit is far above any rent here, and stops a few zeros too many. */
export const money = whole(1_000_000_000)

export const meterValue = whole(9_999_999)
