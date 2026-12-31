import type { ComponentProps } from 'react'

/** A phone fills it in by itself. It is read from left to right in Arabic too. */
export const EMAIL: ComponentProps<'input'> = { type: 'email', autoComplete: 'email', dir: 'ltr' }

interface Props extends ComponentProps<'input'> {
  name: string
  label: string
  /** Why it is asked for, or where to find it. */
  hint?: string
  /** What is wrong with it, in a sentence. */
  wrong?: string | null
}

/** One field that a buyer types in. Its label stays above it, and what is wrong with it stands below it. */
export function FormField({ name, label, hint, wrong, ...how }: Props) {
  const about = [hint && `${name}-hint`, wrong && `${name}-wrong`].filter(Boolean).join(' ')

  return (
    <div className="grid gap-2">
      <label htmlFor={name}>{label}</label>
      <input
        id={name}
        name={name}
        type="text"
        // A Latin address stays in its order in an Arabic page, and stands where the lines of that page start.
        dir="auto"
        // No word list knows names and streets.
        spellCheck={false}
        aria-required
        {...how}
        aria-invalid={Boolean(wrong)}
        aria-describedby={about || undefined}
        // Under 16 pixels an iPhone makes the whole page larger when a field is touched.
        className="min-h-12 w-full border border-muted px-3 text-lead [text-align:match-parent] aria-invalid:border-2 aria-invalid:border-ink"
      />
      {hint && (
        <p id={`${name}-hint`} className="text-small text-pretty text-muted">
          {hint}
        </p>
      )}
      {wrong && (
        <p id={`${name}-wrong`} className="font-semibold">
          {wrong}
        </p>
      )}
    </div>
  )
}
