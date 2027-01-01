/** An answer that is not a success. `code` is `offline` when the server cannot be reached. */
export class ApiError extends Error {
  constructor(
    readonly status: number,
    readonly code: string,
    readonly details: Record<string, unknown> = {},
    readonly requestId: string | null = null,
  ) {
    super(code)
  }
}

export async function api<T = void>(method: string, path: string, body?: unknown): Promise<T> {
  let response: Response
  try {
    response = await fetch(`/api${path}`, {
      method,
      headers: body === undefined ? undefined : { 'Content-Type': 'application/json' },
      body: body === undefined ? undefined : JSON.stringify(body),
    })
  } catch {
    throw new ApiError(0, 'offline')
  }
  const text = await response.text()
  // A proxy in front of the API answers with HTML when the API is down.
  const json = response.headers.get('Content-Type')?.includes('json') && text ? JSON.parse(text) : undefined
  if (response.ok) return json
  throw new ApiError(
    response.status,
    json?.code ?? (response.status >= 500 ? 'server' : 'unknown'),
    json,
    response.headers.get('X-Request-Id'),
  )
}
