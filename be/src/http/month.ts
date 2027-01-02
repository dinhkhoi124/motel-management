import { NotFoundException, Param } from '@nestjs/common'
import { addMonths, today } from '../dates'

const monthUntil = (name: string, newest: () => string) =>
  Param(name, {
    transform(value: unknown) {
      if (typeof value === 'string' && /^20\d\d-(0[1-9]|1[0-2])$/.test(value) && value <= newest())
        return value
      throw new NotFoundException({ code: 'not_found' })
    },
  })

const thisMonth = () => today().slice(0, 7)

/** A month in the path, such as 2027-01. There is nothing to see in one that has not begun. */
export const Month = (name = 'month') => monthUntil(name, thisMonth)

/** Bills are made in the last days of the month before. */
export const BillMonth = (name = 'month') => monthUntil(name, () => addMonths(thisMonth(), 1))
