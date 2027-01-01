import { BadRequestException, Body } from '@nestjs/common'
import type { z } from 'zod'

/** The checked body of a request. A wrong one is answered with the names of the fields and a code for each. */
export const ValidBody = (schema: z.ZodType) =>
  Body({
    transform(value: unknown) {
      const result = schema.safeParse(value)
      if (result.success) return result.data
      const fields: Record<string, string> = {}
      for (const issue of result.error.issues) fields[issue.path.join('.')] ??= issue.message
      throw new BadRequestException({ code: 'invalid', fields })
    },
  })
