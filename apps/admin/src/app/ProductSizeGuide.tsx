import { Link } from '@tanstack/react-router'
import type { SizeGuide, SizeGuideList } from '@ziwishop/api-client'
import { useLocale, useTranslations } from 'use-intl'
import type { FormFields } from './Form'
import type { SentProduct } from './productQuery'

/** The one size guide that a product names, or none. */
export function ProductSizeGuide(props: FormFields<SentProduct> & { list: SizeGuideList }) {
  const { values: product, change, sent, wrong, list } = props
  const { sizeGuideId } = product
  const t = useTranslations()
  const reader = useLocale()
  const nameIn = ({ texts }: SizeGuide, language: string) => texts.find((text) => text.language === language)?.name
  // A reason belongs to the value that was sent, and goes away when that one is changed.
  const isSent = sent?.sizeGuideId === sizeGuideId
  const code = isSent ? wrong.find(({ field }) => field === '/sizeGuideId')?.code : undefined
  const isListed = list.sizeGuides.some(({ id }) => id === sizeGuideId)

  return (
    <div className="mt-8">
      <label htmlFor="size-guide" className="block font-semibold">
        {t('SizeGuides.guide')}
      </label>
      <p id="size-guide-about" className="mt-1 text-ink-soft">
        {t('SizeGuides.choose')}
      </p>
      <select
        id="size-guide"
        value={sizeGuideId ?? ''}
        onChange={(event) => change({ ...product, sizeGuideId: event.target.value || null })}
        aria-invalid={code !== undefined}
        aria-describedby={`size-guide-about${code ? ' size-guide-wrong' : ''}`}
        className="mt-2 min-h-11 w-full rounded border border-line bg-panel px-3 aria-invalid:border-problem"
      >
        <option value="">{t('SizeGuides.none')}</option>
        {/* Somebody has just made it, and the list on this page is older. */}
        {sizeGuideId && !isListed && <option value={sizeGuideId}>{t('SizeGuides.guide')}</option>}
        {list.sizeGuides.map((guide) => (
          <option key={guide.id} value={guide.id}>
            {nameIn(guide, reader) ?? nameIn(guide, list.mainLanguage)}
          </option>
        ))}
      </select>
      {code && (
        <p id="size-guide-wrong" className="mt-1.5 text-sm text-problem">
          {t(`FieldCode.${code}`)}
        </p>
      )}
      {/* A new tab: what was typed here stays. Whoever comes back sees the new guide at once. */}
      <Link
        to="/content/size-guides"
        target="_blank"
        className="inline-flex min-h-11 items-center text-sm underline underline-offset-4"
      >
        {t('SizeGuides.list')}
      </Link>
    </div>
  )
}
