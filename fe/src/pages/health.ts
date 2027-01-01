export interface Health {
  version: string
  database: 'up' | 'down'
  ai: 'on' | 'off'
}

/** Null when the API does not answer. It answers 503 with a body when only the database is down. */
export async function readHealth(signal: AbortSignal): Promise<Health | null> {
  try {
    const response = await fetch('/api/health', { signal })
    if (!response.ok && response.status !== 503) return null
    const body: Partial<Health> = await response.json()
    return body.database ? (body as Health) : null
  } catch {
    return null
  }
}
