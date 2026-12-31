import type { Currency } from '@ziwishop/api-client'
import type { ReactNode } from 'react'

export interface ValueFieldProps {
  id: string
  /** The ids of the texts that name it. */
  labels: string
  /** The id of a text that says more about it. */
  about?: string
  /** Only an amount of money has one. */
  currency?: Currency
  /** Whether it is a number of pieces. What is neither of the two is a code. */
  isPieces?: boolean
  /** Whether it does not count now, because something else was chosen. Then nobody can type in it. */
  isOff?: boolean
  value: string
  /** What is good to know about the value, and no fault. */
  hint?: string
  /** Whether the hint tells of something that few people mean. */
  isWarning?: boolean
  reason?: ReactNode
  onChange: (value: string) => void
  /** What stands beside it, or below it where there is no room. */
  children?: ReactNode
}

/**
 * What the keyboard of a phone does: digits for a number, and for a code capitals and no word in its place. There is no
 * `enterKeyHint`: with one, "Next" of Chrome on Android sends the form instead of going to the next field.
 */
const keyboards = {
  price: { inputMode: 'decimal' },
  pieces: { inputMode: 'numeric' },
  code: { autoCapitalize: 'characters', autoCorrect: 'off', spellCheck: false },
} as const

/** An amount of money, a number of pieces or a code, as a text until it is read. Its name stands around it. */
export function ValueField(props: ValueFieldProps) {
  const { id, labels, about, currency, isPieces, isOff, value, hint, isWarning, reason, onChange, children } = props

  return (
    <>
      <div className="flex flex-wrap items-center gap-x-4">
        <input
          {...keyboards[currency ? 'price' : isPieces ? 'pieces' : 'code']}
          id={id}
          dir="ltr"
          disabled={isOff}
          value={value}
          onChange={(event) => onChange(event.target.value)}
          aria-labelledby={labels}
          aria-invalid={reason !== undefined}
          aria-describedby={
            [about, hint && `${id}-hint`, reason && `${id}-wrong`].filter(Boolean).join(' ') || undefined
          }
          className="min-h-11 min-w-0 flex-1 basis-36 rounded border border-line bg-panel px-2 disabled:bg-page aria-invalid:border-problem md:max-w-52 md:px-3"
        />
        {children}
      </div>
      {/* It comes while somebody types, so a screen reader reads it out. For that it has to be there before its text. */}
      {currency && (
        <p
          id={`${id}-hint`}
          role="status"
          className={`text-sm not-empty:mt-1 ${isWarning ? 'text-waiting' : 'text-ink-soft'}`}
        >
          {hint}
        </p>
      )}
      {reason && (
        <p id={`${id}-wrong`} className="mt-1 text-sm text-problem">
          {reason}
        </p>
      )}
    </>
  )
}
