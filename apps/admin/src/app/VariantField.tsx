import type { Currency } from '@ziwishop/api-client'
import type { ReactNode } from 'react'

interface Props {
  id: string
  /** The ids of its column and its row. Together they are its name. */
  labels: string
  className?: string
  /** Only a price has one. */
  currency?: Currency
  /** Whether it is a number of pieces. What is neither of the two is a code. */
  isPieces?: boolean
  value: string
  /** What is good to know about the value, and no fault. */
  hint?: string
  reason?: string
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

/** One value of a variant, in a cell of a table of sizes. */
export function VariantField(props: Props) {
  const { id, labels, className = '', currency, isPieces, value, hint, reason, onChange, children } = props

  return (
    <td className={`min-w-0 py-1 ${className}`}>
      {currency && (
        <span aria-hidden className="text-xs text-ink-soft @xl:hidden">
          {currency}
        </span>
      )}
      <div className="flex flex-wrap items-center gap-x-4">
        <input
          {...keyboards[currency ? 'price' : isPieces ? 'pieces' : 'code']}
          dir="ltr"
          value={value}
          onChange={(event) => onChange(event.target.value)}
          aria-labelledby={labels}
          aria-invalid={reason !== undefined}
          aria-describedby={[hint && `${id}-hint`, reason && `${id}-wrong`].filter(Boolean).join(' ') || undefined}
          className="min-h-11 min-w-0 flex-1 basis-36 rounded border border-line bg-panel px-2 aria-invalid:border-problem md:max-w-52 md:px-3"
        />
        {children}
      </div>
      {/* It comes while somebody types, so a screen reader reads it out. For that it has to be there before its text. */}
      {currency && (
        <p id={`${id}-hint`} role="status" className="text-sm text-ink-soft not-empty:mt-1">
          {hint}
        </p>
      )}
      {reason && (
        <p id={`${id}-wrong`} className="mt-1 text-sm text-problem">
          {reason}
        </p>
      )}
    </td>
  )
}
