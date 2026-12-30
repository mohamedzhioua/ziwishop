import type { ShopFrame } from '@ziwishop/api-client'
import { useTranslations } from 'next-intl'

import { MenuGroup } from './menu-group'
import { MenuLink } from './menu-link'
import { textsOf } from './texts-of'

/**
 * New, then the categories at the top. One with smaller ones opens and shows them, and any other is a link. The API leaves
 * out what leads to no product.
 */
export function SiteMenu({ frame }: { frame: ShopFrame }) {
  const { hasNew, categories } = frame.menu
  const t = useTranslations()
  const said = textsOf(frame)
  if (!hasNew && categories.length === 0) return null

  return (
    // On a phone one row under the logo, which is swiped when it is too long. The space above and below is for the mark that
    // shows where the keyboard is: a row that can be swiped cuts off what stands out of it.
    <nav
      aria-label={t('Header.menu')}
      className="col-span-full row-start-2 -mx-gutter -my-1.5 scroll-px-gutter overflow-x-auto px-gutter py-1.5 lg:col-span-1 lg:col-start-1 lg:row-start-1 lg:mx-0 lg:overflow-x-visible lg:px-0"
    >
      <ul className="flex gap-x-6 whitespace-nowrap lg:flex-wrap">
        {hasNew && (
          <li>
            <MenuLink>{t('New.title')}</MenuLink>
          </li>
        )}
        {categories.map(({ address, name, below }, at) => {
          const path = `/menu/categories/${at}`
          const named = said(`${path}/name`, name)
          return (
            <li key={address}>
              {below.length === 0 ? (
                <MenuLink address={address}>{named}</MenuLink>
              ) : (
                <MenuGroup name={named}>
                  <li>
                    <MenuLink address={address}>
                      {t('Header.all')} <span className="sr-only">– {named}</span>
                    </MenuLink>
                  </li>
                  {below.map(({ address, name }, place) => (
                    <li key={address}>
                      <MenuLink address={address}>{said(`${path}/below/${place}/name`, name)}</MenuLink>
                    </li>
                  ))}
                </MenuGroup>
              )}
            </li>
          )
        })}
      </ul>
    </nav>
  )
}
