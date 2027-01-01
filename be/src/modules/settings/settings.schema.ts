import { z } from 'zod'
import { BANKS } from './banks'
import { unknownWords } from './message'

export const accountSchema = z.object({
  bin: z.string('required').refine((bin) => bin in BANKS, 'required'),
  number: z
    .string('required')
    .transform((text) => text.replace(/[\s.-]/g, '').toUpperCase())
    .pipe(
      z
        .string()
        .min(1, 'required')
        .regex(/^[A-Z0-9]{4,19}$/, 'account_number'),
    ),
  /** As the bank writes it: capital letters without accents. */
  name: z
    .string('required')
    .transform((text) =>
      text
        .normalize('NFD')
        .replace(/\p{M}/gu, '')
        .replace(/đ/gi, 'D')
        .toUpperCase()
        .trim()
        .replace(/\s+/g, ' '),
    )
    .pipe(z.string().min(1, 'required').max(70, 'too_long')),
})
export type AccountBody = z.infer<typeof accountSchema>

export const messageSchema = z.object({
  message: z
    .string('required')
    .trim()
    .min(1, 'required')
    .max(1000, 'too_long')
    .refine((text) => text.normalize('NFC').includes('{link}'), 'link_missing')
    .refine((text) => unknownWords(text).length === 0, 'unknown_word'),
})
export type MessageBody = z.infer<typeof messageSchema>
