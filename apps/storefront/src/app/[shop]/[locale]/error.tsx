'use client'

import { useTranslations } from 'next-intl'
import { useTransition } from 'react'

/** For a page that cannot be made now, because the API does not answer. */
export default function Unavailable({ retry }: { retry: () => void }) {
  const t = useTranslations('Unavailable')
  const [trying, startTrying] = useTransition()

  return (
    <section className="grid justify-items-start gap-5 px-gutter pt-section">
      <title>{`${t('title')} | ZIWI`}</title>
      <h1 className="text-h1">{t('heading')}</h1>
      <p className="max-w-[60ch] text-lead text-muted">{t('text')}</p>
      <button
        type="button"
        onClick={() => startTrying(retry)}
        className="cursor-pointer bg-accent px-6 py-3 text-on-accent hover:underline"
      >
        {t('tryAgain')}
      </button>
      <p role="status" className="text-muted">
        {trying && t('trying')}
      </p>
    </section>
  )
}
