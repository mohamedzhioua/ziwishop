import type { ShopFrame } from '@ziwishop/api-client'
import { useTranslations } from 'next-intl'

import { Link } from '@/i18n/navigation'

import { BagNumber } from './bag-number'
import { Logo } from './logo'
import { SiteMenu } from './site-menu'

export function SiteHeader({ frame }: { frame: ShopFrame | null }) {
  const t = useTranslations('Header')

  return (
    <header className="relative grid grid-cols-[1fr_auto] items-center gap-x-4 px-gutter py-2 text-small lg:grid-cols-[1fr_auto_1fr]">
      <Link href="/" className="justify-self-start py-3 lg:col-start-2">
        <Logo />
      </Link>
      {frame && <SiteMenu frame={frame} />}
      <div className="flex items-center justify-end gap-x-6 lg:col-start-3">
        {/* Plain text until the search is built. */}
        <span className="text-muted">{t('search')}</span>
        <Link href="/bag" className="inline-flex min-h-11 items-center gap-x-0.5 underline-offset-4 hover:underline">
          {t('bag')} <BagNumber />
        </Link>
      </div>
    </header>
  )
}
