/** Person, type, smaller group. */
const LEVELS = 3

interface InTree {
  id: string
  /** The one that it stands under. Null: it stands at the top. */
  parentId: string | null
}

/**
 * The way to each category, from the top down to itself. They come in the order of the menu: each right after the one that
 * it stands under, and in one level as in `all`. No way from the top leads to those that stand in a circle.
 */
export function pathsOf<One extends InTree>(all: One[], above: One[] = []): One[][] {
  const parentId = above.at(-1)?.id ?? null
  return all
    .filter((one) => one.parentId === parentId)
    .flatMap((one) => [[...above, one], ...pathsOf(all, [...above, one])])
}

/** Whether a way from the top leads to each of them, over three levels at most. */
export function isTree(all: InTree[]): boolean {
  const paths = pathsOf(all)
  return paths.length === all.length && paths.every((path) => path.length <= LEVELS)
}
