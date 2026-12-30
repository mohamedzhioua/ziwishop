import { getLocale, getTranslations } from 'next-intl/server'

import { readFrame } from '@/lib/api'

import { EmptyList } from './empty-list'

/** What a category or a collection shows when it has nothing: the way to New, or home when New is empty as well. */
export async function EmptyGroup() {
  const t = await getTranslations()
  // The frame of the page has asked this already, and has said so when there is no answer.
  const frame = await readFrame(await getLocale()).catch(() => null)
  return frame?.menu.hasNew ? (
    <EmptyList
      text={t('List.empty')}
      href={{ pathname: '/new/[[...page]]', params: { page: [] } }}
      to={t('List.toNew')}
    />
  ) : (
    <EmptyList text={t('List.empty')} href="/" to={t('NotFound.home')} />
  )
}
