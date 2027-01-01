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
