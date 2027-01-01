/** How numbers and days are written for people. */
export const dong = (value: number) => `${new Intl.NumberFormat('vi-VN').format(value)}đ`
/** 2027-01-31 as 31/01/2027. */
export const dateText = (day: string) => day.split('-').reverse().join('/')
