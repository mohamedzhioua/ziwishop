import type { Category, CategoryList } from '@ziwishop/api-client'
import { Fragment } from 'react'
import { pathTo } from './categoryPaths'
import { Name } from './Name'

/** A category with those above it, such as "Women › Dresses". */
export function CategoryPath({ category, list }: { category: Category; list: CategoryList }) {
  const { categories, mainLanguage } = list

  return (
    <span className="wrap-anywhere">
      {pathTo(category, categories)
        .slice(0, -1)
        .map(({ id, texts }) => (
          <Fragment key={id}>
            <span className="text-ink-soft">
              <Name texts={texts} mainLanguage={mainLanguage} /> ›
            </span>{' '}
          </Fragment>
        ))}
      <span>
        <Name texts={category.texts} mainLanguage={mainLanguage} />
      </span>
    </span>
  )
}
