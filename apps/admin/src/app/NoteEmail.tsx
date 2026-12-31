import type { NoteLook } from '@ziwishop/api-client'
import { useEffect, useRef } from 'react'
import { useTranslations } from 'use-intl'

/**
 * The e-mail of a note, as it will go out. It stands in a frame that lets it do nothing: no script, no form, no way out. A link in
 * it would take the place of the e-mail while the button to send stands below, so each asks for a new window, which the frame refuses.
 */
export function NoteEmail({ shown: { to, subject, html } }: { shown: NoteLook }) {
  const t = useTranslations('Notes')
  const title = useRef<HTMLParagraphElement>(null)
  // The button that led here is gone.
  useEffect(() => title.current?.focus(), [])

  return (
    <>
      <p ref={title} tabIndex={-1} className="font-medium">
        {t('lookTitle')}
      </p>
      <dl className="mt-2 grid grid-cols-[auto_1fr] gap-x-3 gap-y-1 wrap-anywhere">
        <dt className="text-ink-soft">{t('to')}</dt>
        <dd>
          <bdi>{to}</bdi>
        </dd>
        <dt className="text-ink-soft">{t('subject')}</dt>
        <dd>
          <bdi>{subject}</bdi>
        </dd>
      </dl>
      <iframe
        title={t('frame')}
        sandbox=""
        srcDoc={html.replace('<head>', '<head><base target="_blank" />')}
        className="mt-3 h-96 w-full rounded border border-line"
      />
      <p className="mt-2 text-ink-soft">{t('links')}</p>
    </>
  )
}
