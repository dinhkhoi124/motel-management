import { Injectable } from '@nestjs/common'
import type { CurrentUser } from '../auth/current-user'
import type { ImportBody } from './imports.schema'
import { ImportsService } from './imports.service'

@Injectable()
export class ImportsController {
  constructor(private readonly imports: ImportsService) {}

  async save(user: CurrentUser, { rows }: ImportBody): Promise<void> {
    await this.imports.save(user, rows)
  }
}
