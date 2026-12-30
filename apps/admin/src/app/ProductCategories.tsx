import { Link } from '@tanstack/react-router'
import type { Category, CategoryList } from '@ziwishop/api-client'
import { useTranslations } from 'use-intl'
import { pathTo } from './categoryPaths'
import { CategoryPath } from './CategoryPath'
import type { FormFields } from './Form'
import { Name } from './Name'
import type { SentProduct } from './productQuery'
import { Tick } from './Tick'
import { ticksOf } from './ticks'

/** The categories that a product is in, ticked in the tree of the shop. Each stands there with those above it. */
export function ProductCategories(props: FormFields<SentProduct> & { list: CategoryList }) {
  const { list } = props
  const t = useTranslations('Categories')
  const { chosen, offered, gone, tick } = ticksOf('categories', props, list.categories)
  const pathOf = (category?: Category) => category && <CategoryPath category={category} list={list} />
  const box = (category: Category) => (
    <Tick key={category.id} id={category.id} isTicked={chosen.includes(category.id)} onTick={tick}>
      {pathOf(category)}
    </Tick>
  )

  return (
    <fieldset id="categories" tabIndex={-1} className="mt-8 min-w-0">
      <legend className="font-semibold">{t('title')}</legend>
      <p className="mt-1 text-ink-soft">{t(list.categories.length === 0 ? 'empty' : 'choose')}</p>
      {chosen.length === 0 && <p className="mt-2">{t('none')}</p>}
      <ul className="mt-2 list-disc space-y-1 ps-5">
        {offered
          .filter(({ id }) => chosen.includes(id))
          .map((one) => (
            <li key={one.id}>{pathOf(one)}</li>
          ))}
      </ul>
      {gone.map((id) => (
        <Tick key={id} id={id} isTicked onTick={tick} reason={t('gone')}>
          {pathOf(list.categories.find((one) => one.id === id)) ?? t('category')}
        </Tick>
      ))}
      {offered.length > 0 && (
        <div className="mt-3 divide-y divide-line rounded border border-line">
          {offered
            .filter(({ parentId }) => parentId === null)
            .map((person) => {
              const branch = offered.filter((one) => pathTo(one, list.categories)[0] === person)
              if (branch.length === 1) return box(person)
              return (
                <details key={person.id} className="open:pb-2">
                  <summary className="px-3 py-2.5 hover:bg-panel">
                    <Name texts={person.texts} mainLanguage={list.mainLanguage} />
                  </summary>
                  {branch.map(box)}
                </details>
              )
            })}
        </div>
      )}
      {/* A new tab: what was typed here stays. Whoever comes back sees the new category at once. */}
      <Link
        to="/content/categories"
        target="_blank"
        className="inline-flex min-h-11 items-center text-sm underline underline-offset-4"
      >
        {t('list')}
      </Link>
    </fieldset>
  )
}
