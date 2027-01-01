import { Controller, HttpCode, Post } from '@nestjs/common'
import { ValidBody } from '../../http/valid-body'
import { User } from '../auth/auth.decorators'
import type { CurrentUser } from '../auth/current-user'
import { ImportsController } from './imports.controller'
import { type ImportBody, importSchema } from './imports.schema'

/** Takes the rows that a person checked. The file itself is read in the browser and never sent. */
@Controller('imports')
export class ImportsRoute {
  constructor(private readonly controller: ImportsController) {}

  @Post()
  @HttpCode(204)
  save(@User() user: CurrentUser, @ValidBody(importSchema) body: ImportBody) {
    return this.controller.save(user, body)
  }
}
