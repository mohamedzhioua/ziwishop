export interface RunningApi {
  /** Where it answers, without `/api`. */
  origin: string
  /**
   * Runs the command that fills in a product, `node dist/fill.js`. The word goes into its names, codes and addresses, so
   * that no run before has asked for them. Without a shop it goes into ZIWI.
   */
  fill(product: 'first' | 'second', word: string, shop?: string): Promise<void>
  /** Gives a colour one more picture, of one plain colour, and gives back its id. Without a size it is 800 by 1000 pixels. */
  addPicture(colourId: string, width?: number, height?: number): Promise<string>
  /** Runs one statement in its database, and gives back its rows: for a state that no command and no page of the admin makes. */
  run(statement: string): Promise<Record<string, unknown>[]>
  /** All that it has printed since it was started. */
  said(): string
  stop(): Promise<void>
  start(): Promise<void>
  /** Stops the API, drops its database and removes its pictures. */
  close(): Promise<void>
}

/**
 * For the tests of the two fronts: the built API on a PostgreSQL database of its own, a copy of the one that the migrations
 * built (`kept-database.mjs`), with a folder of its own for pictures. `settings` are added to its environment. Null, and
 * one line on the screen, when no database answers. On GitHub that is an error.
 */
export function startApi(settings?: Record<string, string>): Promise<RunningApi | null>

/** A port of this machine that no program has at the moment. */
export function freePort(): Promise<number>
