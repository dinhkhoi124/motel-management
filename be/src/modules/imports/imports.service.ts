import { BadRequestException, HttpException, Injectable } from '@nestjs/common'
import type { CurrentUser } from '../auth/current-user'
import { LeasesService, type LeaseValues } from '../leases/leases.service'
import { RoomsService, type RoomValues } from '../rooms/rooms.service'
import { ImportsRepository } from './imports.repository'

export interface ImportRow extends RoomValues {
  /** Left out for an empty room. The rent is the one of the row. */
  lease?: Omit<LeaseValues, 'rent'> & { readOn: string }
}

@Injectable()
export class ImportsService {
  constructor(
    private readonly repository: ImportsRepository,
    private readonly rooms: RoomsService,
    private readonly leases: LeasesService,
  ) {}

  /**
   * Saves every row or none, so that a mistake in row 20 does not leave half a house behind. A tenant can also
   * move into a room that is already there and empty.
   */
  async save(by: CurrentUser, rows: ImportRow[]): Promise<void> {
    const known = new Map((await this.rooms.list(by.propertyId)).map(({ id, code }) => [code, id]))
    refuse(
      rows.flatMap(({ code, lease }, index) => {
        if (rows.findIndex((row) => row.code === code) < index) return [[index, 'code', 'room_repeated']]
        return known.has(code) && !lease ? [[index, 'code', 'room_taken']] : []
      }),
    )
    await this.repository.transaction(async (tx) => {
      for (const [index, { lease, ...room }] of rows.entries()) {
        try {
          const roomId = known.get(room.code) ?? (await this.rooms.addIn(tx, by, room))
          const { rent, electricity, water } = room
          if (lease) await this.leases.addIn(tx, by, roomId, { ...lease, rent, electricity, water })
        } catch (error) {
          if (!(error instanceof HttpException)) throw error
          const { code, fields } = error.getResponse() as { code: string; fields?: Record<string, string> }
          refuse(Object.entries(fields ?? { code }).map(([field, problem]) => [index, field, problem]))
        }
      }
    })
  }
}

/** Names the row of each problem, like the check of the input does. */
function refuse(problems: (string | number)[][]): void {
  if (problems.length === 0) return
  const fields = Object.fromEntries(problems.map(([row, field, code]) => [`rows.${row}.${field}`, code]))
  throw new BadRequestException({ code: 'invalid', fields })
}
