import type { ReactNode } from 'react'
import { useTranslations } from 'use-intl'

interface Props<Row> {
  /** Which texts name the buttons. The ids of the buttons begin with it too. */
  texts: 'Sizes' | 'Colours'
  rows: Row[]
  newRow: () => Row
  /** Takes the rows as they are now. `next` gets the keyboard. */
  change: (rows: Row[], next?: string) => void
  /** What stands in one row, with its buttons where they belong. */
  children: (row: Row, at: number, buttons: ReactNode) => ReactNode
}

/** Rows in an order that staff choose. One without an id is not saved yet, and only that one can be taken away again. */
export function SortedRows<Row extends { id?: string }>({ texts, rows, newRow, change, children }: Props<Row>) {
  const t = useTranslations(texts)

  function move(from: number, to: number) {
    const [row, other] = [rows[from], rows[to]]
    if (!row || !other) return
    change(rows.with(from, other).with(to, row), `${texts}-${to}-${to < from ? 'up' : 'down'}`)
  }

  const sign = 'size-11 rounded border border-line not-aria-disabled:hover:bg-panel aria-disabled:text-line'
  return (
    <>
      <ol className="space-y-3">
        {rows.map((row, at) => {
          const place = at + 1
          const buttons = (
            <>
              <button
                id={`${texts}-${at}-up`}
                type="button"
                aria-label={t('up', { place })}
                aria-disabled={at === 0}
                onClick={() => move(at, at - 1)}
                className={sign}
              >
                ↑
              </button>
              <button
                id={`${texts}-${at}-down`}
                type="button"
                aria-label={t('down', { place })}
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
                  onClick={() => change(rows.toSpliced(at, 1), `${texts}-add`)}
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
      <button
        id={`${texts}-add`}
        type="button"
        onClick={() => change([...rows, newRow()])}
        className="mt-3 min-h-11 rounded border border-line px-4 text-sm font-medium hover:bg-panel"
      >
        {t('add')}
      </button>
    </>
  )
}
