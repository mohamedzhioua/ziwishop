interface Props {
  id: string
  label: string
  /** The label is only read out: what stands around the field says it to everybody else. */
  isLabelHidden?: boolean
  /** Empty: nothing is chosen. */
  value: string
  /** What it says while nothing is chosen. */
  nothing: string
  options: { value: string; label: string }[]
  /** Whether it gets the keyboard as soon as it is there. */
  autoFocus?: boolean
  reason?: string
  onChange: (value: string) => void
}

/** One of a list. The browser's own list opens with the keyboard, finds a word by its first letters, and suits a phone. */
export function SelectField(props: Props) {
  const { id, label, isLabelHidden, value, nothing, options, autoFocus, reason, onChange } = props

  return (
    <div>
      <label htmlFor={id} className={isLabelHidden ? 'sr-only' : 'text-sm'}>
        {label}
      </label>
      <select
        id={id}
        value={value}
        autoFocus={autoFocus}
        onChange={(event) => onChange(event.target.value)}
        aria-invalid={reason !== undefined}
        aria-describedby={reason && `${id}-wrong`}
        className={`${isLabelHidden ? '' : 'mt-1'} min-h-11 w-full rounded border border-line bg-panel px-2 aria-invalid:border-problem`}
      >
        <option value="">{nothing}</option>
        {options.map(({ value, label }) => (
          <option key={value} value={value}>
            {label}
          </option>
        ))}
      </select>
      {reason && (
        <p id={`${id}-wrong`} className="mt-1.5 text-sm text-problem">
          {reason}
        </p>
      )}
    </div>
  )
}
