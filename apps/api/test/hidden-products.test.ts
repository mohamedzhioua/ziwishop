import { randomUUID } from 'node:crypto'
import type { NestFastifyApplication } from '@nestjs/platform-fastify'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { fillIn } from '../src/fill-in.js'
import { LANGUAGES } from '../src/languages.js'
import { addPicture, plainProduct, priceList, startApp } from './support/app.js'
import { useDatabase } from './support/database.js'
import { savesDuring } from './support/meeting.js'

interface Variant {
  id?: string
  sizeId: string
  code: string
  prices: { currency: string; amount: number | null }[]
  forSale?: boolean
}
interface Colour {
  id: string
  texts: object[]
  variants: Variant[]
  missing: string[]
}
interface Product {
  id: string
  version: number
  state: string
  texts: object[]
  colours: Colour[]
}
interface ShopList {
  total: number
  products: { name: string; colours: { address: string }[] }[]
}

const eur = (amount: number) => ({ amount, currency: 'EUR' })
const named = (name: string) => LANGUAGES.map((language) => ({ language, name: language === 'en' ? name : null }))
const described = (name: string) => named(name).map((text) => ({ ...text, description: null }))
const missing = (field: string) => ({ field, code: 'missing' })
const changed = { field: '/version', code: 'changed' }

describe('a product in the shop, or hidden', { tags: ['database'] }, () => {
  const { url, pool } = useDatabase()
  let app: NestFastifyApplication
  let small: string
  let medium: string

  const press = (action: string, id: string, payload?: object) =>
    app.inject({ method: 'PUT', url: `/api/admin/ziwi/products/${id}/${action}`, payload })
  /** As somebody presses it who has the product open in this version. */
  const show = ({ id, version }: Pick<Product, 'id' | 'version'>) => press('show', id, { version })
  const hide = (id: string) => press('hide', id)
  const read = async (id: string) => (await app.inject(`/api/admin/ziwi/products/${id}`)).json<Product>()
  const save = (product: Pick<Product, 'id' | 'version' | 'texts'> & { colours: object[] }) =>
    app.inject({ method: 'PUT', url: `/api/admin/ziwi/products/${product.id}`, payload: product })
  /** A save that must be kept. Each colour that has no picture yet gets one, as staff would do before they show it. */
  const saved = async (product: Parameters<typeof save>[0]) => {
    const answer = await save(product)
    expect(answer.statusCode).toBe(200)
    for (const { id, missing } of answer.json<Product>().colours)
      if (missing.includes('picture')) await addPicture(app, id)
    return await read(product.id)
  }

  let codes = 0
  /** A colour that staff add, in these sizes. Each costs a little more than the one before. */
  const colour = (name: string, ...sizes: string[]) => ({
    texts: named(name),
    variants: sizes.map((sizeId, at) => ({
      sizeId,
      code: `HIDDEN-${(codes += 1)}`,
      prices: priceList(5990 + 1000 * at),
    })),
  })
  /** A product that staff save. Nobody has shown it yet. */
  const add = async (name: string, ...colours: object[]) => {
    const payload = { texts: described(name) }
    const answer = await app.inject({ method: 'POST', url: '/api/admin/ziwi/products', payload })
    const { id, version, texts } = answer.json<Product>()
    return await saved({ id, version, texts, colours })
  }
  const shown = async (name: string, ...colours: object[]) => {
    const answer = await show(await add(name, ...colours))
    expect(answer.statusCode).toBe(200)
    return answer.json<Product>()
  }
  /** The product with its variants for sale or not, in the order of the page. */
  const forSale = (product: Product, ...marks: boolean[]) => {
    const left = [...marks]
    const marked = product.colours.map((colour) => ({
      ...colour,
      variants: colour.variants.map((variant) => ({ ...variant, forSale: left.shift() })),
    }))
    return { ...product, colours: marked }
  }

  /** What a buyer can come to. */
  const list = async () =>
    (await app.inject('/api/shop/ziwi/products?country=fr&language=en&size=100')).json<ShopList>()
  const page = (address: string) => app.inject(`/api/shop/ziwi/products/${address}?country=fr&language=en`)
  const inTheList = async (name: string) =>
    (await list()).products.filter((product) => product.name === name).map(({ colours }) => colours)
  /** What only the tables say. */
  const kept = async (id: string) => {
    const { rows } = await pool.query<{ first: Date | null }>(
      'SELECT first_shown_at AS first FROM product WHERE id = $1',
      [id],
    )
    const colours = await pool.query<{ address: string | null }>(
      'SELECT address FROM colour WHERE product_id = $1 ORDER BY place',
      [id],
    )
    return { first: rows[0]!.first, addresses: colours.rows.map(({ address }) => address) }
  }

  beforeAll(async () => {
    app = await startApp({ DATABASE_URL: url })
    const payload = { sizes: [{ name: 'S' }, { name: 'M' }] }
    const answer = await app.inject({ method: 'PUT', url: '/api/admin/ziwi/sizes', payload })
    const { sizes } = answer.json<{ sizes: { id: string }[] }>()
    small = sizes[0]!.id
    medium = sizes[1]!.id
  })
  afterAll(() => app.close())

  describe('"Show in the shop"', () => {
    it.each<[string, () => object[]]>([
      ['has no colour', () => []],
      ['has a colour without a size', () => [colour('Navy')]],
      [
        'has sizes, and none is for sale',
        () => {
          const navy = colour('Navy', small, medium)
          return [{ ...navy, variants: navy.variants.map((variant) => ({ ...variant, forSale: false })) }]
        },
      ],
    ])('is refused for a product that %s, and nothing of it is in the shop', async (_, colours) => {
      const stored = await add('Early', ...colours())
      const answer = await show(stored)

      expect(answer.statusCode).toBe(409)
      expect(answer.json()).toMatchObject({ type: '/problems/refused', fields: [missing('/colours')] })
      expect(await read(stored.id)).toEqual({ ...stored, state: 'not-shown' })
      expect(await kept(stored.id)).toEqual({ first: null, addresses: stored.colours.map(() => null) })
      expect(await inTheList('Early')).toEqual([])
    })

    it('is refused for a product whose only colour with a size has no picture. The first picture is enough', async () => {
      const { id, version, texts } = await add('Unseen')
      const [navy, sand] = [colour('Navy', small), colour('Sand', small)]
      expect((await save({ id, version, texts, colours: [navy, sand] })).statusCode).toBe(200)
      const opened = await read(id)
      const { colours } = opened
      expect(colours.map(({ missing }) => missing)).toEqual([['picture'], ['picture']])
      const refused = await show(opened)
      expect(refused.statusCode).toBe(409)
      expect(refused.json()).toMatchObject({ fields: [missing('/colours')] })

      await addPicture(app, colours[1]!.id)
      expect((await show(opened)).statusCode).toBe(200)
      expect(await inTheList('Unseen')).toMatchObject([[{ address: 'unseen-sand' }]])
      expect((await page('unseen-navy')).statusCode).toBe(404)
      expect((await page('unseen-sand')).json()).toMatchObject({ otherColours: [] })
    })

    // No save brings such a variant. It is from before each one had a price in each currency.
    it('needs a price in one currency alone, because the shop can show it where that one is paid', async () => {
      const stored = await add('Old', colour('Navy', small))
      const { id } = stored
      const withoutPrices = async (...currencies: string[]) => {
        const own = 'SELECT v.id FROM variant v JOIN colour c ON c.id = v.colour_id WHERE c.product_id = $1'
        await pool.query(`DELETE FROM price WHERE variant_id IN (${own}) AND currency = ANY($2)`, [id, currencies])
      }
      await withoutPrices('TND', 'GBP')
      expect((await show(stored)).statusCode).toBe(200)
      expect((await page('old-navy')).json()).toMatchObject({ colour: { variants: [{ price: eur(5990) }] } })

      await withoutPrices('EUR')
      const refused = await show(stored)
      expect(refused.statusCode).toBe(409)
      expect(refused.json()).toMatchObject({ fields: [missing('/colours')] })
      expect((await read(id)).colours).toMatchObject([{ missing: ['size-for-sale'] }])
      expect((await page('old-navy')).statusCode).toBe(404)
    })

    // No save leaves out such a name. It is missing when the shop gets another main language.
    it('names everything that is missing at once, also a name in the main language', async () => {
      const stored = await add('Nameless', colour('Navy'), colour('Sand'))
      const { id, colours } = stored
      await pool.query(`UPDATE product_text SET name = NULL WHERE product_id = $1 AND language = 'en'`, [id])
      await pool.query(`UPDATE colour_text SET name = '' WHERE colour_id = $1 AND language = 'en'`, [colours[1]!.id])
      const answer = await show(stored)

      expect(answer.statusCode).toBe(409)
      expect(answer.json()).toMatchObject({
        fields: [missing('/texts/2/name'), missing('/colours/1/texts/2/name'), missing('/colours')],
      })
    })

    it('puts each colour at an address from the names of that moment, and no new name changes it', async () => {
      const first = await add('Test', colour('Blue', small), colour('Sand'))
      expect(await kept(first.id)).toEqual({ first: null, addresses: [null, null] })
      const [blue, sand] = first.colours
      const colours = [{ ...blue, texts: named('Navy') }, sand!]
      const renamed = await saved({ ...first, texts: described('Cape'), colours })
      const answer = await show(renamed)

      expect(answer.statusCode).toBe(200)
      expect(answer.json()).toEqual({ ...renamed, state: 'in-shop' })
      const { first: day, addresses } = await kept(first.id)
      expect(day).toBeInstanceOf(Date)
      expect(addresses).toEqual(['cape-navy', 'cape-sand'])
      // The colour without a size has its address already. Buyers see it when it has a size.
      expect(await inTheList('Cape')).toMatchObject([[{ address: 'cape-navy' }]])
      expect((await page('cape-navy')).json()).toMatchObject({ name: 'Cape', otherColours: [] })
      expect((await page('cape-sand')).statusCode).toBe(404)

      await saved({ ...answer.json<Product>(), texts: described('Long cape') })
      expect(await kept(first.id)).toEqual({ first: day, addresses })
      expect((await page('cape-navy')).json()).toMatchObject({ name: 'Long cape' })
    })

    it('is refused when somebody else has saved since the page was opened, and makes no address of names nobody saw', async () => {
      const opened = await add('Hat', colour('Navy', small))
      // It could not be shown either. That is not said: whoever pressed has another product before their eyes.
      const theirs = await saved(forSale({ ...opened, texts: described('Straw hat') }, false))
      const answer = await show(opened)

      expect(answer.statusCode).toBe(409)
      expect(answer.json()).toMatchObject({ type: '/problems/refused', fields: [changed] })
      expect(await read(opened.id)).toEqual(theirs)
      expect(await kept(opened.id)).toEqual({ first: null, addresses: [null] })

      const right = await saved(forSale(theirs, true))
      expect((await show(right)).json()).toEqual({ ...right, state: 'in-shop' })
      const { addresses } = await kept(opened.id)
      expect(addresses).toEqual(['straw-hat-navy'])
      // It is in the shop by now. An old version is refused all the same, and the product stays there.
      expect((await show(opened)).statusCode).toBe(409)
      expect((await read(opened.id)).state).toBe('in-shop')
    })

    it('says that the version is missing when it is left out', async () => {
      const { id } = await add('Glove', colour('Navy', small))
      const answer = await press('show', id, {})

      expect(answer.statusCode).toBe(400)
      expect(answer.json()).toMatchObject({ type: '/problems/wrong-value', fields: [missing('/version')] })
      expect((await read(id)).state).toBe('not-shown')
    })

    it('gives a taken address a number, also inside one product', async () => {
      await shown('Twin', colour('Navy', small))
      const { id } = await shown('Twin', colour('Navy', small), colour('navy!', small))

      expect((await kept(id)).addresses).toEqual(['twin-navy-2', 'twin-navy-3'])
    })

    it('changes nothing of a product that is in the shop', async () => {
      const stored = await shown('Twice', colour('Navy', small))
      const before = await kept(stored.id)
      const answer = await show(stored)

      expect(answer.statusCode).toBe(200)
      expect(answer.json()).toEqual(stored)
      expect(await kept(stored.id)).toEqual(before)
    })
  })

  describe('"Hide"', () => {
    it('takes a product out of every answer to the shop. "Show" brings it back where it was', async () => {
      const stored = await shown('Jacket', colour('Navy', small, medium), colour('Sand', small))
      const before = await kept(stored.id)
      const { total } = await list()
      const found = [await page('jacket-navy'), await page('jacket-sand')].map((answer) => answer.json<object>())
      expect(found).toMatchObject([
        { otherColours: [{ address: 'jacket-sand' }] },
        { otherColours: [{ address: 'jacket-navy' }] },
      ])

      const answer = await hide(stored.id)
      expect(answer.statusCode).toBe(200)
      expect(answer.json()).toEqual({ ...stored, state: 'hidden' })
      expect(await inTheList('Jacket')).toEqual([])
      expect((await list()).total).toBe(total - 1)
      for (const address of before.addresses) expect((await page(address!)).statusCode).toBe(404)
      expect(await kept(stored.id)).toEqual(before)

      expect((await show(stored)).json()).toEqual(stored)
      expect(await kept(stored.id)).toEqual(before)
      expect([await page('jacket-navy'), await page('jacket-sand')].map((answer) => answer.json<object>())).toEqual(
        found,
      )
      expect((await list()).total).toBe(total)
    })

    it('changes nothing of a product that nobody has shown', async () => {
      const stored = await add('Never', colour('Navy', small))
      const answer = await hide(stored.id)

      expect(answer.statusCode).toBe(200)
      expect(answer.json()).toEqual({ ...stored, state: 'not-shown' })
      expect(await kept(stored.id)).toEqual({ first: null, addresses: [null] })
    })
  })

  it.each(['show', 'hide'])('%s: says that no product has this id, and names an id that is none', async (action) => {
    const unknown = await press(action, randomUUID(), { version: 1 })
    expect(unknown.statusCode).toBe(404)
    expect(unknown.json()).toMatchObject({ type: 'about:blank', status: 404 })

    const none = await press(action, 'coat', { version: 1 })
    expect(none.statusCode).toBe(400)
    expect(none.json()).toMatchObject({ fields: [{ field: 'id', code: 'not-valid' }] })
  })

  it('keeps its version when it is shown or hidden, so the form that is open can still be saved', async () => {
    const opened = await add('Open', colour('Navy', small))
    await show(opened)
    const first = await saved({ ...opened, texts: described('Open 2') })
    await hide(opened.id)
    const second = await saved({ ...first, texts: described('Open 3') })

    expect([first.version, second.version]).toEqual([opened.version + 1, opened.version + 2])
    expect([first.state, second.state]).toEqual(['in-shop', 'hidden'])
  })

  it('gives a new colour its address at the save while it is in the shop, and at the next "show" while it is hidden', async () => {
    const stored = await shown('Belt', colour('Navy', small))
    const withRed = await saved({ ...stored, colours: [...stored.colours, colour('Red', small)] })
    expect(await inTheList('Belt')).toMatchObject([[{ address: 'belt-navy' }, { address: 'belt-red' }]])

    await hide(stored.id)
    const withSand = await saved({ ...withRed, colours: [colour('Sand', small), ...withRed.colours] })
    expect((await kept(stored.id)).addresses).toEqual([null, 'belt-navy', 'belt-red'])
    await show(withSand)
    expect((await kept(stored.id)).addresses).toEqual(['belt-sand', 'belt-navy', 'belt-red'])
    expect(withSand.colours.map(({ missing }) => missing)).toEqual([[], [], []])
  })

  it('leaves the shop with its last picture, and comes back with the next one', async () => {
    const stored = await shown('Gloves', colour('Navy', small))
    const pictureId = await addPicture(app, stored.colours[0]!.id)
    const { colour: navy } = (await page('gloves-navy')).json<{ colour: { pictures: { path: string }[] } }>()
    const ids = navy.pictures.map(({ path }) => path.split('/').at(-1)!)
    expect(ids).toEqual([expect.any(String), pictureId])

    const takeAway = (id: string) => app.inject({ method: 'DELETE', url: `/api/admin/ziwi/pictures/${id}` })
    await takeAway(ids[0]!)
    expect(await inTheList('Gloves')).toMatchObject([[{ address: 'gloves-navy' }]])
    await takeAway(pictureId)
    expect(await read(stored.id)).toMatchObject({ state: 'in-shop', colours: [{ missing: ['picture'] }] })
    expect(await inTheList('Gloves')).toEqual([])
    expect((await page('gloves-navy')).statusCode).toBe(404)

    await addPicture(app, stored.colours[0]!.id)
    expect(await inTheList('Gloves')).toMatchObject([[{ address: 'gloves-navy' }]])
  })

  describe('with a variant that is no longer for sale', () => {
    it('shows it in no answer, and leaves the shop and comes back by itself with its last size', async () => {
      const stored = await shown('Shirt', colour('Navy', small, medium), colour('Sand', small))
      const before = await kept(stored.id)
      expect((await page('shirt-navy')).json()).toMatchObject({
        colour: { lowestPrice: eur(5990), samePrice: false, variants: [{ size: 'S' }, { size: 'M' }] },
      })

      const first = await saved(forSale(stored, false, true, true))
      const { colour: navy } = (await page('shirt-navy')).json<{ colour: { variants: object[] } }>()
      expect(navy).toMatchObject({ lowestPrice: eur(6990), samePrice: true })
      expect(navy.variants).toEqual([
        { size: 'M', code: stored.colours[0]!.variants[1]!.code, price: eur(6990), soldOut: true, fewLeft: false },
      ])
      expect(await inTheList('Shirt')).toMatchObject([
        [{ address: 'shirt-navy', lowestPrice: eur(6990), samePrice: true }, { address: 'shirt-sand' }],
      ])

      // Its last size: the colour goes, and is not among the other colours.
      const second = await saved(forSale(first, false, false, true))
      expect(second.colours.map(({ missing }) => missing)).toEqual([['size-for-sale'], []])
      expect((await page('shirt-navy')).statusCode).toBe(404)
      expect((await page('shirt-sand')).json()).toMatchObject({ otherColours: [] })
      expect(await inTheList('Shirt')).toMatchObject([[{ address: 'shirt-sand' }]])

      // The last size of all: nothing is left to show, although staff have not hidden it.
      const third = await saved(forSale(second, false, false, false))
      expect(third.state).toBe('in-shop')
      expect(third.colours.map(({ missing }) => missing)).toEqual([['size-for-sale'], ['size-for-sale']])
      expect(await inTheList('Shirt')).toEqual([])
      expect((await page('shirt-sand')).statusCode).toBe(404)

      await saved(forSale(third, true, true, true))
      expect(await inTheList('Shirt')).toMatchObject([
        [{ address: 'shirt-navy', lowestPrice: eur(5990), samePrice: false }, { address: 'shirt-sand' }],
      ])
      expect(await kept(stored.id)).toEqual(before)
    })

    it('keeps its row, its price and its code, which nobody else may take, and a save still names it', async () => {
      const stored = await add('Vest', colour('Navy', small, medium))
      const marked = await saved(forSale(stored, false, true))
      const [navy] = marked.colours
      const [first, second] = navy!.variants
      expect(navy!.variants).toEqual([{ ...stored.colours[0]!.variants[0]!, forSale: false }, second])

      const red = colour('Red', small)
      const taken = await add('Other vest')
      const code = await save({
        ...taken,
        colours: [{ ...red, variants: [{ ...red.variants[0]!, code: first!.code }] }],
      })
      expect(code.statusCode).toBe(409)
      expect(code.json()).toMatchObject({ fields: [{ field: '/colours/0/variants/0/code', code: 'taken' }] })

      const without = await save({ ...marked, colours: [{ ...navy, variants: [second!] }] })
      expect(without.statusCode).toBe(409)
      expect(without.json()).toMatchObject({ fields: [{ field: '/colours/0/variants', code: 'changed' }] })
      expect(await read(stored.id)).toEqual(marked)
    })

    it.each([
      ['leaves out the mark of a variant that is stored', undefined, 'missing'],
      ['has a word for it', 'no', 'not-valid'],
      ['has nothing for it', null, 'not-valid'],
    ])('refuses a save that %s', async (_, mark, code) => {
      const stored = await add('Scarf', colour('Navy', small))
      const [navy] = stored.colours
      const variants = [{ ...navy!.variants[0]!, forSale: mark }]
      const answer = await save({ ...stored, colours: [{ ...navy, variants }] })

      expect(answer.statusCode).toBe(400)
      expect(answer.json()).toMatchObject({ fields: [{ field: '/colours/0/variants/0/forSale', code }] })
      expect(await read(stored.id)).toEqual(stored)
    })
  })

  // Two that a test sends at once do not meet by themselves. Somebody else holds what both need until each of them waits.
  describe('when two people press at the same moment', () => {
    const heldRow = (id: string) => `SELECT id FROM product WHERE id = '${id}' FOR UPDATE`

    it('shows one product once: one first day, and one address for each colour', async () => {
      const opened = await add('Meet', colour('Navy', small), colour('Sand', small))
      const { id } = opened
      const answers = await savesDuring(pool, heldRow(id), [() => show(opened), () => show(opened)])

      expect(answers.map(({ statusCode }) => statusCode)).toEqual([200, 200])
      const stored = await kept(id)
      expect(stored.addresses).toEqual(['meet-navy', 'meet-sand'])
      expect((await show(opened)).statusCode).toBe(200)
      expect(await kept(id)).toEqual(stored)
    })

    it('shows two products with the same names at two addresses', async () => {
      // Each has the colours in an order of its own. Written in that order, the two would wait for each other. This does not
      // prove that they are not: the second try of a save would help them out.
      const names = ['Navy', 'Sand']
      const first = await add('Pair', ...names.map((name) => colour(name, small)))
      const second = await add('Pair', ...names.toReversed().map((name) => colour(name, small)))
      const hold = `INSERT INTO colour (product_id, address) VALUES ('${first.id}', 'pair-navy')`
      const answers = await savesDuring(pool, hold, [() => show(first), () => show(second)], 'ROLLBACK')

      expect(answers.map(({ statusCode }) => statusCode)).toEqual([200, 200])
      const [one, two] = [await kept(first.id), await kept(second.id)]
      expect([...one.addresses, ...two.addresses].sort()).toEqual([
        'pair-navy',
        'pair-navy-2',
        'pair-sand',
        'pair-sand-2',
      ])
    })

    it('keeps both when "Show" comes first and a save meets it. The save gives its new colour an address', async () => {
      const stored = await add('Both', colour('Navy', small))
      const sent = { ...stored, colours: [...stored.colours, colour('Red', small)] }
      const answers = await savesDuring(pool, heldRow(stored.id), [() => show(stored), () => save(sent)])

      expect(answers.map(({ statusCode }) => statusCode)).toEqual([200, 200])
      expect(await read(stored.id)).toMatchObject({ state: 'in-shop', version: stored.version + 1 })
      expect((await kept(stored.id)).addresses).toEqual(['both-navy', 'both-red'])
    })

    it('refuses "Show" when a save comes first and it meets that: whoever pressed has not seen the new names', async () => {
      const stored = await add('Before', colour('Navy', small))
      const sent = { ...stored, texts: described('After') }
      const answers = await savesDuring(pool, heldRow(stored.id), [() => save(sent), () => show(stored)])

      expect(answers.map(({ statusCode }) => statusCode)).toEqual([200, 409])
      expect(answers[1]!.json()).toMatchObject({ fields: [changed] })
      expect(await read(stored.id)).toMatchObject({ state: 'not-shown', version: stored.version + 1 })
      expect(await kept(stored.id)).toEqual({ first: null, addresses: [null] })
    })

    it('leaves a product hidden when "Hide" meets "Show" and comes second', async () => {
      const stored = await shown('Last', colour('Navy', small))
      const answers = await savesDuring(pool, heldRow(stored.id), [() => show(stored), () => hide(stored.id)])

      expect(answers.map(({ statusCode }) => statusCode)).toEqual([200, 200])
      expect((await read(stored.id)).state).toBe('hidden')
      expect(await inTheList('Last')).toEqual([])
    })
  })

  it('is in the shop at once when the command fills it in, and is not kept when the shop could not show it', async () => {
    await fillIn(app, plainProduct('Filled'))
    const { products } = (await app.inject('/api/admin/ziwi/products')).json<{ products: { id: string }[] }>()
    expect(products[0]).toMatchObject({ state: 'in-shop', colours: [{ address: 'filled-navy', missing: [] }] })
    expect((await kept(products[0]!.id)).first).toBeInstanceOf(Date)

    const noSize = plainProduct('Sizeless', { colours: [{ texts: { en: { name: 'Navy' } }, variants: [] }] })
    await expect(fillIn(app, noSize)).rejects.toThrow('/colours: missing')
    const all = (await app.inject('/api/admin/ziwi/products')).json<{ products: { id: string }[] }>()
    expect(all.products[0]!.id).toBe(products[0]!.id)
  })
})
