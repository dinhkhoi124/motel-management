import { Injectable } from '@nestjs/common'
import { billPage, notFoundPage } from './html'
import { TenantPageService } from './tenant-page.service'

@Injectable()
export class TenantPageController {
  constructor(private readonly pages: TenantPageService) {}

  async show(token: string): Promise<{ status: number; html: string }> {
    const view = await this.pages.view(token)
    return view ? { status: 200, html: billPage(view) } : { status: 404, html: notFoundPage() }
  }
}
