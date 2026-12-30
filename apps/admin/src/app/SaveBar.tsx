import type { UseMutationResult } from '@tanstack/react-query'
import { useEffect, useRef } from 'react'
import { useTranslations } from 'use-intl'
import type { FormWords } from './Form'
import { isBeingSaved, wrongFields } from '../lib/wrongFields'

interface Props {
  save: Pick<UseMutationResult, 'status' | 'error'>
  /** Whether somebody typed something that is not saved yet. Only then are there buttons. */
  typed: boolean
  /** Whether the API does not know it yet. One that is sent twice would be there twice. */
  isNew?: boolean
  /** Whether it says what happened. Then it goes on after a value has changed: only that one has to be looked at again. */
  isAction?: boolean
  /** Whether what the API holds now is on its way, or did not come. What was typed is still there. */
  opening?: 'asked' | 'failed'
  words?: FormWords
  /** Throws away what was typed and opens what the API holds now. */
  onDiscard: () => void
}

/** Why a field is wrong. That is the last of the texts that describe it. */
const reasonOf = (field: Element) =>
  document.getElementById(field.getAttribute('aria-describedby')?.split(' ').at(-1) ?? '')?.textContent ?? ''

/** The end of every form: one line that says how the save went, and the buttons. It stays in sight on a long page. */
export function SaveBar({ save: { status, error }, typed, isNew, isAction, opening, words, onDiscard }: Props) {
  const t = useTranslations('Form')
  const list = useTranslations('List')
  const line = useRef<HTMLParagraphElement>(null)
  const reason = useRef<HTMLSpanElement>(null)
  const wrong = wrongFields(error)
  // The pictures of now stand on the page already, together with what was typed. So that can be saved again.
  const changed = !isAction && wrong.some(({ code, field }) => code === 'changed' && !field.endsWith('/pictures'))
  const notConfirmed = isNew ? 'notConfirmedNew' : isAction ? 'notConfirmedAction' : 'notConfirmed'
  const notKept = isBeingSaved(error) ? 'beingSaved' : notConfirmed

  // After an answer the keyboard goes to the first field that is wrong, and a screen reader reads it with its reason. When
  // the keyboard is there already nothing would be read, so the line says the reason too. When no field is wrong it stays
  // where it is. Only when it stood on a button that is gone now, it goes to the line.
  useEffect(() => {
    if (status === 'idle') return
    const first = line.current?.closest('form')?.querySelector<HTMLElement>('[aria-invalid="true"]')
    reason.current!.textContent = first && first === document.activeElement ? reasonOf(first) : ''
    if (first) first.focus()
    else if (document.activeElement === document.body) line.current?.focus()
  }, [status])
  // The buttons are gone while it waits.
  useEffect(() => {
    if (opening && document.activeElement === document.body) line.current?.focus()
  }, [opening])

  const isProblem = opening ? opening === 'failed' : status === 'error'
  /** How the save went. */
  const saved = () => {
    if (status === 'pending') return t('saving')
    if (status === 'success' && !typed) return t('saved')
    if (status !== 'error') return null
    if (changed) return words?.changed ?? t('changed')
    return t(wrong.length > 0 ? 'refused' : notKept)
  }

  return (
    <div className={`sticky bottom-0 mt-4 bg-page ${typed ? 'border-t border-line py-3' : ''}`}>
      <p ref={line} role="status" tabIndex={-1} className={isProblem ? 'text-problem' : 'text-ink-soft'}>
        {opening === 'asked' ? list('loading') : opening === 'failed' ? words?.notOpened : saved()}{' '}
        <span ref={reason} className="sr-only" />
      </p>
      {typed && status !== 'pending' && opening !== 'asked' && (
        <div className="mt-2 flex flex-wrap gap-3">
          {/* What has changed meanwhile would be refused again. */}
          {!changed && (
            <button type="submit" className="min-h-11 rounded bg-ink px-4 text-sm font-medium text-panel">
              {t('save')}
            </button>
          )}
          <button
            type="button"
            onClick={onDiscard}
            className="min-h-11 rounded border border-line px-4 text-sm font-medium hover:bg-panel"
          >
            {t(changed ? 'openNew' : 'discard')}
          </button>
        </div>
      )}
    </div>
  )
}
