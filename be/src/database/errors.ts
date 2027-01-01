/** True when Postgres refused a row because of this unique constraint. */
export function isDuplicate(error: unknown, constraint: string): boolean {
  const { code, constraint: broken } = (error ?? {}) as { code?: string; constraint?: string }
  return code === '23505' && broken === constraint
}
