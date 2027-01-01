import type { ReactNode } from 'react'

/** The main buttons of a screen, always within reach of the thumb. */
export function Footer({ children }: { children: ReactNode }) {
  return (
    <div className="sticky -bottom-7 z-10 -mx-5 mt-5 flex gap-3 border-line border-t bg-surface px-5 py-3 *:flex-1 wide:-bottom-10 wide:mx-0 wide:rounded-card wide:border">
      {children}
    </div>
  )
}
