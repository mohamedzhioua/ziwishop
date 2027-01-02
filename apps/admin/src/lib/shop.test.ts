import { beforeEach, expect, test, vi } from 'vitest'

// Each page of the browser loads the program anew.
beforeEach(() => void vi.resetModules())
const load = () => import('./shop')

test('a page that has said no shop has none, and asks nothing', async () => {
  const { openShop, shopHere } = await load()
  expect(shopHere).toThrow('no shop')
  for (const none of [undefined, '']) expect(() => openShop(none)).toThrow('No shop')
  expect(shopHere).toThrow('no shop')
})

test('a page keeps its shop as long as it is open', async () => {
  const { openShop, shopHere } = await load()
  openShop('one')
  expect(() => openShop('two')).toThrow('one')
  openShop('one')
  expect(shopHere()).toBe('one')
})

test('the shop is the first word of the address, as it stands there', async () => {
  const { firstWord } = await load()
  expect(['/', '/one', '/one/orders', '/ONE/', '//one', '/%E0%A4/orders'].map(firstWord)).toEqual([
    undefined,
    'one',
    'one',
    'ONE',
    '',
    '%E0%A4',
  ])
})
