import { useMutation, type UseMutationOptions } from '@tanstack/react-query'
import { useBlocker } from '@tanstack/react-router'
import type { WrongField } from '@ziwishop/api-client'
import { useEffect, useEffectEvent, useRef, useState, type ReactNode, type SubmitEvent } from 'react'
import { wrongFields } from '../lib/wrongFields'
import { isAnotherPage } from './isAnotherPage'
import { LeaveQuestion } from './LeaveQuestion'
import { SaveBar } from './SaveBar'

/** What the fields of a form work with. */
export interface FormFields<Values> {
  values: Values
  /** Everything on the form changes through here. `next` gets the keyboard, when what was pressed moves or goes away. */
  change: (values: Values, next?: string) => void
  /** What was sent with the last save, and what was wrong in it. */
  sent?: Values
  wrong: WrongField[]
  /** Whether something was typed that the API does not hold yet. */
  unsaved: boolean
}

/** The sentences of a form that name what it is about, where the forms of a page are alike. */
export interface FormWords {
  /** The question before what was typed is lost. */
  question: string
  /** Somebody else saved meanwhile. */
  changed: string
  /** What the API holds now did not come. */
  notOpened: string
}

interface Props<Values, Kept> {
  /** What the API says now. */
  stored: NoInfer<Values>
  saving: UseMutationOptions<Kept, Error, Values>
  /** Whether the API does not know it yet. */
  isNew?: boolean
  /** Whether it says what happened, and not how something is from now on. Sent twice, it would happen twice. */
  isAction?: boolean
  /** The question before what was typed is lost, where the page has another form that asks too. */
  asks?: 'questionLevels'
  words?: FormWords
  onSaved?: (kept: Kept) => void
  /** Puts what the API holds by now into what was typed, after it refused that. */
  renew?: (typed: Values, refused: WrongField[]) => Values
  /** Puts into what was typed what changes beside this form, such as the pictures of a product. */
  withNow?: (typed: Values, stored: Values) => Values
  /**
   * Throws away what was typed and opens what the API holds now. A form that stays until that is there promises whether it came.
   */
  onDiscard: () => void | Promise<boolean>
  /** How wide the form is. */
  className: string
  children: (fields: FormFields<Values>) => ReactNode
}

/** What stands in a field where a text is read as a number: a price, or a measure in a size guide. */
type Read = { typed?: string; amount?: number | null; millimetres?: number | null }

/**
 * The values as one text, to compare what a save would send. A field that was emptied again is as good as missing. How a
 * number was typed counts only where none could be read.
 */
const asText = (values: unknown) =>
  JSON.stringify(values, (_, value: Read | string | null) => {
    if (value === null || value === '') return undefined
    const isRead = typeof value === 'object' && typeof (value.amount ?? value.millimetres) === 'number'
    return isRead ? { ...value, typed: undefined } : value
  })

/**
 * Every form: a whole copy from the first change on, one save for all of it, the bar at its end, and a question before what
 * was typed is lost.
 */
export function Form<Values, Kept>(props: Props<Values, Kept>) {
  const { stored, saving, isNew, isAction, asks, words, onSaved, renew, withNow, onDiscard, className, children } =
    props
  const save = useMutation(saving)
  // True from the press on. `save` says so only at the next drawing, and a double click can be faster than that.
  const sending = useRef(false)
  // Whether what the API holds now is on its way, or did not come.
  const [opening, setOpening] = useState<'asked' | 'failed'>()
  // The whole thing as somebody typed it. As long as nobody has, the form shows what the API says.
  const [copy, setTyped] = useState<Values>()
  const typed = copy !== undefined && withNow ? withNow(copy, stored) : copy
  const unsaved = typed !== undefined && asText(typed) !== asText(stored)
  // Holds back whoever leaves the page. At a new load, or when the tab is closed, it makes the browser ask in its own words.
  const leaving = useBlocker({ shouldBlockFn: isAnotherPage, disabled: !unsaved, withResolver: true })

  function change(values: Values, next?: string) {
    // Nothing changes while it is being saved: the answer takes its place.
    if (save.isPending || opening === 'asked') return
    setOpening(undefined)
    setTyped(values)
    if (next) document.getElementById(next)?.focus()
  }

  function send(event: SubmitEvent) {
    event.preventDefault()
    if (typed === undefined || sending.current || opening === 'asked') return
    sending.current = true
    setOpening(undefined)
    save.mutate(typed, {
      onSuccess: () => setTyped(undefined),
      onError: (error) => {
        if (renew) setTyped(renew(typed, wrongFields(error)))
      },
      onSettled: () => {
        sending.current = false
      },
    })
  }

  async function discard() {
    const isThere = onDiscard()
    if (!isThere) return
    setOpening('asked')
    if (!(await isThere)) setOpening('failed')
  }

  // What comes after a save waits until nothing is typed any more, or it would be held back too. The page that somebody
  // chose while it was being saved comes first.
  const kept = typed === undefined ? save.data : undefined
  const afterSave = useEffectEvent((kept: Kept) => {
    if (leaving.status === 'idle') onSaved?.(kept)
  })
  useEffect(() => {
    if (kept !== undefined) afterSave(kept)
  }, [kept])
  useEffect(() => {
    if (leaving.status === 'blocked' && !unsaved) leaving.proceed()
  }, [leaving, unsaved])

  return (
    <>
      <form onSubmit={send} autoComplete="off" className={`mt-4 ${className}`}>
        {/* The margin keeps what has the keyboard above the bar, which stands over the end of the page. */}
        <div aria-busy={save.isPending || opening === 'asked'} className="**:scroll-mb-48 aria-busy:opacity-60">
          {children({
            values: typed ?? stored,
            change,
            sent: save.variables,
            wrong: wrongFields(save.error),
            unsaved,
          })}
        </div>
        <SaveBar
          save={save}
          typed={typed !== undefined}
          isNew={isNew}
          isAction={isAction}
          opening={opening}
          words={words}
          onDiscard={() => void discard()}
        />
      </form>
      {/* A save that is on its way answers first. Once it is kept, nothing is lost and there is nothing to ask. */}
      {leaving.status === 'blocked' && unsaved && !save.isPending && (
        <LeaveQuestion
          asks={asks ?? (isAction ? 'questionAction' : 'question')}
          question={words?.question}
          onStay={leaving.reset}
          onLeave={leaving.proceed}
        />
      )}
    </>
  )
}
