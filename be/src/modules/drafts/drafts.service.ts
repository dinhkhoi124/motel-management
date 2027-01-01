import { ConflictException, Injectable } from '@nestjs/common'
import { today } from '../../dates'
import { AiService } from '../ai/ai.service'
import { InvoicesService } from '../invoices/invoices.service'
import { OverviewService } from '../overview/overview.service'
import { PricesService } from '../prices/prices.service'
import { RoomsService } from '../rooms/rooms.service'
import type { ListingBody } from './drafts.schema'
import { listing } from './listing'
import { reminder } from './reminder'
import { summaryText } from './summary-text'

/** Texts for a person to read, change and send. Nothing here sends or stores one. */
@Injectable()
export class DraftsService {
  constructor(
    private readonly ai: AiService,
    private readonly invoices: InvoicesService,
    private readonly rooms: RoomsService,
    private readonly prices: PricesService,
    private readonly overview: OverviewService,
  ) {}

  async reminder(propertyId: string, invoiceId: string, attempt: number) {
    return this.ai.write(reminder(await this.invoices.debt(propertyId, invoiceId), today(), attempt))
  }

  async listing(propertyId: string, { roomId, place, details, attempt }: ListingBody) {
    const { code, rent } = await this.rooms.find(propertyId, roomId)
    const prices = await this.prices.forMonth(propertyId, today().slice(0, 7))
    return this.ai.write(listing({ room: code, rent, prices, details, place }, attempt))
  }

  async summary(propertyId: string, period: string) {
    const overview = await this.overview.get(propertyId, period)
    if (overview.bills === 0) throw new ConflictException({ code: 'nothing_to_tell' })
    return this.ai.write(summaryText(overview))
  }
}
