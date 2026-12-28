import type { AdminProduct } from '@ziwishop/api-client'
import type { SentProduct } from './productQuery'

/**
 * What was typed, with the pictures that are there now. They come and go beside the save: a new one stands at the end, and
 * one that is gone goes. The order and the texts are the typed ones. What the shop still needs may have changed with them.
 */
export function withPicturesOfNow(typed: SentProduct, stored: SentProduct): SentProduct {
  const colours = typed.colours.map((colour) => {
    const now = stored.colours.find(({ id }) => id !== undefined && id === colour.id)
    if (!now) return colour
    const pictures = now.pictures ?? []
    const known = (colour.pictures ?? []).filter(({ id }) => pictures.some((picture) => picture.id === id))
    const added = pictures.filter(({ id }) => !known.some((picture) => picture.id === id))
    return { ...colour, pictures: [...known, ...added], missing: now.missing }
  })
  return { ...typed, colours }
}

/** Whether both have the same pictures, in whatever order. */
export function haveSamePictures(one: AdminProduct, other: AdminProduct): boolean {
  const idsOf = ({ colours }: AdminProduct) => colours.flatMap(({ pictures }) => pictures.map(({ id }) => id))
  return idsOf(one).toSorted().join() === idsOf(other).toSorted().join()
}
