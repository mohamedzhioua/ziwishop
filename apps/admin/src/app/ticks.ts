import type { FormFields } from './Form'
import type { SentProduct } from './productQuery'

/**
 * What a product is ticked in: its categories, or its collections. `all` is the list that this page has. `offered` are those
 * of it that are there, and `gone` the ids of the product that are not.
 */
export function ticksOf<One extends { id: string }>(
  field: 'categories' | 'collections',
  { values: product, change, sent, wrong }: FormFields<SentProduct>,
  all: One[],
) {
  const chosen = product[field]
  // What a save did not find may still be in the list that this page has.
  const wasRefused = (id: string) => wrong.some((one) => one.field === `/${field}/${sent?.[field].indexOf(id)}`)
  const offered = all.filter(({ id }) => !wasRefused(id))
  const gone = chosen.filter((id) => !offered.some((one) => one.id === id))

  /** The ids stay in one order. So one that was unticked and ticked again is no change. */
  function tick(id: string) {
    const ids = chosen.includes(id) ? chosen.filter((one) => one !== id) : [...chosen, id].toSorted()
    // One that is gone leaves the page as well. The keyboard goes on in this part.
    change({ ...product, [field]: ids }, gone.includes(id) ? field : undefined)
  }

  return { chosen, offered, gone, tick }
}
