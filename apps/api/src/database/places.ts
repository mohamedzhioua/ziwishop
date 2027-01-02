/**
 * A number of places for each name, such as a shop. Who finds all of them taken stands in the line of that name alone, and has a
 * turn in the order of coming.
 */
export class Places {
  private readonly of = new Map<string, { taken: number; line: (() => void)[] }>()

  constructor(private readonly forEach: number) {}

  /** Gives back what gives the place back. Null: none became free in so many milliseconds. */
  async take(name: string, patience: number): Promise<(() => void) | null> {
    const places = this.of.get(name) ?? { taken: 0, line: [] }
    this.of.set(name, places)
    if (places.taken < this.forEach) places.taken += 1
    else if (!(await hasTurn(places.line, patience))) return null
    return () => {
      const next = places.line.shift()
      // The next one gets this place, so as many are taken as before.
      if (next) next()
      else if ((places.taken -= 1) === 0) this.of.delete(name)
    }
  }
}

const hasTurn = (line: (() => void)[], patience: number) =>
  new Promise<boolean>((resolve) => {
    const turn = () => {
      clearTimeout(timer)
      resolve(true)
    }
    const timer = setTimeout(() => {
      line.splice(line.indexOf(turn), 1)
      resolve(false)
    }, patience)
    line.push(turn)
  })
