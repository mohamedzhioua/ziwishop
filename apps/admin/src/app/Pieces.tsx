import type { StockLine } from '@ziwishop/api-client'
import { useFormatter, useTranslations } from 'use-intl'
import { piecesText } from '../lib/pieces'

/** How many pieces there are of a size and, when some are promised to buyers, how many of them. */
export function Pieces({ pieces, promised }: StockLine) {
  const t = useTranslations('Stock')
  const format = useFormatter()

  return (
    <>
      {piecesText(format, pieces)}
      {promised > 0 && (
        <span className="block text-xs whitespace-nowrap text-ink-soft">
          {t('promised', { pieces: piecesText(format, promised) })}
        </span>
      )}
    </>
  )
}
