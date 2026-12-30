/** Where buyers reach the shop. It is read when the server starts, not at the build. */
const shopUrl = process.env.SHOP_URL || 'http://localhost:3000'
if (!/^https?:/.test(shopUrl) || URL.parse(shopUrl)?.origin !== shopUrl) {
  throw new Error(
    'Bad environment:\n  SHOP_URL: must be an address such as https://shop.example (no path, no slash at the end)',
  )
}

/**
 * A path of the shop as a whole address. A page that is kept takes it from here: the question of a visitor would put the
 * address that the first one asked for into the page of everybody.
 */
export const wholeAddress = (path: string): string => new URL(path, shopUrl).href
