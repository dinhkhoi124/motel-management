import { Controller, Get, Param, Res } from '@nestjs/common'
import type { Response } from 'express'
import { Public } from '../auth/auth.decorators'
import { CONTENT_SECURITY_POLICY } from './html'
import { TenantPageController } from './tenant-page.controller'

/** A page of its own, without the web app, so that it opens fast inside Zalo. */
@Controller('h')
export class TenantPageRoute {
  constructor(private readonly controller: TenantPageController) {}

  @Get(':token')
  @Public()
  async show(@Param('token') token: string, @Res() response: Response): Promise<void> {
    const { status, html } = await this.controller.show(token)
    response
      .status(status)
      .set({
        'Content-Security-Policy': CONTENT_SECURITY_POLICY,
        'Cache-Control': 'no-store',
        'Referrer-Policy': 'no-referrer',
        'X-Robots-Tag': 'noindex, nofollow',
      })
      .type('html')
      .send(html)
  }
}
