/**
 * Next.js calls this once, when the server starts. A bad `SHOP_URL` ends it here, as a bad setting ends the API. By itself
 * Next.js would only write the error down, go on, and answer 500 to everybody.
 */
export async function register() {
  // Next.js builds this for its other runtime too, which cannot end a program. Only inside such an `if` it leaves that out.
  if (process.env.NEXT_RUNTIME === 'nodejs') {
    await import('@/lib/shop-address').catch((error: Error) => {
      console.error(error.message)
      process.exit(1)
    })
  }
}
