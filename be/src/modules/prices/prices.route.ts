import { Controller, Get, HttpCode, Put } from '@nestjs/common'
import { ValidBody } from '../../http/valid-body'
import { User } from '../auth/auth.decorators'
import type { CurrentUser } from '../auth/current-user'
import { PricesController } from './prices.controller'
import { type PricesBody, pricesSchema } from './prices.schema'

@Controller('prices')
export class PricesRoute {
  constructor(private readonly controller: PricesController) {}

  @Get()
  list(@User() user: CurrentUser) {
    return this.controller.list(user)
  }

  @Put()
  @HttpCode(204)
  save(@User() user: CurrentUser, @ValidBody(pricesSchema) body: PricesBody) {
    return this.controller.save(user, body)
  }
}
