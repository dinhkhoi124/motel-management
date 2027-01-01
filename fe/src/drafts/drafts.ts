import { api } from '../api'

export interface Draft {
  text: string
  /** `template` when the AI is off, failed or wrote a number of its own. */
  source: 'ai' | 'template'
}

export const askReminder = (invoiceId: string, attempt: number) =>
  api<Draft>('POST', '/drafts/reminder', { invoiceId, attempt })

export type Place = 'zalo' | 'facebook'

export const askListing = (body: { roomId: string; place: Place; details: string; attempt: number }) =>
  api<Draft>('POST', '/drafts/listing', body)

export const askSummary = (period: string) => api<Draft>('POST', '/drafts/summary', { period })

const NOTES = {
  ai: 'AI soạn. Đọc lại rồi hãy gửi.',
  template: 'Tin theo mẫu có sẵn. Sửa được trước khi gửi.',
}
export const noteOf = ({ source }: Draft) => NOTES[source]
