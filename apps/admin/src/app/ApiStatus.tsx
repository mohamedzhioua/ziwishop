import { useQuery } from '@tanstack/react-query'
import { healthLive } from '@ziwishop/api-client'
import { useTranslations } from 'use-intl'
import { api } from '../lib/api'

const ANSWER_WITHIN_MS = 5_000

export function ApiStatus() {
  const t = useTranslations('ApiStatus')
  const health = useQuery({
    queryKey: ['health', 'live'],
    queryFn: async ({ signal }) => {
      const { data } = await healthLive({
        client: api,
        signal: AbortSignal.any([signal, AbortSignal.timeout(ANSWER_WITHIN_MS)]),
        throwOnError: true,
      })
      return data
    },
    // Say at once what is true now; the person can try again.
    retry: false,
    // The API may run on this machine, so ask even when the browser is offline.
    networkMode: 'always',
  })

  return (
    <section aria-labelledby="api-status" className="mt-6 max-w-md rounded border border-line bg-panel p-4">
      <h2 id="api-status" className="text-sm font-semibold">
        {t('title')}
      </h2>
      <p role="status" className="mt-2">
        {health.isPending || (health.isError && health.isFetching) ? (
          <span className="text-ink-soft">{t('checking')}</span>
        ) : health.isError ? (
          <span className="text-problem">{t('notReachable')}</span>
        ) : (
          <span className="text-ok">{t('running', { version: health.data.version })}</span>
        )}
      </p>
      {health.isError && (
        <button
          type="button"
          onClick={() => void health.refetch()}
          className="mt-3 min-h-11 rounded border border-line px-4 text-sm font-medium hover:bg-page"
        >
          {t('tryAgain')}
        </button>
      )}
    </section>
  )
}
