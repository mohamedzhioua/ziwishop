import { useFormatter } from 'use-intl'

/** A day with its time, by the clock of the reader. */
export function Moment({ at }: { at: string }) {
  const format = useFormatter()
  return (
    <time dateTime={at}>
      {format.dateTime(new Date(at), { dateStyle: 'medium', timeStyle: 'short', numberingSystem: 'latn' })}
    </time>
  )
}
