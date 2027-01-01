/** Enough for a person to recognise their phone in a list. Newer iPads call themselves a Mac. */
export function deviceOf(userAgent = ''): string {
  return (
    ['iPhone', 'iPad', 'Android', 'Windows', 'Macintosh', 'Linux'].find((n) => userAgent.includes(n)) ?? ''
  )
}
