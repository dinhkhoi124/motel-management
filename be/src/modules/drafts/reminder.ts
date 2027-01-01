import { dateText, dong } from '../../texts'
import type { TextRequest } from '../ai/ai.service'

export interface Debt {
  room: string
  month: string
  dueOn: string
  left: number
  older: { month: string; left: number }[]
  /** How to speak to the tenant. */
  address: string
}

/** Stands where the web app puts the link to the bill. The AI never sees the link. */
export const LINK = '{link}'

const monthText = (month: string) => `tháng ${Number(month.slice(5, 7))}`

export function reminder({ room, month, dueOn, left, older, address }: Debt, today: string, attempt: number) {
  const amount = dong(left + older.reduce((sum, one) => sum + one.left, 0))
  const debts = older.map((one) => `${dong(one.left)} còn thiếu ${monthText(one.month)}`).join(', ')
  const what = `${amount}${debts && ` (gồm ${debts})`}`
  const due = dateText(dueOn)
  const isLate = dueOn < today
  const start = address.charAt(0).toLocaleUpperCase('vi') + address.slice(1)
  const templates = [
    `Chào ${address}, tiền trọ ${monthText(month)} phòng ${room} còn ${what}, hạn đóng ${due}. ${start} xem lại giúp nhé: ${LINK} Cảm ơn ${address}!`,
    `${start} ơi, phòng ${room} còn ${what} tiền trọ ${monthText(month)}. Khi nào tiện ${address} chuyển giúp theo mã QR ở đây: ${LINK} Nếu đã chuyển rồi thì nhắn lại nhé. Cảm ơn ${address}!`,
    `Nhắc ${address} tiền trọ ${monthText(month)} phòng ${room} còn ${what}, ${isLate ? 'đã qua hạn' : 'hạn đóng'} ${due}. Nếu cần thêm vài ngày thì ${address} báo trước giúp. Chi tiết: ${LINK} Cảm ơn ${address}!`,
  ]
  return {
    purpose: 'reminder',
    version: 1,
    instructions: [
      'Write a short chat message from the landlord that reminds a tenant to pay the rent.',
      'Two to four sentences, warm and polite, no threats, no emoji, no greeting line of its own.',
      'Address the tenant with the word in "address". Name the room, the month and the whole amount.',
      `Write ${LINK} exactly once, where the link to the bill belongs.`,
      attempt > 0 && 'The person did not like an earlier text, so choose other words than usual.',
    ]
      .filter(Boolean)
      .join(' '),
    facts: {
      address,
      room: `phòng ${room}`,
      month: monthText(month),
      amount,
      ...(debts && { 'older debts, part of the amount': debts }),
      due: `${isLate ? 'đã qua hạn' : 'hạn đóng'} ${due}`,
    },
    template: templates[attempt % templates.length] ?? '',
    required: [amount, LINK],
  } satisfies TextRequest
}
