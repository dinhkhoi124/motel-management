import { dong } from '../../texts'
import type { TextRequest } from '../ai/ai.service'

export interface Vacancy {
  room: string
  rent: number
  prices: { electricity: number; water: number; trash: number; internet: number } | null
  /** The person's own words. */
  details: string
  place: 'zalo' | 'facebook'
}

/** The phone number is added in the web app, after the AI. */
export function listing({ room, rent, prices, details, place }: Vacancy, attempt: number) {
  const price = `${dong(rent)}/tháng`
  const costs = prices && {
    electricity: `${dong(prices.electricity)}/kWh`,
    water: `${dong(prices.water)}/khối`,
    internet: `${dong(prices.internet)}/tháng`,
    trash: `${dong(prices.trash)}/tháng`,
  }
  const long = [
    `Cho thuê phòng ${room}\n`,
    `- Giá: ${price}`,
    costs && `- Điện ${costs.electricity}, nước ${costs.water}`,
    costs && `- Wifi ${costs.internet}, rác ${costs.trash}`,
    ...details.split('\n').map((line) => line.trim() && `- ${line.trim()}`),
  ]
  const short = `Còn trống phòng ${room}, giá ${price}.${details && ` ${details.replace(/\s*\n\s*/g, ', ')}.`}`
  return {
    purpose: 'listing',
    version: 1,
    instructions: [
      'Write a post that offers a room for rent.',
      place === 'facebook'
        ? 'For Facebook: a first line that says what it is, then a short list with one fact per line.'
        : 'For Zalo: two or three sentences in one paragraph.',
      'Plain and honest. No emoji, no hashtags, no praise that the facts do not support.',
      'Say nothing about an address, a phone number or how to get in touch.',
      attempt > 0 && 'The person did not like an earlier text, so choose other words than usual.',
    ]
      .filter(Boolean)
      .join(' '),
    facts: { room: `phòng ${room}`, rent: price, ...costs, ...(details && { details }) },
    template: place === 'facebook' ? long.filter(Boolean).join('\n') : short,
    required: [dong(rent)],
  } satisfies TextRequest
}
