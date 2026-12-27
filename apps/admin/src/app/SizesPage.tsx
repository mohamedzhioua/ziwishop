import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { Link } from '@tanstack/react-router'
import type { Size } from '@ziwishop/api-client'
import { useRef, useState, type SubmitEvent } from 'react'
import { useTranslations } from 'use-intl'
import { wrongFields } from '../lib/wrongFields'
import { SaveBar } from './SaveBar'
import { sizesQuery, sizesSave, type SentSizes } from './sizesQuery'

const button = 'min-h-11 rounded border border-line px-4 text-sm font-medium hover:bg-panel'

export function SizesPage() {
  const t = useTranslations()
  const queryClient = useQueryClient()
  const list = useQuery(sizesQuery)
  const title = useRef<HTMLHeadingElement>(null)
  const [opened, setOpened] = useState(1)

  /** A new form with what the API says now. The old one goes away with everything that was typed. */
  function openAgain() {
    setOpened(opened + 1)
    void queryClient.resetQueries({ queryKey: sizesQuery.queryKey })
    // The button that was pressed is gone too. The keyboard begins again at the title.
    title.current?.focus()
  }

  return (
    <>
      <Link to="/products" className="inline-flex min-h-11 items-center gap-2">
        <span aria-hidden className="rtl:-scale-x-100">
          ←
        </span>
        <span className="underline underline-offset-4">{t('Menu.products')}</span>
      </Link>
      <h1 ref={title} tabIndex={-1} className="text-xl font-semibold">
        {t('Sizes.title')}
      </h1>
      <p className="mt-2 text-ink-soft">{t('Sizes.about')}</p>
      <div role="status" className="mt-2 text-ink-soft">
        {list.isPending ? t('List.loading') : !list.data && <p className="text-problem">{t('List.failed')}</p>}
      </div>
      {/* Stays while it is asked again, so that the keyboard keeps its place. */}
      {list.isFetched && !list.data && (
        <button type="button" onClick={() => void list.refetch()} className={`mt-3 ${button}`}>
          {t('List.tryAgain')}
        </button>
      )}
      {list.data && <SizesForm key={opened} stored={list.data.sizes} onDiscard={openAgain} />}
    </>
  )
}

function SizesForm({ stored, onDiscard }: { stored: Size[]; onDiscard: () => void }) {
  const t = useTranslations()
  const queryClient = useQueryClient()
  const save = useMutation(sizesSave)
  // The whole list as somebody typed it. As long as nobody has, the form shows what the API says.
  const [typed, setTyped] = useState<SentSizes>()
  const sizes: SentSizes = typed ?? stored
  const wrong = wrongFields(save.error)

  /** Everything on the form changes through here. `next` gets the keyboard, when what was pressed moves or goes away. */
  function change(list: SentSizes, next?: string) {
    // Nothing changes while it is being saved: the answer takes its place.
    if (save.isPending) return
    setTyped(list)
    if (next) document.getElementById(next)?.focus()
  }

  function move(from: number, to: number) {
    const [size, other] = [sizes[from], sizes[to]]
    if (!size || !other) return
    change(sizes.with(from, other).with(to, size), `size-${to}-${to < from ? 'up' : 'down'}`)
  }

  function send(event: SubmitEvent) {
    event.preventDefault()
    if (!typed || save.isPending) return
    save.mutate(typed, {
      onSuccess: (kept) => {
        // An answer from before the save may still be on its way, with the old list.
        void queryClient.cancelQueries({ queryKey: sizesQuery.queryKey })
        queryClient.setQueryData(sizesQuery.queryKey, kept)
        setTyped(undefined)
      },
    })
  }

  return (
    <form onSubmit={send} autoComplete="off" className="mt-4 max-w-md">
      {/* The margin keeps what has the keyboard above the bar, which stands over the end of the page. */}
      <div aria-busy={save.isPending} className="**:scroll-mb-48 aria-busy:opacity-60">
        <ol className="space-y-3">
          {sizes.map((size, at) => {
            const place = at + 1
            // A reason belongs to the size that was sent. It goes with it to another place, and away when it is changed.
            const code = wrong.find(({ field }) => field === `/sizes/${save.variables?.indexOf(size)}/name`)?.code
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
          className={`mt-3 ${button}`}
        >
          {t('Sizes.add')}
        </button>
      </div>
      <SaveBar save={save} typed={typed !== undefined} onDiscard={onDiscard} />
    </form>
  )
}
