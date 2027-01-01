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
