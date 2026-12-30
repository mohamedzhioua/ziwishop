import type { Metadata } from 'next'
import { getLocale, getTranslations } from 'next-intl/server'

import { EmptyList } from '@/components/empty-list'
import { PageLinks } from '@/components/page-links'
import { ProductList } from '@/components/product-list'
import { textsOf } from '@/components/texts-of'
import { readCollection } from '@/lib/api'
import { lastPage, pageIn } from '@/lib/list-pages'

// Kept for a minute, and made when it is first asked for: the build asks the API for nothing (docs/adr/0027).
export const revalidate = 60
export function generateStaticParams() {
  return []
}

type Props = PageProps<'/[locale]/collections/[address]/[[...page]]'>

async function read(params: Props['params']) {
  const { address, page } = await params
  return readCollection(address, pageIn(page), await getLocale())
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { name, page, total } = await read(params)
  const t = await getTranslations('List')
  return {
    title: page === 1 ? name : t('titleOfPage', { title: name, page }),
    // As for a category that has nothing to show.
    robots: total === 0 ? { index: false } : undefined,
  }
}

/** The products that staff put into one collection. */
export default async function CollectionPage({ params }: Props) {
  const collection = await read(params)
  const { address, name, page, total } = collection
  const t = await getTranslations()

  return (
    <div className="border-t border-line">
      <h1 className="px-gutter pt-4 text-h2">{textsOf(collection)('/name', name)}</h1>
      {total === 0 ? (
        <EmptyList
          text={t('List.empty')}
          href={{ pathname: '/new/[[...page]]', params: { page: [] } }}
          to={t('List.toNew')}
        />
      ) : (
        <ProductList list={collection} />
      )}
      <PageLinks
        page={page}
        last={lastPage(collection)}
        hrefOf={(page) => ({
          pathname: '/collections/[address]/[[...page]]',
          params: { address, page: page === 1 ? [] : [String(page)] },
        })}
      />
    </div>
  )
}
