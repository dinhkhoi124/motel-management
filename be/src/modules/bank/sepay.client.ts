import { z } from 'zod'
import type { BankClient, IncomingTransfer } from './bank.client'

const URL_V1 = 'https://my.sepay.vn/userapi/transactions/list'
const LIMIT = 5000

/** SePay writes the time in Vietnam, without saying so. */
export const sepayTime = z
  .string()
  .regex(/^\d{4}-\d{2}-\d{2} \d{2}:\d{2}:\d{2}$/)
  .transform((text) => new Date(`${text.replace(' ', 'T')}+07:00`))

// Amounts come as text, such as "2500000.00".
const wholeAmount = z.coerce.number().int().nonnegative()
const answer = z.object({
  transactions: z.array(
    z.object({
      id: z.coerce.string(),
      account_number: z.string(),
      transaction_date: sepayTime,
      amount_in: wholeAmount,
      transaction_content: z.string().nullable(),
      reference_number: z.string().nullable(),
    }),
  ),
})

/** Version 1 of the API. Its IDs are the numbers that the messages also carry, while version 2 has others. */
export class SepayClient implements BankClient {
  constructor(private readonly apiKey: string) {}

  async incoming(accountNumber: string, since: string): Promise<IncomingTransfer[]> {
    const url = new URL(URL_V1)
    url.search = new URLSearchParams({
      account_number: accountNumber,
      transaction_date_min: since,
      limit: String(LIMIT),
    }).toString()
    const response = await fetch(url, {
      headers: { Authorization: `Bearer ${this.apiKey}` },
      signal: AbortSignal.timeout(20_000),
    })
    if (!response.ok) throw new Error(`SePay answered with status ${response.status}`)
    const { transactions } = answer.parse(await response.json())
    return transactions
      .filter((one) => one.amount_in > 0)
      .map((one) => ({
        providerId: one.id,
        accountNumber: one.account_number,
        amount: one.amount_in,
        content: one.transaction_content ?? '',
        reference: one.reference_number ?? '',
        receivedAt: one.transaction_date,
      }))
  }
}
