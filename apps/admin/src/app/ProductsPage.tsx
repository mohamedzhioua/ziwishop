import { useQuery } from '@tanstack/react-query'
import { Link } from '@tanstack/react-router'
import type { AdminProductList, ColourText, Language } from '@ziwishop/api-client'
import { useFormatter, useLocale, useTranslations } from 'use-intl'
import { priceText } from '../lib/price'
import { List } from './List'
import { MissingTexts } from './MissingTexts'
import { Name } from './Name'
import { ProductsFile } from './ProductsFile'
import { ProductState } from './ProductState'
import { productsQuery } from './productsQuery'

export function ProductsPage({ page }: { page: number }) {
  const t = useTranslations()
  const list = useQuery(productsQuery(page))

  return (
    <>
      <div className="flex max-w-3xl flex-wrap items-center gap-x-6">
        <h1 id="products" className="me-auto text-xl font-semibold">
          {t('Menu.products')}
        </h1>
        <Link to="/products/new" className={link}>
          {t('Products.add')}
        </Link>
        <Link to="/products/sizes" className={link}>
          {t('Sizes.title')}
        </Link>
        <Link to="/products/low-stock" className={link}>
          {t('LowStock.title')}
        </Link>
        <Link to="/products/import" className={link}>
          {t('ProductsImport.title')}
        </Link>
      </div>
      <ProductsFile />
      <List list={list} to="/products" empty={list.data?.products.length === 0 ? t('Products.empty') : undefined}>
        {(answer) => <ProductTable list={answer} />}
      </List>
      {list.data?.total === 0 && (
        <>
          <p className="mt-4">{t('Products.first')}</p>
          <ol className="list-decimal ps-6">
            <li>
              <Link to="/products/sizes" className={step}>
                {t('Sizes.title')}
              </Link>
            </li>
            <li>
              <Link to="/content/categories" className={step}>
                {t('Categories.title')}
              </Link>
            </li>
            <li>
              <Link to="/content/size-guides" className={step}>
                {t('SizeGuides.title')}
              </Link>
            </li>
          </ol>
        </>
      )}
    </>
  )
}

const link = 'flex min-h-11 items-center underline underline-offset-4'

const step = 'inline-flex min-h-11 items-center underline underline-offset-4'

const cell = 'px-2 py-2 md:px-4'

function ProductTable({ list: { products, mainLanguage } }: { list: AdminProductList }) {
  const t = useTranslations('Products')
  const variantWords = useTranslations('Variants')
  const format = useFormatter()

  return (
    <div className="@container rounded border border-line bg-panel">
      <table aria-labelledby="products" className="w-full">
        <thead className="text-ink-soft">
          <tr>
            <th scope="col" className={`${cell} text-start font-medium`}>
              {t('colour')}
            </th>
            <th scope="col" className={`${cell} text-start font-medium`}>
              {t('size')}
            </th>
            <th scope="col" className={`${cell} text-start font-medium`}>
              {t('code')}
            </th>
            <th scope="col" className={`${cell} text-end font-medium`}>
              {t('price')}
            </th>
          </tr>
        </thead>
        {products.map(({ id, state, texts, colours }) => (
          <tbody key={id} className="align-top">
            <tr className="border-t border-line bg-page">
              <th scope="rowgroup" colSpan={4} className={`${cell} text-start font-semibold`}>
                {/* However long these texts are, the widths of the columns come from the rows below. */}
                <div className="flex flex-wrap items-center justify-end gap-x-4 text-end contain-inline-size">
                  <Link to="/products/$id" params={{ id }} className={`${link} me-auto text-start wrap-anywhere`}>
                    <Name texts={texts} mainLanguage={mainLanguage} />
                  </Link>
                  <ProductState state={state} colours={colours} />
                </div>
                <MissingTexts texts={texts} />
              </th>
            </tr>
            {colours.map(({ texts, variants }, place) =>
              variants.length === 0 ? (
                <tr key={place} className="border-t border-line">
                  <th scope="row" className={`${cell} text-start font-normal`}>
                    <ColourName texts={texts} mainLanguage={mainLanguage} />
                  </th>
                  <td colSpan={3} className={`${cell} text-waiting`}>
                    {t('noSizes')}
                  </td>
                </tr>
              ) : (
                variants.map(({ id, size, code, prices, forSale }, at) => (
                  <tr key={id} className="border-t border-line">
                    {at === 0 && (
                      <th scope="row" rowSpan={variants.length} className={`${cell} text-start font-normal`}>
                        <ColourName texts={texts} mainLanguage={mainLanguage} />
                      </th>
                    )}
                    <td className={cell}>{size}</td>
                    <td className={`${cell} wrap-anywhere`}>
                      <span dir="ltr">{code}</span>
                      {!forSale && <span className="block text-ink-soft">{variantWords('noLongerSold')}</span>}
                    </td>
                    <td className={`${cell} text-end whitespace-nowrap tabular-nums`}>
                      {prices.map(({ currency, amount }) => (
                        <span key={currency} className="block @2xl:inline-block @2xl:w-28">
                          {amount === null ? (
                            <span className="text-waiting">{t('noPrice', { currency })}</span>
                          ) : (
                            priceText(format, { amount, currency })
                          )}
                        </span>
                      ))}
                    </td>
                  </tr>
                ))
              ),
            )}
          </tbody>
        ))}
      </table>
    </div>
  )
}

function ColourName({ texts, mainLanguage }: { texts: ColourText[]; mainLanguage: Language }) {
  const t = useTranslations('Products')
  const reader = useLocale()
  const translated = texts.some(({ language, name }) => language === reader && name)

  return (
    <>
      <Name texts={texts} mainLanguage={mainLanguage} />
      {!translated && <span className="block text-waiting">{t('notTranslated')}</span>}
    </>
  )
}
