import { dong } from '../../texts'
import type { TextRequest } from '../ai/ai.service'
import type { Overview } from '../overview/overview.service'

const number = (value: number) => new Intl.NumberFormat('vi-VN', { maximumFractionDigits: 1 }).format(value)

function periodName(period: string): string {
  const year = period.slice(0, 4)
  if (period.includes('_')) return period.split('_').reverse().join(' ')
  if (period.includes('Q')) return `Quý ${period.slice(-1)}/${year}`
  return period.length === 4 ? `Năm ${year}` : `Tháng ${Number(period.slice(5))}/${year}`
}

/** Every difference is worked out here, because the AI may only copy numbers. */
export function summaryText(data: Overview) {
  const { due, received, left, spent, statuses, occupied, rooms, electricity, previous, kind } = data
  const before = kind === 'quarter' ? 'quý trước' : 'tháng trước'
  const compare = (now: number, then: number, text: (value: number) => string) =>
    now === then
      ? `bằng ${before}`
      : `${now > then ? 'nhiều' : 'ít'} hơn ${before} ${text(Math.abs(now - then))}`
  const open = statuses.filter(({ status }) => status !== 'paid').reduce((sum, { count }) => sum + count, 0)
  const late = statuses.find(({ status }) => status === 'late')?.count ?? 0
  const net = received - spent
  const facts = {
    period: periodName(data.period),
    received: `đã thu ${dong(received)} trên ${dong(due)} phải thu`,
    ...(left > 0 && {
      left: `còn thiếu ${dong(left)} ở ${open} hóa đơn${late > 0 ? `, trong đó ${late} hóa đơn trễ hạn` : ''}`,
    }),
    spent: `đã chi ${dong(spent)}${previous ? `, ${compare(spent, previous.spent, dong)}` : ''}`,
    net: `${net < 0 ? 'lỗ' : 'lời'} ${dong(Math.abs(net))}${left > 0 ? ', chưa thu đủ' : ''}`,
    ...(occupied !== null && {
      rooms: `${number(occupied)} trên ${rooms} phòng có người ở${kind === 'month' ? '' : ', tính trung bình'}`,
    }),
    electricity: `người thuê dùng ${number(electricity)} kWh điện${
      previous ? `, ${compare(electricity, previous.electricity, (value) => `${number(value)} kWh`)}` : ''
    }`,
  }
  const sentence = (...parts: (string | undefined)[]) => {
    const text = parts.filter(Boolean).join(', ')
    return text && `${text.charAt(0).toLocaleUpperCase('vi')}${text.slice(1)}.`
  }
  return {
    purpose: 'summary',
    version: 1,
    instructions: [
      'Write a summary of the income of a boarding house for its owners, who are not accountants.',
      'Three or four short sentences in one paragraph: first what came in and what is missing, then the costs and the profit, then what stands out.',
      'Copy the comparisons as they are, and give no reasons or advice that the facts do not hold.',
    ].join(' '),
    facts,
    template: [
      `${facts.period} ${sentence(facts.received, facts.left).replace(/^Đ/, 'đ')}`,
      sentence(facts.spent),
      sentence(facts.net),
      sentence(facts.rooms),
      sentence(facts.electricity),
    ]
      .filter(Boolean)
      .join(' '),
    required: [dong(received), dong(Math.abs(net))],
  } satisfies TextRequest
}
