import type { ShopFrame } from '@ziwishop/api-client'
import { useTranslations } from 'next-intl'

import { Link } from '@/i18n/navigation'

import { SiteMenu } from './site-menu'

export function SiteHeader({ frame }: { frame: ShopFrame | null }) {
  const t = useTranslations('Header')

  return (
    <header className="relative grid grid-cols-[1fr_auto] items-center gap-x-4 px-gutter py-2 text-small lg:grid-cols-[1fr_auto_1fr]">
      <Link href="/" className="justify-self-start py-2 font-logo text-logo lg:col-start-2">
        ZIWI
      </Link>
      {frame && <SiteMenu frame={frame} />}
      {/* Plain text until the search and the bag are built. */}
      <div className="flex justify-end gap-x-6 text-muted lg:col-start-3">
        <span>{t('search')}</span>
        <span>{t('bag', { count: 0 })}</span>
      </div>
    </header>
  )
}
