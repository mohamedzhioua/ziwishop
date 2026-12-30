import { Link } from '@tanstack/react-router'
import type { CollectionList } from '@ziwishop/api-client'
import { useTranslations } from 'use-intl'
import type { FormFields } from './Form'
import { Name } from './Name'
import type { SentProduct } from './productQuery'
import { Tick } from './Tick'
import { ticksOf } from './ticks'

/** The collections that a product is in, ticked in the list of the shop. */
export function ProductCollections(props: FormFields<SentProduct> & { list: CollectionList }) {
  const { collections, mainLanguage } = props.list
  const t = useTranslations('Collections')
  const { chosen, offered, gone, tick } = ticksOf('collections', props, collections)
  const nameOf = (id: string) => {
    const collection = collections.find((one) => one.id === id)
    return collection ? <Name texts={collection.texts} mainLanguage={mainLanguage} /> : t('collection')
  }

  return (
    <fieldset id="collections" tabIndex={-1} className="mt-8 min-w-0">
      <legend className="font-semibold">{t('title')}</legend>
      <p className="mt-1 text-ink-soft">{t(collections.length === 0 ? 'empty' : 'choose')}</p>
      {gone.map((id) => (
        <Tick key={id} id={id} isTicked onTick={tick} reason={t('gone')}>
          {nameOf(id)}
        </Tick>
      ))}
      {offered.length > 0 && (
        <div className="mt-3 divide-y divide-line rounded border border-line">
          {offered.map(({ id }) => (
            <Tick key={id} id={id} isTicked={chosen.includes(id)} onTick={tick}>
              {nameOf(id)}
            </Tick>
          ))}
        </div>
      )}
      {/* A new tab: what was typed here stays. Whoever comes back sees the new collection at once. */}
      <Link
        to="/content/collections"
        target="_blank"
        className="inline-flex min-h-11 items-center text-sm underline underline-offset-4"
      >
        {t('list')}
      </Link>
    </fieldset>
  )
}
