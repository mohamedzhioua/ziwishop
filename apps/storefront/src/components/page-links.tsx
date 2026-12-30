import { useTranslations } from 'next-intl'
import type { ComponentProps } from 'react'

import { Link } from '@/i18n/navigation'

interface Props {
  page: number
  last: number
  hrefOf: (page: number) => ComponentProps<typeof Link>['href']
}

/** The way to the other pages of a list: the one before, the next, the first, the last and those beside this one. */
export function PageLinks({ page, last, hrefOf }: Props) {
  const t = useTranslations('List')
  if (last === 1) return null
  const near = [1, page - 1, page, page + 1, last].filter((one) => one >= 1 && one <= last)
  const pages = [...new Set(near)]
  const place = 'inline-flex min-h-11 min-w-11 items-center justify-center'

  return (
    <nav aria-label={t('pages')} className="mt-10 grid grid-cols-[1fr_auto_1fr] items-center px-gutter">
      {page > 1 && (
        <Link href={hrefOf(page - 1)} className={`${place} justify-self-start hover:underline`}>
          {t('previous')}
        </Link>
      )}
      <ol className="col-start-2 flex items-center">
        {pages.map((one, at) => (
          <li key={one} className="flex items-center">
            {one - (pages[at - 1] ?? 0) > 1 && <span aria-hidden="true">…</span>}
            {one === page ? (
              <span aria-current="page" className={`${place} underline underline-offset-4`}>
                <span className="sr-only">{t('page', { page: one })}</span>
                <span aria-hidden="true">{one}</span>
              </span>
            ) : (
              <Link href={hrefOf(one)} aria-label={t('page', { page: one })} className={`${place} hover:underline`}>
                {one}
              </Link>
            )}
          </li>
        ))}
      </ol>
      {page < last && (
        <Link href={hrefOf(page + 1)} className={`${place} col-start-3 justify-self-end hover:underline`}>
          {t('next')}
        </Link>
      )}
    </nav>
  )
}
