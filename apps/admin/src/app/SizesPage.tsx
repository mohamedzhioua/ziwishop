import { useQuery } from '@tanstack/react-query'
import { useTranslations } from 'use-intl'
import { Form, type FormFields } from './Form'
import { FormPage } from './FormPage'
import { SizeNames } from './SizeNames'
import { sizesQuery, sizesSave, type SentSizes } from './sizesQuery'
import { SortedRows } from './SortedRows'

export function SizesPage() {
  const t = useTranslations()
  const list = useQuery(sizesQuery)

  return (
    <FormPage
      title={t('Sizes.title')}
      about={t('Sizes.about')}
      asked={[list]}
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

  return (
    <SortedRows texts="Sizes" rows={sizes} newRow={() => ({ name: '' })} change={change}>
      {(size, at, buttons) => {
        // A reason belongs to the size that was sent. It goes with it to another place, and away when it is changed.
        const reason = (path: string) =>
          wrong.find(({ field }) => field === `/sizes/${sent?.indexOf(size)}${path}`)?.code
        const code = reason('/name')
        return (
          <div className="flex flex-wrap items-center gap-2">
            <label htmlFor={`size-${at}`} className="min-w-18 text-sm">
              {t('Sizes.size', { place: at + 1 })}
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
            {buttons}
            {code && (
              <p id={`size-${at}-wrong`} className="w-full ps-20 text-sm text-problem">
                {t(code === 'not-valid' ? 'Form.notAName' : `FieldCode.${code}`)}
              </p>
            )}
            {/* The key: when a size moves, the one that takes its place does not stand there open. */}
            <SizeNames
              key={size.id}
              id={`size-${at}`}
              place={at + 1}
              texts={size.texts}
              reason={(path) => reason(`/texts${path}`)}
              onChange={(texts) => change(sizes.with(at, { ...size, texts }))}
            />
          </div>
        )
      }}
    </SortedRows>
  )
}
