import type { Request, Response } from 'express'
import { SESSION_DAYS } from '../sessions/sessions.service'

const isSecure = process.env.NODE_ENV === 'production'
// Browsers accept the __Host- prefix only from this exact site, over HTTPS.
const NAME = isSecure ? '__Host-session' : 'session'
const OPTIONS = { httpOnly: true, secure: isSecure, sameSite: 'lax', path: '/' } as const

export function readToken(request: Request): string | undefined {
  return request.headers.cookie
    ?.split(/; */)
    .find((part) => part.startsWith(`${NAME}=`))
    ?.slice(NAME.length + 1)
}

export function writeToken(response: Response, token: string): void {
  response.cookie(NAME, token, { ...OPTIONS, maxAge: SESSION_DAYS * 24 * 60 * 60 * 1000 })
}

export function clearToken(response: Response): void {
  response.clearCookie(NAME, OPTIONS)
}
