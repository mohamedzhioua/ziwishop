import type { ReactNode } from 'react'

/** One line of a list of facts: what it is, and under it what is so. It stands in a `dl`. */
export const Fact = ({ name, children }: { name: string; children: ReactNode }) => (
  <div>
    <dt className="text-ink-soft">{name}</dt> <dd>{children}</dd>
  </div>
)
