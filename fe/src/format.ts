const DAY = new Intl.DateTimeFormat('vi-VN', { day: '2-digit', month: '2-digit', year: 'numeric' })

/** A moment as a day, such as 05/01/2027. */
export const dayOf = (moment: string) => DAY.format(new Date(moment))

/** 0901234567 as 0901 234 567, which is easier to read out. */
export const spacedPhone = (phone: string) => phone.replace(/^(\d{4})(\d{3})(\d{3})$/, '$1 $2 $3')

const NUMBER = new Intl.NumberFormat('vi-VN')

/** 2500000 as 2.500.000. */
export const spacedNumber = (value: number) => NUMBER.format(value)

export const dong = (value: number) => `${spacedNumber(value)}đ`

/** The text of a NumberField as a number. Empty stays empty, so that the API can ask for it. */
export const numberOf = (text: string | undefined) => (text ? Number(text.replace(/\D/g, '')) : undefined)

/** 2027-01-31 as 31/01/2027. */
export const dateText = (date: string) => date.split('-').reverse().join('/')

const TODAY = new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Ho_Chi_Minh' })

/** Today in Vietnam as 2027-01-31, also when the phone is set to another time zone. */
export const today = () => TODAY.format(new Date())

export function addDays(date: string, days: number): string {
  const moved = new Date(`${date}T00:00:00Z`)
  moved.setUTCDate(moved.getUTCDate() + days)
  return moved.toISOString().slice(0, 10)
}

export const daysBetween = (from: string, to: string) => (Date.parse(to) - Date.parse(from)) / 86_400_000

export const dayBefore = (date: string) => addDays(date, -1)

/** The same day next year. 29 February becomes 28 February. */
export function yearAfter(date: string): string {
  const next = `${Number(date.slice(0, 4)) + 1}${date.slice(4)}`
  return date.endsWith('-02-29') ? next.replace('-29', '-28') : next
}

/** 2027-01 and 1 give 2027-02. */
export function addMonths(month: string, count: number): string {
  const moved = new Date(`${month}-01T00:00:00Z`)
  moved.setUTCMonth(moved.getUTCMonth() + count)
  return moved.toISOString().slice(0, 7)
}

/** 2027-01 as Tháng 1/2027. */
export const monthText = (month: string) => `Tháng ${Number(month.slice(5))}/${month.slice(0, 4)}`

/** 2027-01 as tháng 1, next to something that shows the year. */
export const shortMonth = (month: string) => `tháng ${Number(month.slice(5))}`
