import { useMutation } from '@tanstack/react-query'
import type { ProductsImport, WrongField } from '@ziwishop/api-client'
import { useState, type ChangeEvent } from 'react'
import { useFormatter, useTranslations } from 'use-intl'
import { MOST_FILE_ROWS } from '../lib/api'
import { BackLink } from './BackLink'
import { NotImported, productsLook, productsSave } from './productsImportQuery'

/** Nobody reads more of them at once, and most have one cause. */
const MOST_FAULTS = 100

/** A name can be written in the other direction than the sentence around it. These two signs keep it apart. */
const isolated = (text: string) => `\u2068${text}\u2069`

/** Brings the file with products back in. The first press says what would change, the second one saves all of it or nothing. */
export function ProductsImportPage() {
  const t = useTranslations()
  const [file, setFile] = useState<File | null>(null)
  const look = useMutation(productsLook)
  const save = useMutation(productsSave)
  const isWorking = look.isPending || save.isPending
  const name = file ? isolated(file.name) : ''

  function check(chosen: File) {
    setFile(chosen)
    save.reset()
    look.mutate(chosen)
  }

  function choose({ target }: ChangeEvent<HTMLInputElement>) {
    const chosen = target.files?.[0]
    // The same file can be chosen again, once it is corrected.
    target.value = ''
    if (chosen) check(chosen)
  }

  const error = save.error ?? look.error
  const reason = error && (error instanceof NotImported ? error.reason : 'lost')
  const wrong = error instanceof NotImported ? error.wrong : (look.data?.wrong ?? [])
  const found = save.data ?? look.data
  const seen = !error && !save.data && wrong.length === 0 && look.data && changesSomething(look.data) && look.data.seen

  return (
    <>
      <BackLink to="/products" name={t('Menu.products')} />
      <h1 className="text-xl font-semibold">{t('ProductsImport.title')}</h1>
      <div className="max-w-2xl">
        <p className="mt-2 text-ink-soft">{t('ProductsImport.about')}</p>
        <ul className="mt-2 list-disc ps-5 text-sm text-ink-soft">
          <li>{t('ProductsImport.keepHead')}</li>
          <li>{t('ProductsImport.leftOut')}</li>
          <li>{t('ProductsImport.pieces')}</li>
        </ul>

        {/* As for pictures: the field of the browser lies over the whole box, because its own words are not in our languages. */}
        <div className="relative mt-4 rounded border border-dashed border-ink-soft p-4 text-center outline-offset-2 outline-ink hover:bg-panel has-focus-visible:outline-2">
          <p id="choose" className="font-medium">
            {t('ProductsImport.choose')}
          </p>
          <p id="kind" className="mt-1 text-sm text-ink-soft">
            {t('ProductsImport.kind')}
          </p>
          <input
            type="file"
            accept=".csv,text/csv"
            title={t('ProductsImport.choose')}
            aria-labelledby="choose"
            aria-describedby="kind"
            disabled={isWorking}
            onChange={choose}
            className="absolute inset-0 size-full cursor-pointer opacity-0 disabled:cursor-default"
          />
        </div>

        <div role="status" className="mt-4">
          {look.isPending && <p className="text-ink-soft">{t('ProductsImport.checking', { name })}</p>}
          {save.isPending && <p className="text-ink-soft">{t('ProductsImport.saving', { name })}</p>}
          {!isWorking && reason && reason !== 'faulty' && (
            <p className="text-problem">
              {save.error && (reason === 'lost' || reason === 'tooSlow')
                ? t('ProductsImport.lostSave', { name })
                : t(`ProductsImport.${reason}`, { name, most: MOST_FILE_ROWS })}
            </p>
          )}
          {!isWorking && wrong.length > 0 && (
            <p className="text-problem">{t('ProductsImport.faulty', { name, count: wrong.length })}</p>
          )}
          {!isWorking && !error && wrong.length === 0 && found && (
            <Changes name={name} found={found} isSaved={save.isSuccess} />
          )}
        </div>

        {!isWorking && <Faults wrong={wrong} />}
        {!isWorking && file && reason && ['changed', 'beingSaved', 'busy', 'tooSlow', 'lost'].includes(reason) && (
          <button
            type="button"
            onClick={() => check(file)}
            className="mt-3 min-h-11 rounded border border-line px-4 text-sm font-medium hover:bg-panel"
          >
            {t('ProductsImport.checkAgain')}
          </button>
        )}
        {file && seen && (
          <button
            type="button"
            aria-disabled={save.isPending}
            onClick={() => {
              if (!save.isPending) save.mutate({ file, seen })
            }}
            className="mt-3 min-h-11 rounded border border-ink bg-ink px-4 text-sm font-medium text-panel aria-disabled:opacity-60"
          >
            {t('ProductsImport.save')}
          </button>
        )}
      </div>
    </>
  )
}

const changesSomething = ({ newProducts, newVariants, changedProducts }: ProductsImport) =>
  newProducts + newVariants + changedProducts > 0

function Changes({ name, found, isSaved }: { name: string; found: ProductsImport; isSaved: boolean }) {
  const t = useTranslations('ProductsImport')
  const format = useFormatter()
  if (!changesSomething(found)) return <p>{t('nothing', { name })}</p>

  return (
    <>
      <p>{t(isSaved ? 'saved' : 'wouldChange', { name })}</p>
      <dl className="mt-2 grid grid-cols-[auto_1fr] gap-x-6 gap-y-1">
        {(['newProducts', 'newVariants', 'changedProducts', 'changedPrices'] as const).map((part) => (
          <div key={part} className="contents">
            <dt className="text-ink-soft">{t(part)}</dt>
            <dd className="tabular-nums">{format.number(found[part])}</dd>
          </div>
        ))}
      </dl>
      <p className="mt-2 text-sm text-ink-soft">{t('pricesCounted')}</p>
    </>
  )
}

function Faults({ wrong }: { wrong: WrongField[] }) {
  const t = useTranslations('ProductsImport')
  if (wrong.length === 0) return null

  return (
    <>
      <ul className="mt-2 text-sm">
        {wrong.slice(0, MOST_FAULTS).map((fault) => (
          <li key={fault.field} className="border-t border-line py-2 wrap-anywhere">
            <Fault {...fault} />
          </li>
        ))}
      </ul>
      {wrong.length > MOST_FAULTS && (
        <p className="border-t border-line pt-2 text-sm">{t('more', { count: wrong.length - MOST_FAULTS })}</p>
      )}
    </>
  )
}

/** Where a fault stands, as somebody finds it in the spreadsheet, and what is wrong there. */
function Fault({ field, code }: WrongField) {
  const t = useTranslations()
  // A JSON Pointer: `/4/price_GBP`, `/4`, or `/variants/COAT-S/price_GBP` for a variant that no row names.
  const [first, second, third] = field
    .split('/')
    .slice(1)
    .map((step) => step.replaceAll('~1', '/').replaceAll('~0', '~'))

  function where() {
    if (first === undefined) return null
    if (first === 'variants') {
      return t('ProductsImport.variant', { code: isolated(second ?? ''), column: isolated(third ?? '') })
    }
    if (second === undefined) return t('ProductsImport.row', { row: first })
    return t('ProductsImport.cell', { row: first, column: isolated(second) })
  }

  function why() {
    if (first !== undefined && second === undefined) {
      return t(code === 'too-long' ? 'ProductsImport.tooManyCells' : 'ProductsImport.brokenRow')
    }
    if (first === '1' && code === 'missing') return t('ProductsImport.noHead')
    if (first === '1' && code === 'unknown') return t('ProductsImport.unknownColumn')
    if (second === 'pieces' && code === 'changed') return t('ProductsImport.piecesChanged')
    return t(`FieldCode.${code}`)
  }

  return (
    <>
      <span className="block font-medium">{where()}</span>
      <span className="text-problem">{why()}</span>
    </>
  )
}
