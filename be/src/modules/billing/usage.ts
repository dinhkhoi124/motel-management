/** Far above a normal room. Catches a digit too many when there is no month to compare with. */
const FIRST_LIMIT = { electricity: 500, water: 30 }
/** A small room can double from 2 to 4 cubic metres without anything being wrong. */
const IGNORED = { electricity: 20, water: 3 }
const PERCENT = 30
const MONTHS = 3

export interface HighUsage {
  kind: 'electricity' | 'water'
  /** How much above the usual. Empty for the first month. */
  percent: number | null
}

/** Compares what was used with the last months, the oldest first. */
export function highUsage(kind: HighUsage['kind'], used: number, before: number[]): HighUsage | null {
  const last = before.slice(-MONTHS)
  if (last.length === 0) return used > FIRST_LIMIT[kind] ? { kind, percent: null } : null
  const usual = last.reduce((sum, value) => sum + value, 0) / last.length
  if (used - usual <= IGNORED[kind]) return null
  if (usual === 0) return { kind, percent: null }
  const percent = Math.round((used / usual - 1) * 100)
  return percent > PERCENT ? { kind, percent } : null
}
