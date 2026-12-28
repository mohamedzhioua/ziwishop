import type { AdminProduct } from '@ziwishop/api-client'
import { useTranslations } from 'use-intl'

interface Props {
  state: AdminProduct['state']
  colours: Pick<AdminProduct['colours'][number], 'missing'>[]
}

const colourOf = { 'not-shown': 'text-waiting', 'in-shop': 'text-ok', hidden: 'text-ink-soft' }

/** The word that holds for a product (GLOSSARY.md). One in the shop of which buyers can see nothing says that too. */
export function ProductState({ state, colours }: Props) {
  const t = useTranslations('ProductState')
  const showsNothing = state === 'in-shop' && colours.every(({ missing }) => missing.length > 0)

  return (
    <p className={`font-normal ${showsNothing ? 'text-waiting' : colourOf[state]}`}>
      {t(state)}
      {showsNothing && <span className="block">{t('nothingToShow')}</span>}
    </p>
  )
}
