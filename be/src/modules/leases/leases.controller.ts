import { Injectable } from '@nestjs/common'
import type { CurrentUser } from '../auth/current-user'
import type { LeaseBody, NewLeaseBody, RenewalBody, ResidenceBody } from './leases.schema'
import { LeasesService } from './leases.service'

@Injectable()
export class LeasesController {
  constructor(private readonly leases: LeasesService) {}

  list(user: CurrentUser) {
    return this.leases.list(user.propertyId)
  }

  async add(user: CurrentUser, { roomId, ...values }: NewLeaseBody) {
    return { id: await this.leases.add(user, roomId, values) }
  }

  async change(user: CurrentUser, id: string, { reading, ...values }: LeaseBody): Promise<void> {
    await this.leases.change(user, id, values, reading)
  }

  residence(user: CurrentUser, { password }: ResidenceBody) {
    return this.leases.residence(user, password)
  }

  async renew(user: CurrentUser, id: string, body: RenewalBody): Promise<void> {
    await this.leases.renew(user, id, body)
  }
}
