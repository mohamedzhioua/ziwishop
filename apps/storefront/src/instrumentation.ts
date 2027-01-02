/**
 * Next.js calls this once, when the server starts. A bad setting ends it here, as one ends the API. By itself Next.js would
 * only write the error down, go on, and answer 500 to everybody.
 */
export async function register() {
  // Next.js builds this for its other runtime too, which cannot end a program. Only inside such an `if` it leaves that out.
  if (process.env.NEXT_RUNTIME === 'nodejs') {
    const { checkSettings, firstShop } = await import('@/lib/settings')
    try {
      checkSettings()
    } catch (error) {
      console.error((error as Error).message)
      process.exit(1)
    }
    if (!firstShop) console.warn('FIRST_SHOP is not set, so "/" leads to no shop and answers "not found".')
  }
}
