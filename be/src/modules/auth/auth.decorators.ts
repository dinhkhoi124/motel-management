import { createParamDecorator, type ExecutionContext, SetMetadata } from '@nestjs/common'
import type { Request } from 'express'
import type { CurrentUser } from './current-user'

export type SignedInRequest = Request & { user?: CurrentUser }

export const PUBLIC = 'public'
/** Opens a route to people who are not signed in. Every other route is closed. */
export const Public = () => SetMetadata(PUBLIC, true)

export const TEMPORARY = 'temporary'
/** Opens a route to people who still have a temporary password. */
export const AllowTemporaryPassword = () => SetMetadata(TEMPORARY, true)

export const SUPPORT_ONLY = 'support_only'
/** Closes a route to owners, who do not manage accounts. */
export const SupportOnly = () => SetMetadata(SUPPORT_ONLY, true)

export const User = createParamDecorator((_: unknown, context: ExecutionContext): CurrentUser => {
  const { user } = context.switchToHttp().getRequest<SignedInRequest>()
  if (!user) throw new Error('@User() needs a route that requires sign-in')
  return user
})
