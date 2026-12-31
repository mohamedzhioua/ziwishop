import type { Metadata } from 'next'
import { NextIntlClientProvider } from 'next-intl'
import { getMessages, getTranslations } from 'next-intl/server'

import { CheckoutView } from '@/components/checkout-view'

// Made at each visit, as the page of the bag is. Nothing of a bag or of a buyer is in here: the browser asks for it.
export const dynamic = 'force-dynamic'

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations('Checkout')
  return { title: t('title'), robots: { index: false } }
}

export default async function CheckoutPage() {
  const t = await getTranslations('Checkout')
  const { Bag, Checkout, DeliveryAndReturns, Ordered, Unavailable } = await getMessages()

  return (
    <div className="border-t border-line">
      <div className="mx-auto max-w-[36rem] px-gutter">
        <NextIntlClientProvider messages={{ Bag, Checkout, DeliveryAndReturns, Ordered, Unavailable }}>
          <CheckoutView />
        </NextIntlClientProvider>
        <noscript>
          <p className="pt-6 text-lead">{t('noScript')}</p>
        </noscript>
      </div>
    </div>
  )
}
