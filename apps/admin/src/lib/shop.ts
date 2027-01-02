let opened: string | undefined

/** The first word of the address of a page: `ziwi` in `/ziwi/orders`. It is taken as it stands there. Undefined at `/`. */
export const firstWord = (pathname: string) => (pathname === '/' ? undefined : pathname.split('/')[1])

/** Says once, at the start, which shop the page works for. Another shop is another page, and that one is loaded anew. */
export function openShop(address: string | undefined): string {
  if (!address) throw new Error('No shop stands in the address of this page.')
  if (opened !== undefined && opened !== address) throw new Error(`This page works for ${opened}, not for ${address}.`)
  opened = address
  return address
}

/** The shop of this page. Every question to the API takes it from here. Without one there is no question. */
export function shopHere(): string {
  if (opened === undefined) throw new Error('This page works for no shop.')
  return opened
}
