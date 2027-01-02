import { adminOrdersList } from '@ziwishop/api-client'
import { shop } from '../first-shop'
import { api } from '../lib/api'

/**
 * Somebody that nobody is called, who buys pieces of a size in Tunisia through the routes of the shop, and reads it in Arabic.
 * `origin` is where the API of the test answers, and `api` has to ask there too: it says which id the order has.
 */
export async function buy(origin: string, code: string, name: string) {
  let cookie = ''
  const ask = async (method: string, path: string, body?: object) => {
    const answer = await fetch(`${origin}/api/shop/ziwi${path}?country=tn&language=ar`, {
      method,
      headers: { ...(body && { 'content-type': 'application/json' }), ...(cookie && { cookie }) },
      body: body && JSON.stringify(body),
    })
    if (!answer.ok) throw new Error(`${path}: ${await answer.text()}`)
    cookie = answer.headers.getSetCookie()[0]?.split(';')[0] ?? cookie
    return (await answer.json()) as { key: string; seen: string; number: string }
  }
  await ask('POST', '/bag/lines', { code, pieces: 2 })
  const { key, seen } = await ask('PUT', '/bag/checkout')
  const { number } = await ask('POST', '/orders', {
    ...{ key, seen, wayToPay: 'cash', name, email: 'amal@example.com', phone: '+216 00 000 000' },
    ...{ addressLine1: '12 rue Exemple', town: 'Exempleville', addressLine2: null, postcode: null },
  })
  const { data } = await adminOrdersList({ client: api, path: { shop }, query: { number }, throwOnError: true })
  return { number, id: data.orders[0]!.id }
}
