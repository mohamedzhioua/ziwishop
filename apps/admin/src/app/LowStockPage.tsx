import { useQuery } from '@tanstack/react-query'
import { Link } from '@tanstack/react-router'
import type { LowStockList } from '@ziwishop/api-client'
import { useFormatter, useTranslations } from 'use-intl'
import { piecesText } from '../lib/pieces'
import { BackLink } from './BackLink'
import { List } from './List'
import { lowStockQuery } from './lowStockQuery'
import { Name } from './Name'
import { Pieces } from './Pieces'

/** What has fewer free pieces than its low level. Each line leads to the place where its pieces are typed. */
export function LowStockPage({ page }: { page: number }) {
  const t = useTranslations()
  const list = useQuery(lowStockQuery(page))
  const { data } = list
  // "Nothing is low" is good news. Nobody may read it on a page after the last one.
  const empty = data?.total === 0 ? t('LowStock.none') : t('LowStock.empty')

  return (
    <>
      <BackLink to="/products" name={t('Menu.products')} />
      <h1 id="low-stock" className="text-xl font-semibold">
        {t('LowStock.title')}
      </h1>
      <p className="mt-2 max-w-2xl text-ink-soft">{t('LowStock.about')}</p>
      <List list={list} to="/products/low-stock" empty={data?.variants.length === 0 ? empty : undefined}>
        {(answer) => <LowStockTable list={answer} />}
      </List>
    </>
  )
}

const cell = 'px-2 py-2 md:px-4'

function LowStockTable({ list: { variants, mainLanguage } }: { list: LowStockList }) {
  const t = useTranslations()
  const format = useFormatter()

  return (
    <div className="rounded border border-line bg-panel">
      <table aria-labelledby="low-stock" className="w-full">
        <thead className="text-ink-soft">
          <tr>
            <th scope="col" className={`${cell} text-start font-medium`}>
              {t('LowStock.product')}
            </th>
            <th scope="col" className={`${cell} text-start font-medium`}>
              {t('Products.size')}
            </th>
            <th scope="col" className={`${cell} text-start font-medium`}>
              {t('Products.code')}
            </th>
            <th scope="col" className={`${cell} text-end font-medium`}>
              {t('Stock.pieces')}
            </th>
            <th scope="col" className={`${cell} text-end font-medium`}>
              {t('LowStock.lowLevel')}
            </th>
          </tr>
        </thead>
        <tbody className="align-baseline">
          {variants.map(({ productId, productTexts, colourTexts, size, code, ...line }) => (
            <tr key={line.variantId} className="border-t border-line">
              <th scope="row" className={`${cell} text-start font-normal`}>
                <Link
                  to="/products/$id"
                  params={{ id: productId }}
                  hash="stock"
                  className="flex min-h-11 items-center underline underline-offset-4"
                >
                  <Name texts={productTexts} mainLanguage={mainLanguage} />
                </Link>
                <Name texts={colourTexts} mainLanguage={mainLanguage} />
              </th>
              <td className={cell}>{size}</td>
              <td className={`${cell} wrap-anywhere`}>
                <span dir="ltr">{code}</span>
              </td>
              <td className={`${cell} text-end tabular-nums`}>
                <Pieces {...line} />
              </td>
              <td className={`${cell} text-end tabular-nums`}>{piecesText(format, line.lowLevel)}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  )
}
