import type { UseQueryResult } from '@tanstack/react-query'
import type { Shop } from '@ziwishop/api-client'
import { useTranslations } from 'use-intl'
import { AllShops } from './AllShops'
import { TopBar } from './TopBar'

const way = 'flex min-h-11 w-fit items-center underline underline-offset-4'

interface Props {
  shops: UseQueryResult<Shop[]>
  /** The first word of the address, which is no shop, or of which nobody knows that yet. Without one: the list of all shops. */
  word?: string
}

/** What stands there as long as no shop is open: the list of all shops, or that there is none at this address. */
export function StartPage({ shops, word }: Props) {
  const t = useTranslations()
  const { data } = shops
  const isList = word === undefined

  return (
    <div className="flex min-h-dvh flex-col">
      <TopBar />
      <main className="min-w-0 flex-1 p-4 md:p-8">
        {(isList || data) && <h1 className="text-xl font-semibold">{t(isList ? 'Shops.title' : 'Page.notFound')}</h1>}
        <div role="status" className="mt-2 text-ink-soft">
          {shops.isPending ? (
            t('List.loading')
          ) : !data ? (
            <p className="text-problem">{t(isList ? 'List.failed' : 'Page.failed')}</p>
          ) : isList ? (
            data.length === 0 && t('Shops.none')
          ) : (
            t('Shops.unknown')
          )}
        </div>
        {/* Stays while it is asked again, so that the keyboard keeps its place. */}
        {shops.isFetched && !data && (
          <button
            type="button"
            onClick={() => void shops.refetch()}
            className="mt-3 min-h-11 rounded border border-line px-4 text-sm font-medium hover:bg-panel"
          >
            {t('List.tryAgain')}
          </button>
        )}
        {data && (isList ? <Ways shops={data} /> : <AllShops className={way} />)}
      </main>
    </div>
  )
}

/** Plain links: the page of a shop is loaded anew, and then nothing of another one is left in it. */
function Ways({ shops }: { shops: Shop[] }) {
  return (
    <ul className="mt-2">
      {shops.map(({ address }) => (
        <li key={address}>
          <a href={`/${address}`} className={way}>
            <bdi dir="ltr" className="wrap-anywhere">
              {address}
            </bdi>
          </a>
        </li>
      ))}
    </ul>
  )
}
