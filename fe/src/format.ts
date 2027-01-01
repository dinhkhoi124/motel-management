const DAY = new Intl.DateTimeFormat('vi-VN', { day: '2-digit', month: '2-digit', year: 'numeric' })

/** A moment as a day, such as 05/01/2027. */
export const dayOf = (moment: string) => DAY.format(new Date(moment))

/** 0901234567 as 0901 234 567, which is easier to read out. */
export const spacedPhone = (phone: string) => phone.replace(/^(\d{4})(\d{3})(\d{3})$/, '$1 $2 $3')
