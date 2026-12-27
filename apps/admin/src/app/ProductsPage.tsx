import { useQuery } from '@tanstack/react-query'
import { Link } from '@tanstack/react-router'
import type { AdminProductList, ColourText, Language, ProductText } from '@ziwishop/api-client'
import { useFormatter, useLocale, useTranslations } from 'use-intl'
import { priceText } from '../lib/price'
import { wrongFields } from '../lib/wrongFields'
import { languages } from './languages'
import { Name } from './Name'
import { ProductState } from './ProductState'
import { productsQuery } from './productsQuery'

export function ProductsPage({ page }: { page: number }) {
  const t = useTranslations()
  const list = useQuery(productsQuery(page))
  const { data } = list
  // While the next page is on its way, `data` still holds the one before.
  const waits = list.isPending || list.isPlaceholderData
  // Stays true while it is asked again, so that the button stays and the keyboard keeps its place.
  const failed = list.isFetched && (waits || !data)
  const wrong = wrongFields(list.error)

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
      </div>
      <div role="status" className="mt-2 text-ink-soft">
        {waits ? (
          t('List.loading')
        ) : !data ? (
          <>
            <p className="text-problem">{t('List.failed')}</p>
            {wrong.map(({ field, code }) => (
              <p key={field}>
                <code dir="ltr">{field}</code> – {t(`FieldCode.${code}`)}
              </p>
            ))}
          </>
        ) : data.products.length === 0 ? (
          t('Products.empty')
        ) : (
          t('List.page', { page: data.page, pages: pagesOf(data) })
        )}
      </div>
      {failed && wrong.length === 0 && (
        <button
          type="button"
          onClick={() => void list.refetch()}
          className="mt-3 min-h-11 rounded border border-line px-4 text-sm font-medium hover:bg-panel"
        >
          {t('List.tryAgain')}
        </button>
      )}
      {data && data.products.length > 0 && (
        <div className="mt-4 max-w-3xl text-sm">
          <ProductTable list={data} />
          <PageLinks list={data} />
        </div>
      )}
    </>
  )
}

const link = 'flex min-h-11 items-center underline underline-offset-4'

const pagesOf = ({ total, size }: AdminProductList) => Math.ceil(total / size)

const cell = 'px-2 py-2 md:px-4'

function ProductTable({ list: { products, mainLanguage } }: { list: AdminProductList }) {
  const t = useTranslations('Products')
  const variantWords = useTranslations('Variants')
  const format = useFormatter()

  return (
    <div className="rounded border border-line bg-panel">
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
                variants.map(({ id, size, code, price, forSale }, at) => (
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
                      {price ? priceText(format, price) : <span className="text-waiting">{t('noPrice')}</span>}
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

/** The languages in which the name or the description of a product is missing. */
function MissingTexts({ texts }: { texts: ProductText[] }) {
  const t = useTranslations('Products')
  const missing = texts.filter(({ name, description }) => !name || !description)
  if (missing.length === 0) return null

  return (
    <p className="flex flex-wrap gap-x-2 pb-2 font-normal text-waiting">
      <span>{t('missingTexts')}</span>
      {missing.map(({ language }) => (
        <span key={language} lang={language}>
          {languages[language].name}
        </span>
      ))}
    </p>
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

function PageLinks({ list }: { list: AdminProductList }) {
  const t = useTranslations('List')

  return (
    <div className="mt-2 flex justify-between">
      {list.page > 1 && (
        <Link to="/products" search={{ page: list.page - 1 }} className={link}>
          {t('previous')}
        </Link>
      )}
      {list.page < pagesOf(list) && (
        <Link to="/products" search={{ page: list.page + 1 }} className={`${link} ms-auto`}>
          {t('next')}
        </Link>
      )}
    </div>
  )
}
