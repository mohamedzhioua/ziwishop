import { useQuery } from '@tanstack/react-query'
import { useTranslations } from 'use-intl'
import { Form, type FormFields } from './Form'
import { FormPage } from './FormPage'
import { sizesQuery, sizesSave, type SentSizes } from './sizesQuery'

export function SizesPage() {
  const t = useTranslations()
  const list = useQuery(sizesQuery)

  return (
    <FormPage
      title={t('Sizes.title')}
      about={t('Sizes.about')}
      asked={list}
      queryKey={sizesQuery.queryKey}
      failed={t('List.failed')}
    >
      {(openAgain) =>
        list.data && (
          <Form stored={list.data.sizes} saving={sizesSave} onDiscard={openAgain} className="max-w-md">
            {(form) => <SizeRows {...form} />}
          </Form>
        )
      }
    </FormPage>
  )
}

function SizeRows({ values: sizes, change, sent, wrong }: FormFields<SentSizes>) {
  const t = useTranslations()

  function move(from: number, to: number) {
    const [size, other] = [sizes[from], sizes[to]]
    if (!size || !other) return
    change(sizes.with(from, other).with(to, size), `size-${to}-${to < from ? 'up' : 'down'}`)
  }

  return (
    <>
      <ol className="space-y-3">
        {sizes.map((size, at) => {
          const place = at + 1
          // A reason belongs to the size that was sent. It goes with it to another place, and away when it is changed.
          const code = wrong.find(({ field }) => field === `/sizes/${sent?.indexOf(size)}/name`)?.code
          const sign = 'size-11 rounded border border-line not-aria-disabled:hover:bg-panel aria-disabled:text-line'
          return (
            // The place is the key: a move changes what stands in two rows, and no row loses the keyboard.
            <li key={at} className="flex flex-wrap items-center gap-2">
              <label htmlFor={`size-${at}`} className="min-w-18 text-sm">
                {t('Sizes.size', { place })}
              </label>
              <input
                id={`size-${at}`}
                dir="auto"
                value={size.name}
                onChange={(event) => change(sizes.with(at, { ...size, name: event.target.value }))}
                autoFocus={!size.id}
                aria-invalid={code !== undefined}
                aria-describedby={code && `size-${at}-wrong`}
                className="min-h-11 min-w-0 flex-1 rounded border border-line bg-panel px-3 aria-invalid:border-problem"
              />
              <button
                id={`size-${at}-up`}
                type="button"
                aria-label={t('Sizes.up', { place })}
                aria-disabled={at === 0}
                onClick={() => move(at, at - 1)}
                className={sign}
              >
                ↑
              </button>
              <button
                id={`size-${at}-down`}
                type="button"
                aria-label={t('Sizes.down', { place })}
                aria-disabled={place === sizes.length}
                onClick={() => move(at, at + 1)}
                className={sign}
              >
                ↓
              </button>
              {!size.id && (
                <button
                  type="button"
                  aria-label={t('Sizes.remove', { place })}
                  onClick={() => change(sizes.toSpliced(at, 1), 'add-size')}
                  className={sign}
                >
                  ×
                </button>
              )}
              {code && (
                <p id={`size-${at}-wrong`} className="w-full ps-20 text-sm text-problem">
                  {t(`FieldCode.${code}`)}
                </p>
              )}
            </li>
          )
        })}
      </ol>
      <button
        id="add-size"
        type="button"
        onClick={() => change([...sizes, { name: '' }])}
        className="mt-3 min-h-11 rounded border border-line px-4 text-sm font-medium hover:bg-panel"
      >
        {t('Sizes.add')}
      </button>
    </>
  )
}
