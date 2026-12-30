import type { Metadata } from 'next'
import { getLocale, getTranslations } from 'next-intl/server'

import { EmptyList } from '@/components/empty-list'
import { PageLinks } from '@/components/page-links'
import { ProductList } from '@/components/product-list'
import { readNew } from '@/lib/api'
import { lastPage, pageIn } from '@/lib/list-pages'

// Kept for a minute, and made when it is first asked for: the build asks the API for nothing (docs/adr/0027). Without the
// optional part for the page number no part of this address would change, and Next.js would make the page at the build.
export const revalidate = 60
export function generateStaticParams() {
  return []
}

type Props = PageProps<'/[locale]/new/[[...page]]'>

const read = async (params: Props['params']) => readNew(pageIn((await params).page), await getLocale())

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { page, total } = await read(params)
  const t = await getTranslations()
  const title = t('New.title')
  return {
    title: page === 1 ? title : t('List.titleOfPage', { title, page }),
    // As for a category that has nothing to show.
    robots: total === 0 ? { index: false } : undefined,
  }
}

/** What was first shown in the last 30 days. The API says what that is. */
export default async function NewPage({ params }: Props) {
  const list = await read(params)
  const t = await getTranslations()

  return (
    <div className="border-t border-line">
      <h1 className="px-gutter pt-4 text-h2">{t('New.title')}</h1>
      {list.total === 0 ? (
        <EmptyList text={t('New.empty')} href="/" to={t('NotFound.home')} />
      ) : (
        <ProductList list={list} />
      )}
      <PageLinks
        page={list.page}
        last={lastPage(list)}
        hrefOf={(page) => ({ pathname: '/new/[[...page]]', params: { page: page === 1 ? [] : [String(page)] } })}
      />
    </div>
  )
}
