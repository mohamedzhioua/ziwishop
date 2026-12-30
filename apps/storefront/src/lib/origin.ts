import { headers } from 'next/headers'

/** The start of the address that was asked for, as nginx hands it on. A page that reads it is made on each visit. */
export async function askedOrigin(): Promise<string> {
  const asked = await headers()
  const host = asked.get('x-forwarded-host') ?? asked.get('host')
  return `${asked.get('x-forwarded-proto') ?? 'http'}://${host}`
}
