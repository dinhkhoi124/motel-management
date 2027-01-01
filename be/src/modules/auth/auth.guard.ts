import {
  type CanActivate,
  type ExecutionContext,
  ForbiddenException,
  Injectable,
  UnauthorizedException,
} from '@nestjs/common'
import { Reflector } from '@nestjs/core'
import type { Response } from 'express'
import { SessionsService } from '../sessions/sessions.service'
import { readToken, writeToken } from './auth.cookie'
import { PUBLIC, type SignedInRequest, SUPPORT_ONLY, TEMPORARY } from './auth.decorators'

/** Runs before every route. */
@Injectable()
export class AuthGuard implements CanActivate {
  constructor(
    private readonly sessions: SessionsService,
    private readonly reflector: Reflector,
  ) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const http = context.switchToHttp()
    const request = http.getRequest<SignedInRequest>()
    refuseOtherSites(request)
    if (this.has(PUBLIC, context)) return true

    const token = readToken(request)
    const session = token ? await this.sessions.find(token) : null
    if (!token || !session) throw new UnauthorizedException({ code: 'signed_out' })
    if (session.user.mustChangePassword && !this.has(TEMPORARY, context))
      throw new ForbiddenException({ code: 'password_change_required' })
    if (session.user.role !== 'support' && this.has(SUPPORT_ONLY, context))
      throw new ForbiddenException({ code: 'support_only' })
    if (session.renew) writeToken(http.getResponse<Response>(), token)
    request.user = session.user
    return true
  }

  private has(mark: string, context: ExecutionContext): boolean {
    return (
      this.reflector.getAllAndOverride<boolean>(mark, [context.getHandler(), context.getClass()]) ?? false
    )
  }
}

/** Browsers add Origin to every request that writes, and a page cannot change it. */
function refuseOtherSites(request: SignedInRequest): void {
  const { origin, host } = request.headers
  if (!origin || ['GET', 'HEAD', 'OPTIONS'].includes(request.method)) return
  if (!URL.canParse(origin) || new URL(origin).host !== host)
    throw new ForbiddenException({ code: 'other_site' })
}
