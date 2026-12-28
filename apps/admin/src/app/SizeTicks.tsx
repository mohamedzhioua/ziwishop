import { Link } from '@tanstack/react-router'
import type { Size } from '@ziwishop/api-client'
import { useTranslations } from 'use-intl'

interface Props {
  /** The id of the note about the saved ones begins with it. */
  id: string
  /** The list that all products share, in its order. */
  sizes: Size[]
  /** The ids of those that are chosen. */
  ticked: string[]
  /** The ids of those that are stored already. They stay. */
  saved: string[]
  /** Why a stored one stays, and what to do in its place. */
  aboutSaved: string
  onTick: (sizeId: string) => void
  onUntick: (sizeId: string) => void
}

/** The sizes that all products share, each with a box to choose it. */
export function SizeTicks({ id, sizes, ticked, saved, aboutSaved, onTick, onUntick }: Props) {
  const t = useTranslations('Variants')

  return (
    <>
      <div className="mt-1 flex flex-wrap gap-2">
        {sizes.map((size) => {
          const isTicked = ticked.includes(size.id)
          const isSaved = saved.includes(size.id)
          return (
            <label
              key={size.id}
              className={`flex min-h-11 items-center gap-2 rounded border px-3 ${isSaved ? 'border-transparent text-ink-soft' : 'border-line hover:bg-panel'}`}
            >
              <input
                type="checkbox"
                checked={isTicked}
                aria-disabled={isSaved}
                aria-describedby={isSaved ? `${id}-saved` : undefined}
                onChange={() => {
                  if (!isTicked) onTick(size.id)
                  else if (!isSaved) onUntick(size.id)
                }}
                className="size-5 shrink-0 accent-ink aria-disabled:accent-ink-soft"
              />
              <bdi>{size.name}</bdi>
            </label>
          )
        })}
      </div>
      {sizes.length === 0 && <p className="text-waiting">{t('empty')}</p>}
      {saved.length > 0 && (
        <p id={`${id}-saved`} className="mt-2 text-sm text-ink-soft">
          {aboutSaved}
        </p>
      )}
      {/* A new tab: what was typed here stays. Whoever comes back sees the new size at once. */}
      <Link
        to="/products/sizes"
        target="_blank"
        className="inline-flex min-h-11 items-center text-sm underline underline-offset-4"
      >
        {t('list')}
      </Link>
    </>
  )
}
