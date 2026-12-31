import type { CancelReason } from '@ziwishop/api-client'
import { useEffect, useId, useRef, useState } from 'react'
import { useTranslations } from 'use-intl'

/** The closed list of the API: a typed text could say something about a person. */
const reasons = ['not-confirmed', 'buyer-asked', 'no-piece', 'other'] as const satisfies CancelReason[]

interface Props {
  /** How many orders would be cancelled. */
  count: number
  /** Without a reason they are kept. */
  onClose: (reason?: CancelReason) => void
}

/** Asks before orders are cancelled, because nobody can take that back, and why. Escape keeps them. */
export function CancelQuestion({ count, onClose }: Props) {
  const t = useTranslations('Orders')
  const id = useId()
  const dialog = useRef<HTMLDialogElement>(null)
  const [reason, setReason] = useState<CancelReason>()
  const [isMissing, setIsMissing] = useState(false)
  const button = 'min-h-11 grow rounded border px-4 text-sm font-medium'

  useEffect(() => {
    if (!dialog.current?.open) dialog.current?.showModal()
  }, [])

  return (
    <dialog
      ref={dialog}
      role="alertdialog"
      aria-labelledby={`${id}-question`}
      aria-describedby={`${id}-about`}
      // Every way out closes it, because then the browser gives the keyboard back to where it was.
      onClose={(event) => onClose(event.currentTarget.returnValue === 'cancel' ? reason : undefined)}
      className="m-auto w-[min(28rem,100%-2rem)] rounded border border-line bg-panel p-4 text-ink backdrop:bg-ink/40 md:p-6"
    >
      <p id={`${id}-question`} className="font-semibold">
        {t('question', { count })}
      </p>
      <p id={`${id}-about`} className="mt-1 text-sm text-ink-soft">
        {t('questionAbout')}
      </p>
      <fieldset aria-describedby={isMissing ? `${id}-missing` : undefined} className="mt-3">
        <legend className="text-sm font-medium">{t('reason')}</legend>
        {reasons.map((one) => (
          <label key={one} className="flex min-h-11 items-center gap-2 hover:bg-page">
            <input
              type="radio"
              name="reason"
              checked={reason === one}
              onChange={() => {
                setReason(one)
                setIsMissing(false)
              }}
              className="size-5 shrink-0 accent-ink"
            />
            {t(`reasons.${one}`)}
          </label>
        ))}
      </fieldset>
      <p id={`${id}-missing`} role="status" className="text-sm text-problem">
        {isMissing && t('noReason')}
      </p>
      <div className="mt-4 flex flex-wrap gap-3">
        <button
          type="button"
          onClick={() => dialog.current?.close()}
          className={`${button} border-ink bg-ink text-panel`}
        >
          {t('keep', { count })}
        </button>
        <button
          type="button"
          onClick={() => (reason ? dialog.current?.close('cancel') : setIsMissing(true))}
          className={`${button} border-line hover:bg-page`}
        >
          {t('act.cancel', { count })}
        </button>
      </div>
    </dialog>
  )
}
