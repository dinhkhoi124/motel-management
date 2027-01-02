import { Controller, Delete, Get, HttpCode, Post, Put } from '@nestjs/common'
import { Id } from '../../http/id'
import { ValidBody } from '../../http/valid-body'
import { User } from '../auth/auth.decorators'
import type { CurrentUser } from '../auth/current-user'
import { RoomsController } from './rooms.controller'
import { type NewRoomBody, newRoomSchema, type RoomBody, roomSchema } from './rooms.schema'

@Controller('rooms')
export class RoomsRoute {
  constructor(private readonly controller: RoomsController) {}

  @Get()
  list(@User() user: CurrentUser) {
    return this.controller.list(user)
  }

  @Post()
  add(@User() user: CurrentUser, @ValidBody(newRoomSchema) body: NewRoomBody) {
    return this.controller.add(user, body)
  }

  @Get(':id')
  get(@User() user: CurrentUser, @Id() id: string) {
    return this.controller.get(user, id)
  }

  @Put(':id')
  @HttpCode(204)
  change(@User() user: CurrentUser, @Id() id: string, @ValidBody(roomSchema) body: RoomBody) {
    return this.controller.change(user, id, body)
  }

  @Delete(':id')
  @HttpCode(204)
  remove(@User() user: CurrentUser, @Id() id: string) {
    return this.controller.remove(user, id)
  }
}
