import { NotFoundException, Param } from '@nestjs/common'
import { today } from '../dates'

/** A month in the path, such as 2027-01. There is nothing to see in one that has not begun. */
export const Month = (name = 'month') =>
  Param(name, {
    transform(value: unknown) {
      if (typeof value === 'string' && /^20\d\d-(0[1-9]|1[0-2])$/.test(value) && value <= today())
        return value
      throw new NotFoundException({ code: 'not_found' })
    },
  })
