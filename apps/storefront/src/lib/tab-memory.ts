/**
 * The memory of this one tab. It outlives a reload and goes with the tab, but a browser that opens a closed tab again gives it
 * back. Some browsers keep nothing: then there is nothing to read.
 */
export function readTab<Value>(key: string): Value | null {
  try {
    return JSON.parse(sessionStorage.getItem(key) ?? 'null') as Value | null
  } catch {
    return null
  }
}

/** The names of all that this tab keeps under a name that begins so. */
export function namesInTab(start: string): string[] {
  try {
    return Object.keys(sessionStorage).filter((name) => name.startsWith(start))
  } catch {
    return []
  }
}

/** Null takes it away. */
export function writeTab(key: string, value: unknown) {
  try {
    if (value === null) sessionStorage.removeItem(key)
    else sessionStorage.setItem(key, JSON.stringify(value))
  } catch {
    // Nothing is kept.
  }
}
