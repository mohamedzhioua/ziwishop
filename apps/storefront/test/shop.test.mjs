// The helper that starts the shop for the other tests must hand over its own shop, never one that somebody else started.
import assert from 'node:assert/strict'
import { once } from 'node:events'
import { createServer } from 'node:http'
import { test } from 'node:test'

import { freePort, startShop } from './shop.mjs'

test('a port that another program took meanwhile is left to it, and the shop starts on another one', async () => {
  const stranger = createServer((_, response) => response.end('somebody else'))
  stranger.listen(0, 'localhost')
  await once(stranger, 'listening')
  const { port } = stranger.address()
  const ports = [port]
  let shop
  try {
    shop = await startShop({}, async () => ports.shift() ?? freePort())
    assert.notEqual(shop.origin, `http://localhost:${port}`)
    assert.match(await (await fetch(shop.origin)).text(), /<title>ZIWI<\/title>/)
  } finally {
    shop?.stop()
    stranger.close()
  }
})
