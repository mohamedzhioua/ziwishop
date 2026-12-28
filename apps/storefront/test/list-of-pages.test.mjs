// The list for search engines is made of many pages of the API's list. Here a stand-in answers, because the real API would
// need more than a hundred products for a second page.
import assert from 'node:assert/strict'
import { createServer } from 'node:http'
import { test } from 'node:test'

import { startShop } from './shop.mjs'

test('the list for search engines asks for every page, and names no address twice when a product moved to the next page', async () => {
  const pages = [['coat-red', 'coat-blue'], ['coat-blue', 'scarf-green'], ['hat-black']]
  const api = createServer((request, response) => {
    const page = Number(new URL(request.url, 'http://api').searchParams.get('page'))
    const colours = pages[page - 1].map((address) => ({ address }))
    response.setHeader('content-type', 'application/json')
    response.end(
      JSON.stringify({ page, size: 2, total: 5, products: colours.map((colour) => ({ colours: [colour] })) }),
    )
  })
  await new Promise((listening) => api.listen(0, '127.0.0.1', listening))
  const shop = await startShop({ API_URL: `http://127.0.0.1:${api.address().port}` })
  try {
    const xml = await (await fetch(`${shop.origin}/sitemap.xml`)).text()

    const english = [...xml.matchAll(/<loc>[^<]*\/gb\/en\/products\/([^<]*)<\/loc>/g)].map(([, address]) => address)
    assert.deepEqual(english, ['coat-red', 'coat-blue', 'scarf-green', 'hat-black'])
  } finally {
    shop.stop()
    api.close()
  }
})
