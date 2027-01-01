const DAY = new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Ho_Chi_Minh' })

/** The day in Vietnam as 2027-01-31, whatever the time zone of the server is. */
export const today = (now = new Date()) => DAY.format(now)
