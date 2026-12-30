import type { ReactNode } from 'react'

interface Props {
  id: string
  isTicked: boolean
  onTick: (id: string) => void
  /** Why it cannot stay ticked. */
  reason?: string
  /** Its name. */
  children: ReactNode
}

/** A category or a collection that a product can be ticked in. */
export function Tick({ id, isTicked, onTick, reason, children }: Props) {
  return (
    <div>
      <label className="flex min-h-11 items-center gap-2 px-3 hover:bg-panel">
        <input
          type="checkbox"
          checked={isTicked}
          onChange={() => onTick(id)}
          aria-invalid={reason !== undefined}
          aria-describedby={reason && `tick-${id}-wrong`}
          className="size-5 shrink-0 accent-ink"
        />
        <span className="wrap-anywhere">{children}</span>
      </label>
      {reason && (
        <p id={`tick-${id}-wrong`} className="px-3 text-sm text-problem">
          {reason}
        </p>
      )}
    </div>
  )
}
