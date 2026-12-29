import { wholeNumberFrom } from '../lib/wholeNumber'

interface Props {
  id: string
  label: string
  /** The label is only read out: what stands around the field says it to everybody else. */
  isLabelHidden?: boolean
  value: number | null
  /** What somebody wrote, as long as it is no whole number. */
  typed?: string
  reason?: string
  /** The id of a reason that stands elsewhere, because it is about more than this field. */
  reasonAt?: string
  onChange: (value: number | null, typed?: string) => void
}

/** A whole number. What is none stays as it was typed, so that the save can say what is wrong. */
export function NumberField({ id, label, isLabelHidden, value, typed, reason, reasonAt, onChange }: Props) {
  function change(text: string) {
    const number = wholeNumberFrom(text)
    onChange(number, number === null && text ? text : undefined)
  }

  return (
    <div>
      <label htmlFor={id} className={isLabelHidden ? 'sr-only' : 'text-sm'}>
        {label}
      </label>
      <input
        id={id}
        inputMode="numeric"
        dir="ltr"
        value={typed ?? value ?? ''}
        onChange={(event) => change(event.target.value)}
        aria-invalid={(reason ?? reasonAt) !== undefined}
        aria-describedby={reason ? `${id}-wrong` : reasonAt}
        className={`${isLabelHidden ? '' : 'mt-1'} min-h-11 w-full rounded border border-line bg-panel px-3 aria-invalid:border-problem`}
      />
      {reason && (
        <p id={`${id}-wrong`} className="mt-1.5 text-sm text-problem">
          {reason}
        </p>
      )}
    </div>
  )
}
