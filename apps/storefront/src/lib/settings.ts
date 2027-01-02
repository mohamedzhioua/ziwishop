/** The settings of this program. They are read when the server starts, not at the build. */

/** Where the API answers. */
export const apiUrl = process.env.API_URL || 'http://127.0.0.1:3001'

/** Where buyers reach the shops. */
export const shopUrl = process.env.SHOP_URL || 'http://localhost:3000'

/** What the address of a shop looks like. The table of the shops takes no other (`contract.prisma` of the API). */
export const SHOP_ADDRESS = /^[a-z0-9-]{1,30}$/

/** The shop that "/" leads to: the only one that is not taken from an address. Without it "/" is "not found". */
export const firstShop = process.env.FIRST_SHOP || null

/** Ends with an error when a setting cannot be right. */
export function checkSettings() {
  const bad = (what: string) => new Error(`Bad environment:\n  ${what}`)
  if (!/^https?:/.test(shopUrl) || URL.parse(shopUrl)?.origin !== shopUrl)
    throw bad('SHOP_URL: must be an address such as https://shop.example (no path, no slash at the end)')
  if (firstShop !== null && !SHOP_ADDRESS.test(firstShop))
    throw bad('FIRST_SHOP: must be the address of a shop, such as my-shop: small letters, digits and "-"')
}
