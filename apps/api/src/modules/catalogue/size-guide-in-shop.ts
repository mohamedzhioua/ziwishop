import type { TextsIn } from './catalogue.service.js'
import type { ShopSizeGuide } from './size-guide-answers.js'
import type { StoredSizeGuide } from './size-guides.repository.js'

/**
 * A guide as the page of one product shows it: only the sizes that this product has. `sizes` gives the name of each by its
 * id. A size or a measure without a single number says nothing, so it is left out. Null: then nothing is left.
 */
export function sizeGuideInShop(
  guide: StoredSizeGuide,
  sizes: Map<string, string>,
  text: TextsIn,
): ShopSizeGuide | null {
  const millimetresOf = ({ measurements }: StoredSizeGuide['measures'][number], id: string) =>
    measurements.find(({ sizeId }) => sizeId === id)?.millimetres ?? null

  // Every measure has the same sizes, from the smallest to the largest.
  const rows = (guide.measures[0]?.measurements ?? [])
    .map(({ sizeId }) => sizeId)
    .filter((id) => sizes.has(id) && guide.measures.some((measure) => millimetresOf(measure, id) !== null))
  const columns = guide.measures.filter((measure) => rows.some((id) => millimetresOf(measure, id) !== null))
  if (rows.length === 0) return null

  return {
    name: text.required(guide.texts, 'name', '/sizeGuide/name'),
    measures: columns.map(({ texts }, at) => text.required(texts, 'name', `/sizeGuide/measures/${at}`)),
    sizes: rows.map((id) => ({
      size: sizes.get(id)!,
      millimetres: columns.map((measure) => millimetresOf(measure, id)),
    })),
  }
}
