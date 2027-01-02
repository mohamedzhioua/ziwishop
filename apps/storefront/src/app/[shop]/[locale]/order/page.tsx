import type { Metadata } from 'next'
import { NextIntlClientProvider } from 'next-intl'
import { getMessages, getTranslations } from 'next-intl/server'

import { FollowView } from '@/components/follow-view'

// Made at each visit, as the page of the bag is. The browser asks for the order, so the server of the shop knows neither its
// number nor its e-mail address.
export const dynamic = 'force-dynamic'

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations('FollowOrder')
  return { title: t('title'), robots: { index: false } }
}

export default async function OrderPage() {
  const t = await getTranslations('FollowOrder')
  const { Bag, Checkout, DeliveryAndReturns, FollowOrder, Ordered } = await getMessages()

  return (
    <div className="border-t border-line">
      <div className="mx-auto max-w-[36rem] px-gutter">
        <NextIntlClientProvider messages={{ Bag, Checkout, DeliveryAndReturns, FollowOrder, Ordered }}>
          <FollowView />
        </NextIntlClientProvider>
        <noscript>
          <p className="pt-6 text-lead">{t('noScript')}</p>
        </noscript>
      </div>
    </div>
  )
}
