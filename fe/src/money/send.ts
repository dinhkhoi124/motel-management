import type { Invoice } from '../billing/invoices'

/** The page that the tenant opens. */
export const linkOf = ({ token }: Invoice) => `${location.origin}/h/${token}`

export const messageOf = (invoice: Invoice) => invoice.message.replaceAll('{link}', linkOf(invoice))

/** Opens the chat with this number, in the app on a phone. */
export const zaloOf = (phone: string) => `https://zalo.me/${phone}`

const KEY = 'zalo-opened'

/** Kept for the moment when the phone drops the page while Zalo is open. */
export const openedFor = () => sessionStorage.getItem(KEY)
export const rememberOpened = (id: string) => sessionStorage.setItem(KEY, id)
