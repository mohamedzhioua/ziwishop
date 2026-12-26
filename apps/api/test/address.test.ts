import { describe, expect, it } from 'vitest'
import { addressFrom } from '../src/modules/catalogue/address.js'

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
