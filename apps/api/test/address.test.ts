import { describe, expect, it } from 'vitest'
import { addressFrom, categoryAddressFrom, collectionAddressFrom } from '../src/modules/catalogue/address.js'

describe('the address of a colour', () => {
  it.each([
    { names: ['Merino crew-neck', 'Navy'], address: 'merino-crew-neck-navy' },
    { names: ['  Coat  (long)! ', 'Off  white'], address: 'coat-long-off-white' },
    { names: ['Pull en mérinos', 'Bleu été'], address: 'pull-en-merinos-bleu-ete' },
    { names: ['501 Jeans', '№ 7'], address: '501-jeans-7' },
    { names: ['قميص قطني', 'أزرق'], address: 'قميص-قطني-أزرق' },
    { names: ['قَميص', 'أحمر'], address: 'قَميص-أحمر' },
    { names: ['Straße', 'Größe'], address: 'straße-große' },
    { names: ['!!!', '—'], address: '' },
    { names: ['!!!', 'Navy'], address: 'navy' },
    { names: ['long '.repeat(13), 'Navy'], address: `${'long-'.repeat(12)}navy` },
    { names: ['x'.repeat(70), 'y'.repeat(40)], address: `${'x'.repeat(60)}-${'y'.repeat(30)}` },
    { names: ['𝐚'.repeat(70), 'Navy'], address: `${'𝐚'.repeat(30)}-navy` },
    { names: [`x${'𝐚'.repeat(70)}`, 'Navy'], address: `x${'𝐚'.repeat(29)}-navy` },
  ])('made from $names is "$address"', ({ names: [product, colour], address }) => {
    expect(addressFrom(product!, colour!)).toBe(address)
  })
})

describe('the address of a category', () => {
  it.each([
    { names: ['Women'], address: 'women' },
    { names: ['Women', 'Dresses', 'Été & plage'], address: 'women-dresses-ete-plage' },
    { names: ['نساء', 'فساتين'], address: 'نساء-فساتين' },
    {
      names: ['x'.repeat(40), 'y'.repeat(40), 'z'.repeat(40)],
      address: ['x', 'y', 'z'].map((letter) => letter.repeat(30)).join('-'),
    },
  ])('made from $names is "$address"', ({ names, address }) => {
    expect(categoryAddressFrom(names)).toBe(address)
  })
})

describe('the address of a collection', () => {
  it.each([
    { name: 'Summer linen', address: 'summer-linen' },
    { name: 'Été 2027 !', address: 'ete-2027' },
    { name: 'هدايا العيد', address: 'هدايا-العيد' },
    { name: 'x'.repeat(70), address: 'x'.repeat(60) },
  ])('made from $name is "$address"', ({ name, address }) => {
    expect(collectionAddressFrom(name)).toBe(address)
  })
})
