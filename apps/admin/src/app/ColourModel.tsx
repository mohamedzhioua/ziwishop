import type { FieldCode, Size } from '@ziwishop/api-client'
import { useTranslations } from 'use-intl'
import { NumberField } from './NumberField'
import type { SentModel } from './productQuery'
import { SelectField } from './SelectField'

interface Props {
  /** Every id in here begins with it. */
  id: string
  /** The list that all products share, in its order. */
  sizes: Size[]
  /** Null: nobody has said who wears this colour. */
  model: SentModel | null
  /** The same, as the last save sent it. */
  sent?: SentModel | null
  /** What was wrong in it at a path such as `/height`. */
  reason: (path: string) => FieldCode | undefined
  onChange: (model: SentModel | null) => void
}

const nobody: SentModel = { height: null, sizeId: null }

/** Who wears this colour in its pictures: how tall, and in which size. Both, or none of the two. */
export function ColourModel({ id, sizes, model, sent, reason, onChange }: Props) {
  const t = useTranslations()
  const { height, typed, sizeId } = model ?? nobody
  // A reason belongs to the value that was sent, and goes away when that one is changed.
  const wrongHeight = sent?.height === height && sent.typed === typed ? reason('/height') : undefined
  const wrongSize = sent?.sizeId === sizeId ? reason('/sizeId') : undefined

  function change(changed: Partial<SentModel>) {
    const next = { ...nobody, ...model, ...changed }
    onChange(next.height === null && next.typed === undefined && next.sizeId === null ? null : next)
  }

  return (
    <fieldset className="mt-4 min-w-0">
      <legend className="text-sm">{t('Model.title')}</legend>
      <div className="mt-1 grid grid-cols-2 gap-3 md:max-w-sm">
        <NumberField
          id={`${id}-height`}
          label={t('Model.height')}
          value={height}
          typed={typed}
          reason={
            wrongHeight && t(wrongHeight === 'missing' && !typed?.trim() ? 'FieldCode.missing' : 'Model.notAHeight')
          }
          onChange={(height, typed) => change({ height, typed })}
        />
        <SelectField
          id={`${id}-size`}
          label={t('Model.size')}
          value={sizeId ?? ''}
          nothing="–"
          options={sizes.map(({ id, name }) => ({ value: id, label: name }))}
          reason={wrongSize && t(`FieldCode.${wrongSize}`)}
          onChange={(sizeId) => change({ sizeId: sizeId || null })}
        />
      </div>
    </fieldset>
  )
}
