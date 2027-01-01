import { NotFoundException, Param } from '@nestjs/common'
import { z } from 'zod'

const uuid = z.guid()

/** The ID in the path. Text that is not an ID cannot match a row, so the answer is 404. */
export const Id = (name = 'id') =>
  Param(name, {
    transform(value: unknown) {
      const result = uuid.safeParse(value)
      if (!result.success) throw new NotFoundException({ code: 'not_found' })
      return result.data
    },
  })
