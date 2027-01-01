/** One line of the bank account, whoever tells us about it. */
export interface IncomingTransfer {
  providerId: string
  accountNumber: string
  amount: number
  content: string
  reference: string
  receivedAt: Date
}

export interface BankClient {
  /** What arrived on the account since that day, such as 2027-01-05. */
  incoming(accountNumber: string, since: string): Promise<IncomingTransfer[]>
}

/** Null when no key is set. Then only the messages of the bank are used. */
export const BANK_CLIENT = Symbol('BANK_CLIENT')
