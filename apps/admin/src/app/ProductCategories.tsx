import { Link } from '@tanstack/react-router'
import type { Category, CategoryList } from '@ziwishop/api-client'
import type { ReactNode } from 'react'
import { useTranslations } from 'use-intl'
import { pathTo } from './categoryPaths'
import { CategoryPath } from './CategoryPath'
import type { FormFields } from './Form'
import { Name } from './Name'
import type { SentProduct } from './productQuery'

/** The categories that a product is in, ticked in the tree of the shop. Each stands there with those above it. */
export function ProductCategories(props: FormFields<SentProduct> & { list: CategoryList }) {
  const { values: product, change, sent, wrong, list } = props
  const t = useTranslations('Categories')
  const chosen = product.categories
  // What a save did not find may still be in the tree that this page has.
  const wasRefused = (id: string) => wrong.some(({ field }) => field === `/categories/${sent?.categories.indexOf(id)}`)
  const offered = list.categories.filter(({ id }) => !wasRefused(id))
  const gone = chosen.filter((id) => !offered.some((one) => one.id === id))

  /** The ids stay in one order. So one that was unticked and ticked again is no change. */
  function tick(id: string) {
    const categories = chosen.includes(id) ? chosen.filter((one) => one !== id) : [...chosen, id].toSorted()
    // One that is gone leaves the page as well. The keyboard goes on in this part.
    change({ ...product, categories }, gone.includes(id) ? 'categories' : undefined)
  }

  const box = (id: string, name: ReactNode, isGone = false) => (
    <div key={id}>
      <label className="flex min-h-11 items-center gap-2 px-3 hover:bg-panel">
        <input
          type="checkbox"
          checked={chosen.includes(id)}
          onChange={() => tick(id)}
          aria-invalid={isGone}
          aria-describedby={isGone ? `category-${id}-gone` : undefined}
          className="size-5 shrink-0 accent-ink"
        />
        <span>{name}</span>
      </label>
      {isGone && (
        <p id={`category-${id}-gone`} className="px-3 text-sm text-problem">
          {t('gone')}
        </p>
      )}
    </div>
  )
  const pathOf = (category?: Category) => category && <CategoryPath category={category} list={list} />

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
      {gone.map((id) => box(id, pathOf(list.categories.find((one) => one.id === id)) ?? t('category'), true))}
      {offered.length > 0 && (
        <div className="mt-3 divide-y divide-line rounded border border-line">
          {offered
            .filter(({ parentId }) => parentId === null)
            .map((person) => {
              const branch = offered.filter((one) => pathTo(one, list.categories)[0] === person)
              if (branch.length === 1) return box(person.id, pathOf(person))
              return (
                <details key={person.id} className="open:pb-2">
                  <summary className="px-3 py-2.5 hover:bg-panel">
                    <Name texts={person.texts} mainLanguage={list.mainLanguage} />
                  </summary>
                  {branch.map((one) => box(one.id, pathOf(one)))}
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
