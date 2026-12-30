import type { ReactNode } from 'react'
import { useTranslations } from 'use-intl'

interface Props<Row> {
  /** Which texts name the buttons. */
  texts: 'Sizes' | 'Colours' | 'Categories' | 'Collections' | 'Measures' | 'Pictures'
  /** What the ids of the buttons begin with. Rows that stand on one page more than once need one each. */
  id?: string
  rows: Row[]
  /** Without it staff only sort here. */
  newRow?: () => Row
  /** What the buttons call a row, when its place alone does not say which one it is. */
  nameOf?: (row: Row) => string
  /** Takes the rows as they are now. `next` gets the keyboard. */
  change: (rows: Row[], next?: string) => void
  /** How the rows stand. Without it: under each other. */
  className?: string
  /** What stands in one row, with its buttons where they belong. */
  children: (row: Row, at: number, buttons: ReactNode) => ReactNode
}

/** Rows in an order that staff choose. One without an id is not saved yet, and only that one can be taken away again. */
export function SortedRows<Row extends { id?: string }>(props: Props<Row>) {
  const { texts, id = texts, rows, newRow, nameOf, change, className, children } = props
  const t = useTranslations(texts)

  function move(from: number, to: number) {
    const [row, other] = [rows[from], rows[to]]
    if (!row || !other) return
    change(rows.with(from, other).with(to, row), `${id}-${to}-${to < from ? 'up' : 'down'}`)
  }

  const sign = 'size-11 rounded border border-line not-aria-disabled:hover:bg-panel aria-disabled:text-line'
  return (
    <>
      {/* Safari hides from a screen reader that a list without numbers is one. The role says it again. */}
      <ol role="list" className={className ?? 'space-y-3'}>
        {rows.map((row, at) => {
          const place = at + 1
          const called = { place, name: nameOf?.(row) ?? '' }
          const buttons = (
            <>
              <button
                id={`${id}-${at}-up`}
                type="button"
                aria-label={t('up', called)}
                aria-disabled={at === 0}
                onClick={() => move(at, at - 1)}
                className={sign}
              >
                ↑
              </button>
              <button
                id={`${id}-${at}-down`}
                type="button"
                aria-label={t('down', called)}
                aria-disabled={place === rows.length}
                onClick={() => move(at, at + 1)}
                className={sign}
              >
                ↓
              </button>
              {!row.id && (
                <button
                  type="button"
                  aria-label={t('remove', { place })}
                  onClick={() => change(rows.toSpliced(at, 1), `${id}-add`)}
                  className={sign}
                >
                  ×
                </button>
              )}
            </>
          )
          // The place is the key: a move changes what stands in two rows, and no row loses the keyboard.
          return <li key={at}>{children(row, at, buttons)}</li>
        })}
      </ol>
      {newRow && (
        <button
          id={`${id}-add`}
          type="button"
          onClick={() => change([...rows, newRow()])}
          className="mt-3 min-h-11 rounded border border-line px-4 text-sm font-medium hover:bg-panel"
        >
          {t('add')}
        </button>
      )}
    </>
  )
}
