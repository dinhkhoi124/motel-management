import { z } from 'zod'
import { EXPENSE_CATEGORIES } from '../../database/entities/expense.entity'
import { date, meterValue, money } from '../../http/fields'

const aboveZero = (value: number) => value > 0

export const expenseSchema = z
  .object({
    /** From the web app, so that a second try counts once. */
    id: z.guid(),
    month: z.string('required').regex(/^20\d\d-(0[1-9]|1[0-2])$/, 'required'),
    spentOn: date,
    category: z.enum(EXPENSE_CATEGORIES, 'required'),
    amount: money.refine(aboveZero, 'required'),
    kwh: meterValue.refine(aboveZero, 'required').nullable().default(null),
    note: z.string().trim().max(200, 'too_long').default(''),
  })
  .transform((values) => (values.category === 'electricity' ? values : { ...values, kwh: null }))
export type ExpenseBody = z.infer<typeof expenseSchema>
