import { getLocale, getTranslations } from 'next-intl/server'

import { readFrame } from '@/lib/api'

import { EmptyList } from './empty-list'

/** What a category, a collection or the bag shows when it has nothing: the way to New, or home when New is empty as well. */
export async function EmptyGroup({ text }: { text?: string }) {
  const t = await getTranslations()
  const says = text ?? t('List.empty')
  // The frame of the page has asked this already, and has said so when there is no answer.
  const frame = await readFrame(await getLocale()).catch(() => null)
  return frame?.menu.hasNew ? (
    <EmptyList text={says} href={{ pathname: '/new/[[...page]]', params: { page: [] } }} to={t('List.toNew')} />
  ) : (
    <EmptyList text={says} href="/" to={t('NotFound.home')} />
  )
}
