const DAY = new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Ho_Chi_Minh' })

/** The day in Vietnam as 2027-01-31, whatever the time zone of the server is. */
export const today = (now = new Date()) => DAY.format(now)

export function addDays(date: string, count: number): string {
  const moved = new Date(`${date}T00:00:00Z`)
  moved.setUTCDate(moved.getUTCDate() + count)
  return moved.toISOString().slice(0, 10)
}

export const dayAfter = (date: string) => addDays(date, 1)

/** 2027-01 and 1 give 2027-02. */
export function addMonths(month: string, count: number): string {
  const moved = new Date(`${month}-01T00:00:00Z`)
  moved.setUTCMonth(moved.getUTCMonth() + count)
  return moved.toISOString().slice(0, 7)
}

export const firstDay = (month: string) => `${month}-01`
export const lastDay = (month: string) => `${month}-${String(daysIn(month)).padStart(2, '0')}`

export function daysIn(month: string): number {
  const last = new Date(`${addMonths(month, 1)}-01T00:00:00Z`)
  last.setUTCDate(0)
  return last.getUTCDate()
}
