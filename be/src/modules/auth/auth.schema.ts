import { z } from 'zod'
import { phone } from '../../http/fields'

export const signInSchema = z.object({
  phone,
  password: z.string('required').min(1, 'required').max(128, 'too_long'),
})
export type SignInBody = z.infer<typeof signInSchema>

export const newPasswordSchema = z.object({
  password: z.string('required').min(8, 'too_short').max(128, 'too_long'),
})
export type NewPasswordBody = z.infer<typeof newPasswordSchema>
