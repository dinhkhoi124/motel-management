import { Injectable } from '@nestjs/common'
import type { CurrentUser } from '../auth/current-user'
import type { NewRoomBody, RoomBody } from './rooms.schema'
import { RoomsService } from './rooms.service'

@Injectable()
export class RoomsController {
  constructor(private readonly rooms: RoomsService) {}

  list(user: CurrentUser) {
    return this.rooms.list(user.propertyId)
  }

  get(user: CurrentUser, id: string) {
    return this.rooms.get(user.propertyId, id)
  }

  async add(user: CurrentUser, body: NewRoomBody) {
    return { id: await this.rooms.add(user, body) }
  }

  async change(user: CurrentUser, id: string, body: RoomBody): Promise<void> {
    await this.rooms.change(user, id, body)
  }

  async remove(user: CurrentUser, id: string): Promise<void> {
    await this.rooms.remove(user, id)
  }
}
