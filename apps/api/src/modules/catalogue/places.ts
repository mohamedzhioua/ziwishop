interface Row {
  id: string
  version: number
  place: number
}

/** Whether a list came as it is stored: each row once, in the version that was opened, and no other. */
export const areAsOpened = (sent: Omit<Row, 'place'>[], stored: Omit<Row, 'place'>[]) =>
  sent.length === stored.length &&
  stored.every((row) => sent.some(({ id, version }) => id === row.id && version === row.version))

/**
 * The rows of `stored` that get another place when they stand in the order of `sent`. The places are given out anew, and the
 * version goes up only where this changes one. What else is in `sent` does not count.
 */
export function newPlaces(sent: { id: string }[], stored: Row[]): Row[] {
  const sorted = sent.flatMap(({ id }) => stored.find((row) => row.id === id) ?? [])
  return sorted.flatMap(({ id, version, place }, at) => {
    const next = stored[at]!.place
    return place === next ? [] : [{ id, version: version + 1, place: next }]
  })
}

/** Where a new one stands: behind all of these. */
export const placeAfterAll = (stored: { place: number }[]) => 1 + Math.max(0, ...stored.map(({ place }) => place))
