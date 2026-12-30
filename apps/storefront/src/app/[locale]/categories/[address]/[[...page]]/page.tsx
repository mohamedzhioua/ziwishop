import type { Metadata } from 'next'
import { getLocale, getTranslations } from 'next-intl/server'

import { EmptyList } from '@/components/empty-list'
import { PageLinks } from '@/components/page-links'
import { ProductList } from '@/components/product-list'
import { textsOf } from '@/components/texts-of'
import { Link } from '@/i18n/navigation'
import { readCategory } from '@/lib/api'
import { lastPage, pageIn } from '@/lib/list-pages'

// Kept for a minute, and made when it is first asked for: the build asks the API for nothing (docs/adr/0027).
export const revalidate = 60
export function generateStaticParams() {
  return []
}

type Props = PageProps<'/[locale]/categories/[address]/[[...page]]'>

async function read(params: Props['params']) {
  const { address, page } = await params
  return readCategory(address, pageIn(page), await getLocale())
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { above, name, page, total } = await read(params)
  const t = await getTranslations('List')
  // "Dresses – Women": the dresses for girls have a title of their own.
  const title = [name, ...above.map(({ name }) => name).reverse()].join(' – ')
  return {
    title: page === 1 ? title : t('titleOfPage', { title, page }),
    // Search engines do not keep a page that has nothing to show. It is not in the list for them either.
    robots: total === 0 ? { index: false } : undefined,
  }
}

export default async function CategoryPage({ params }: Props) {
  const category = await read(params)
  const { above, address, below, name, page, total } = category
  const t = await getTranslations()
  const said = textsOf(category)
  const hrefOf = (address: string, page = 1) => ({
    pathname: '/categories/[address]/[[...page]]' as const,
    params: { address, page: page === 1 ? [] : [String(page)] },
  })

  return (
    <div className="border-t border-line">
      <div className="px-gutter pt-2">
        {above.length > 0 && (
          <nav aria-label={t('List.way')}>
            <ol className="flex flex-wrap items-center gap-x-2 text-small text-muted">
              {above.map(({ address, name }, at) => (
                <li key={address} className="flex items-center gap-x-2">
                  <Link href={hrefOf(address)} className="inline-flex min-h-11 items-center text-ink hover:underline">
                    {said(`/above/${at}/name`, name)}
                  </Link>
                  {/* This sign turns around by itself in Arabic. */}
                  <span aria-hidden="true">›</span>
                </li>
              ))}
              <li aria-current="page">{said('/name', name)}</li>
            </ol>
          </nav>
        )}
        <h1 className="mt-2 text-h2">{said('/name', name)}</h1>
      </div>
      {below.length > 0 && (
        <nav aria-label={t('List.groups')} className="overflow-x-auto py-1.5">
          <ul className="flex gap-x-6 px-gutter whitespace-nowrap">
            {below.map(({ address, name }, at) => (
              <li key={address}>
                <Link href={hrefOf(address)} className="inline-flex min-h-11 items-center hover:underline">
                  {said(`/below/${at}/name`, name)}
                </Link>
              </li>
            ))}
          </ul>
        </nav>
      )}
      {total === 0 ? (
        <EmptyList
          text={t('List.empty')}
          href={{ pathname: '/new/[[...page]]', params: { page: [] } }}
          to={t('List.toNew')}
        />
      ) : (
        <ProductList list={category} />
      )}
      <PageLinks page={page} last={lastPage(category)} hrefOf={(page) => hrefOf(address, page)} />
    </div>
  )
}
