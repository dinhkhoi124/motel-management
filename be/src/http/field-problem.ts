import { BadRequestException } from '@nestjs/common'

/** A value that is well formed but does not fit the data. Answered like a failed check of the input. */
export const fieldProblem = (field: string, code: string) =>
  new BadRequestException({ code: 'invalid', fields: { [field]: code } })
