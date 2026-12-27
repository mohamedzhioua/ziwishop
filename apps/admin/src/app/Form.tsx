import { useMutation, type UseMutationOptions } from '@tanstack/react-query'
import type { WrongField } from '@ziwishop/api-client'
import { useState, type ReactNode, type SubmitEvent } from 'react'
import { wrongFields } from '../lib/wrongFields'
import { SaveBar } from './SaveBar'

/** What the fields of a form work with. */
export interface FormFields<Values> {
  values: Values
  /** Everything on the form changes through here. `next` gets the keyboard, when what was pressed moves or goes away. */
  change: (values: Values, next?: string) => void
  /** What was sent with the last save, and what was wrong in it. */
  sent?: Values
  wrong: WrongField[]
}

interface Props<Values, Kept> {
  /** What the API says now. */
  stored: NoInfer<Values>
  saving: UseMutationOptions<Kept, Error, Values>
  /** Whether the API does not know it yet. */
  isNew?: boolean
  onSaved?: (kept: Kept) => void
  /** Throws away what was typed and opens what the API holds now. */
  onDiscard: () => void
  /** How wide the form is. */
  className: string
  children: (fields: FormFields<Values>) => ReactNode
}

/** Every form: a whole copy from the first change on, one save for all of it, and the bar at its end. */
export function Form<Values, Kept>(props: Props<Values, Kept>) {
  const { stored, saving, isNew, onSaved, onDiscard, className, children } = props
  const save = useMutation(saving)
  // The whole thing as somebody typed it. As long as nobody has, the form shows what the API says.
  const [typed, setTyped] = useState<Values>()

  function change(values: Values, next?: string) {
    // Nothing changes while it is being saved: the answer takes its place.
    if (save.isPending) return
    setTyped(values)
    if (next) document.getElementById(next)?.focus()
  }

  function send(event: SubmitEvent) {
    event.preventDefault()
    if (typed === undefined || save.isPending) return
    save.mutate(typed, {
      onSuccess: (kept) => {
        setTyped(undefined)
        onSaved?.(kept)
      },
    })
  }

  return (
    <form onSubmit={send} autoComplete="off" className={`mt-4 ${className}`}>
      {/* The margin keeps what has the keyboard above the bar, which stands over the end of the page. */}
      <div aria-busy={save.isPending} className="**:scroll-mb-48 aria-busy:opacity-60">
        {children({ values: typed ?? stored, change, sent: save.variables, wrong: wrongFields(save.error) })}
      </div>
      <SaveBar save={save} typed={typed !== undefined} isNew={isNew} onDiscard={onDiscard} />
    </form>
  )
}
