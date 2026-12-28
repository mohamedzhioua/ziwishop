import type { ShopSizeGuide } from '@ziwishop/api-client'
import { getFormatter, getTranslations } from 'next-intl/server'
import type { ReactNode } from 'react'

import { centimetresText } from '@/lib/centimetres'

interface Props {
  guide: ShopSizeGuide
  /** A text of the product, marked with its language where it came in the main one. `path` says which text it is. */
  said: (path: string, text: string) => ReactNode
}

const cell = 'border-b border-line py-2.5 pe-5 text-start font-normal'

/** The measures of the garment, folded under one line. The browser itself opens it, so it needs no script. */
export async function SizeGuide({ guide: { name, measures, sizes }, said }: Props) {
  const t = await getTranslations('Product')
  const format = await getFormatter()

  return (
    <details className="group">
      <summary className="flex min-h-11 cursor-pointer list-none items-center justify-between gap-4 border-b border-line hover:text-accent [&::-webkit-details-marker]:hidden">
        {t('sizeGuide')}
        <span aria-hidden className="transition-transform group-open:rotate-45 motion-reduce:transition-none">
          +
        </span>
      </summary>
      <p className="mt-4 max-w-[60ch] text-small text-muted">{t('sizeGuideAbout')}</p>
      {/* A wide table moves sideways in here. `contain-inline-size` hides its width from the page, or its column would grow
          with it. With the keyboard on it, the arrows move it. */}
      <div
        role="group"
        tabIndex={0}
        aria-label={t('sizeGuide')}
        className="mt-3 overflow-x-auto pb-1 contain-inline-size"
      >
        <table className="w-full">
          <caption className="pb-1 text-start">{said('/sizeGuide/name', name)}</caption>
          <thead className="align-bottom text-small text-muted">
            <tr>
              <th scope="col" className={cell}>
                {t('size')}
              </th>
              {measures.map((measure, at) => (
                <th key={at} scope="col" className={cell}>
                  {said(`/sizeGuide/measures/${at}`, measure)}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {sizes.map(({ size, millimetres }) => (
              <tr key={size}>
                <th scope="row" className={cell}>
                  {size}
                </th>
                {millimetres.map((value, at) => (
                  <td key={at} className={`${cell} whitespace-nowrap`}>
                    {value === null ? (
                      <>
                        <span aria-hidden>–</span>
                        <span className="sr-only">{t('notMeasured')}</span>
                      </>
                    ) : (
                      centimetresText(format, value)
                    )}
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </details>
  )
}
