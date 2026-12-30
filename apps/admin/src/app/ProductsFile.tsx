import { useMutation } from '@tanstack/react-query'
import { useLocale, useTranslations } from 'use-intl'
import { productsDownload } from './productsFileQuery'

/** The button that downloads all products as a file for a spreadsheet, and how that went. */
export function ProductsFile() {
  const t = useTranslations('ProductsFile')
  const reader = useLocale()
  const { mutate, status, data } = useMutation(productsDownload)

  return (
    <div className="mt-2 max-w-3xl">
      <button
        type="button"
        onClick={() => {
          if (status !== 'pending') mutate(reader)
        }}
        className="min-h-11 rounded border border-line px-4 text-sm font-medium hover:bg-panel"
      >
        {t('download')}
      </button>
      {/* Not a second `status`: that one belongs to the list. A screen reader reads this one out as well. */}
      <p
        aria-live="polite"
        className={`text-sm not-empty:mt-2 ${status === 'error' ? 'text-problem' : 'text-ink-soft'}`}
      >
        {status === 'pending' && t('working')}
        {status === 'success' && t('done', { file: data })}
        {status === 'error' && t('failed')}
      </p>
    </div>
  )
}
