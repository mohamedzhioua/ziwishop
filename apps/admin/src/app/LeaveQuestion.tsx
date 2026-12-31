import { useEffect, useId, useRef } from 'react'
import { useTranslations } from 'use-intl'

interface Props {
  /** What is lost. Each part of a page asks for itself, in its own words. */
  asks?: 'question' | 'questionAction' | 'questionLevels' | 'questionPictures'
  /** The whole sentence, when none of these says what is lost. Alone it is about something on its way, not about typed work. */
  question?: string
  onStay: () => void
  onLeave: () => void
}

/** Asks before typed work, or a picture on its way, is lost. To stay is the safe answer: it gets the keyboard, and Escape means it too. */
export function LeaveQuestion({ asks, question, onStay, onLeave }: Props) {
  const t = useTranslations('Form')
  const sentence = useId()
  const dialog = useRef<HTMLDialogElement>(null)
  const button = 'min-h-11 grow rounded border px-4 text-sm font-medium'

  // Opened in this way it stands in front of everything, and the page behind it cannot be used. Each time somebody is held
  // back `onStay` is another one. So it opens again when that comes at once after an answer.
  useEffect(() => {
    if (!dialog.current?.open) dialog.current?.showModal()
  }, [onStay])

  return (
    <dialog
      ref={dialog}
      role="alertdialog"
      aria-labelledby={sentence}
      // Both buttons close it, because then the browser gives the keyboard back to where it was.
      onClose={(event) => (event.currentTarget.returnValue === 'leave' ? onLeave() : onStay())}
      className="m-auto max-w-[min(26rem,100%-2rem)] rounded border border-line bg-panel p-4 text-ink backdrop:bg-ink/40 md:p-6"
    >
      <p id={sentence} className="text-balance">
        {question ?? t(asks ?? 'question')}
      </p>
      <div className="mt-4 flex flex-wrap gap-3">
        <button
          type="button"
          onClick={() => dialog.current?.close()}
          className={`${button} border-ink bg-ink text-panel`}
        >
          {t('stay')}
        </button>
        <button
          type="button"
          onClick={() => dialog.current?.close('leave')}
          className={`${button} border-line hover:bg-page`}
        >
          {t(asks === undefined || asks === 'questionPictures' ? 'leaveNow' : 'leave')}
        </button>
      </div>
    </dialog>
  )
}
