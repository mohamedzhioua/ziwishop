import { useMutation } from '@tanstack/react-query'
import { useBlocker } from '@tanstack/react-router'
import type { AdminOrder, FieldCode, NoteLook } from '@ziwishop/api-client'
import { useEffect, useRef, useState, type ReactNode } from 'react'
import { useFormatter, useTranslations } from 'use-intl'
import { piecesText } from '../lib/pieces'
import { hasNoAddress, isBeingSaved, wrongFields } from '../lib/wrongFields'
import { isAnotherPage } from './isAnotherPage'
import { LeaveQuestion } from './LeaveQuestion'
import { NoteEmail } from './NoteEmail'
import { MOST_NOTE_SIGNS, noteKeep, noteLook } from './notesQuery'
import { useIsNew } from './useIsNew'

/** What became of the last press. `wrong` is about the words themselves. */
type Said =
  | 'kept'
  | 'onItsWay'
  | 'changed'
  | 'taken'
  | 'beingSaved'
  | 'addressGone'
  | 'notShown'
  | 'notCertain'
  | 'notCertainEmail'
  | { wrong: FieldCode }

/**
 * Writes a note. One for staff alone is kept at one press. One for the customer is first shown as the e-mail that it will be, and
 * a second press on another button sends exactly that. The words stay until the API has them.
 */
export function WriteNote({ order: { id, address } }: { order: AdminOrder }) {
  const t = useTranslations()
  const format = useFormatter()
  const look = useMutation(noteLook(id))
  const keep = useMutation(noteKeep(id))
  const [text, setText] = useState('')
  const [isChosen, setIsChosen] = useState(false)
  // Without an address no e-mail can go out, whatever was chosen before.
  const isForCustomer = isChosen && address !== null
  // One for each note that somebody begins: pressed again after no answer came, it is kept once and sent once.
  const [key, setKey] = useState(() => crypto.randomUUID())
  const [shown, setShown] = useState<NoteLook>()
  const [said, setSaid] = useState<Said>()
  const field = useRef<HTMLTextAreaElement>(null)
  const line = useRef<HTMLParagraphElement>(null)
  /** What gets the keyboard, when the button that had it goes away. */
  const next = useRef<typeof field | typeof line>(undefined)
  // True from the press on. The page says so only at the next drawing, and a double click can be faster than that.
  const working = useRef(false)
  const isWorking = look.isPending || keep.isPending
  // The first press of a slow double click leads to the e-mail, or keeps the note. The second one must not send, or ask again.
  const isAsleep = useIsNew(`${key} ${shown?.seen}`) || isWorking
  const isWrong = typeof said === 'object'
  const unsaved = text.trim() !== ''
  const leaving = useBlocker({ shouldBlockFn: isAnotherPage, disabled: !unsaved, withResolver: true })

  // What was asked for goes on as soon as nothing is lost by it any more.
  useEffect(() => {
    if (leaving.status === 'blocked' && !unsaved) leaving.proceed()
  }, [leaving, unsaved])
  useEffect(() => {
    next.current?.current?.focus()
    next.current = undefined
  }, [shown, said])

  async function press(work: () => Promise<void>) {
    if (working.current || isAsleep) return
    working.current = true
    setSaid(undefined)
    await work()
    working.current = false
  }

  async function lookAtIt() {
    try {
      setShown(await look.mutateAsync(text))
    } catch (error) {
      backToWords(whyNot(error) ?? 'notShown')
    }
  }

  async function keepIt(seen?: string) {
    try {
      await keep.mutateAsync({ key, text, seen })
    } catch (error) {
      const why = whyNot(error)
      if (why === 'changed') {
        setSaid(why)
        await lookAtIt()
      } else if (why === undefined || why === 'beingSaved') {
        setSaid(why ?? (seen === undefined ? 'notCertain' : 'notCertainEmail'))
      } else {
        // The note of an earlier press is there, with other words. These are another one from now on.
        if (why === 'taken') setKey(crypto.randomUUID())
        backToWords(why)
      }
      return
    }
    setText('')
    setKey(crypto.randomUUID())
    setSaid(seen === undefined ? 'kept' : 'onItsWay')
    if (seen !== undefined) {
      setShown(undefined)
      next.current = line
    }
  }

  function backToWords(why?: Said) {
    setShown(undefined)
    setSaid(why)
    next.current = field
  }

  const button = (words: string, onPress: () => void, look: string) => (
    <button
      type="button"
      aria-disabled={isAsleep}
      onClick={onPress}
      className={`min-h-11 rounded border px-4 text-sm font-medium aria-disabled:opacity-60 ${look}`}
    >
      {words}
    </button>
  )
  const quiet = 'border-line hover:bg-page'

  const says = () => {
    if (isWorking) return t('Orders.working')
    if (said === undefined) return null
    if (typeof said === 'string') return t(`Notes.said.${said}`)
    if (said.wrong !== 'too-long') return t(`FieldCode.${said.wrong}`)
    const [count, most] = [text.trim().length, MOST_NOTE_SIGNS].map((signs) => piecesText(format, signs))
    return t('Notes.tooLong', { count: count!, most: most! })
  }
  const isGood = said === undefined || said === 'kept' || said === 'onItsWay' || isWorking

  return (
    <div aria-busy={isWorking} className="mt-2 text-sm">
      {shown ? (
        <NoteEmail shown={shown} />
      ) : (
        <>
          {address === null ? (
            <p className="text-ink-soft">{t('Notes.noAddress')}</p>
          ) : (
            <fieldset>
              <legend className="font-medium">{t('Notes.who')}</legend>
              <Choice isChosen={!isForCustomer} onChoose={() => choose(false)} about={t('Notes.staffAbout')}>
                {t('Notes.staff')}
              </Choice>
              <Choice isChosen={isForCustomer} onChoose={() => choose(true)} about={t('Notes.customerAbout')}>
                {t('Notes.customer')}
              </Choice>
            </fieldset>
          )}
          <label htmlFor="note" className="mt-3 block font-medium">
            {t(isForCustomer ? 'Notes.message' : 'Notes.note')}
          </label>
          <textarea
            ref={field}
            id="note"
            dir="auto"
            rows={4}
            autoComplete="off"
            value={text}
            readOnly={isWorking}
            aria-invalid={isWrong}
            aria-describedby={isWrong ? 'note-said' : undefined}
            onChange={({ target }) => {
              setText(target.value)
              setSaid(undefined)
            }}
            className="mt-1 w-full rounded border border-line bg-panel px-3 py-2 text-base aria-invalid:border-problem"
          />
        </>
      )}
      <p
        ref={line}
        id="note-said"
        role="status"
        tabIndex={-1}
        className={`mt-2 empty:hidden ${isGood ? 'text-ink-soft' : 'text-problem'}`}
      >
        {says()}
      </p>
      <div className="mt-3 flex flex-wrap gap-2">
        {shown ? (
          <>
            {button(t('Notes.send'), () => void press(() => keepIt(shown.seen)), 'border-ink bg-ink text-panel')}
            {/* An e-mail that perhaps goes out stays said, until the words are other ones. */}
            {button(
              t('Notes.back'),
              () => !isAsleep && backToWords(said === 'notCertainEmail' ? said : undefined),
              quiet,
            )}
          </>
        ) : isForCustomer ? (
          button(t('Notes.look'), () => void press(lookAtIt), quiet)
        ) : (
          button(t('Notes.keep'), () => void press(() => keepIt()), quiet)
        )}
      </div>
      {/* One that is on its way answers first. Once it is kept, nothing is lost and there is nothing to ask. */}
      {leaving.status === 'blocked' && unsaved && !keep.isPending && (
        <LeaveQuestion question={t('Notes.leaving')} onStay={leaving.reset} onLeave={leaving.proceed} />
      )}
    </div>
  )

  function choose(forCustomer: boolean) {
    if (isWorking) return
    setIsChosen(forCustomer)
    setSaid(undefined)
  }
}

/** Nothing: nobody knows what became of it. */
function whyNot(error: unknown): Said | undefined {
  if (hasNoAddress(error)) return 'addressGone'
  if (isBeingSaved(error)) return 'beingSaved'
  const [wrong] = wrongFields(error)
  if (wrong?.field === '/seen') return 'changed'
  if (wrong?.field === '/key') return 'taken'
  return wrong && { wrong: wrong.code }
}

interface ChoiceProps {
  isChosen: boolean
  onChoose: () => void
  /** What it means for the customer. */
  about: string
  children: ReactNode
}

const Choice = ({ isChosen, onChoose, about, children }: ChoiceProps) => (
  <label className="flex min-h-11 items-center gap-3 py-1 hover:bg-page">
    <input type="radio" name="note-for" checked={isChosen} onChange={onChoose} className="size-5 shrink-0 accent-ink" />
    <span>
      <span className="block">{children}</span> <span className="block text-ink-soft">{about}</span>
    </span>
  </label>
)
