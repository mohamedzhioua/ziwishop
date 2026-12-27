import type { NestFastifyApplication } from '@nestjs/platform-fastify'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { fillIn } from '../src/fill-in.js'
import { plainProduct, startApp } from './support/app.js'
import { useDatabase } from './support/database.js'

const eur = (amount: number) => ({ amount, currency: 'EUR' })

describe('the products of the shop', { tags: ['database'] }, () => {
  const database = useDatabase()
  let app: NestFastifyApplication

  beforeAll(async () => {
    app = await startApp({ DATABASE_URL: database.url })
    await fillIn(app, {
      texts: {
        en: { name: 'Merino crew-neck', description: 'Fine knit.' },
        fr: { name: 'Pull en mérinos', description: '' },
        ar: { description: 'حياكة ناعمة.' },
      },
      colours: [
        {
          texts: { en: { name: 'Navy' }, fr: { name: 'Marine' } },
          variants: [
            { size: 'L', code: 'CREW-NAVY-L', amount: 5900 },
            { size: 'S', code: 'CREW-NAVY-S', amount: 6400 },
          ],
        },
        {
          texts: { en: { name: 'Sand' }, fr: { name: '  ' } },
          variants: [{ size: 'S', code: 'CREW-SAND-S', amount: 5500 }],
        },
      ],
    })
    await fillIn(app, plainProduct('Kaftan قفطان'))
  })
  afterAll(() => app.close())

  const ask = (path: string) => app.inject(`/api/shop/products${path}`)

  it('gives one colour in full, its sizes from small to large, and the other colours by name', async () => {
    const answer = await ask('/merino-crew-neck-navy?language=en')

    expect(answer.statusCode).toBe(200)
    expect(answer.json()).toEqual({
      name: 'Merino crew-neck',
      description: 'Fine knit.',
      colour: {
        address: 'merino-crew-neck-navy',
        name: 'Navy',
        lowestPrice: eur(5900),
        samePrice: false,
        variants: [
          { size: 'S', code: 'CREW-NAVY-S', price: eur(6400) },
          { size: 'L', code: 'CREW-NAVY-L', price: eur(5900) },
        ],
      },
      otherColours: [{ address: 'merino-crew-neck-sand', name: 'Sand' }],
      mainLanguage: 'en',
      inMainLanguage: [],
    })
  })

  it('takes a missing text from the main language, field by field, and names the field', async () => {
    const french = (await ask('/merino-crew-neck-navy?language=fr')).json<Record<string, unknown>>()
    const arabic = (await ask('/merino-crew-neck-navy?language=ar')).json<Record<string, unknown>>()

    expect(french).toMatchObject({ name: 'Pull en mérinos', description: 'Fine knit.', colour: { name: 'Marine' } })
    expect(french.inMainLanguage).toEqual(['/description', '/otherColours/0/name'])
    expect(arabic).toMatchObject({ name: 'Merino crew-neck', description: 'حياكة ناعمة.', colour: { name: 'Navy' } })
    expect(arabic.inMainLanguage).toEqual(['/name', '/colour/name', '/otherColours/0/name'])
  })

  it('finds a product at an address with letters of another alphabet', async () => {
    const answer = await ask(`/${encodeURIComponent('kaftan-قفطان-navy')}?language=ar`)

    expect(answer.statusCode).toBe(200)
    expect(answer.json()).toMatchObject({ colour: { address: 'kaftan-قفطان-navy', samePrice: true } })
  })

  it('lists the newest product first, each colour with its address and its lowest price', async () => {
    const answer = await ask('?language=fr')

    expect(answer.statusCode).toBe(200)
    expect(answer.json()).toEqual({
      page: 1,
      size: 24,
      total: 2,
      products: [
        {
          name: 'Kaftan قفطان',
          colours: [{ address: 'kaftan-قفطان-navy', name: 'Navy', lowestPrice: eur(5900), samePrice: true }],
        },
        {
          name: 'Pull en mérinos',
          colours: [
            { address: 'merino-crew-neck-navy', name: 'Marine', lowestPrice: eur(5900), samePrice: false },
            { address: 'merino-crew-neck-sand', name: 'Sand', lowestPrice: eur(5500), samePrice: true },
          ],
        },
      ],
      mainLanguage: 'en',
      inMainLanguage: ['/products/0/name', '/products/0/colours/0/name', '/products/1/colours/1/name'],
    })
  })

  it('cuts the list into pages', async () => {
    const second = await ask('?language=en&page=2&size=1')
    const third = await ask('?language=en&page=3&size=1')

    expect(second.json()).toMatchObject({ page: 2, size: 1, total: 2, products: [{ name: 'Merino crew-neck' }] })
    expect(third.json()).toMatchObject({ page: 3, total: 2, products: [] })
  })

  it.each(['merino-crew-neck', '%00', 'navy%2Fblue'])(
    'answers 404 for %s, an address that no colour has',
    async (address) => {
      const answer = await ask(`/${address}?language=en`)

      expect(answer.statusCode).toBe(404)
      expect(answer.headers['content-type']).toMatch(/^application\/problem\+json/)
      expect(answer.json()).toMatchObject({ type: 'about:blank', status: 404 })
    },
  )

  it('finds a product with a long name, and answers 414 for an address longer than any product has', async () => {
    await fillIn(app, plainProduct('قميص قطني طويل '.repeat(12).trim()))
    const { rows } = await database.pool.query<{ address: string }>(
      'SELECT address FROM colour ORDER BY id DESC LIMIT 1',
    )

    expect((await ask(`/${encodeURIComponent(rows[0]!.address)}?language=en`)).statusCode).toBe(200)
    const tooLong = await ask(`/${'x'.repeat(101)}?language=en`)
    expect(tooLong.statusCode).toBe(414)
    expect(tooLong.headers['content-type']).toMatch(/^application\/problem\+json/)
  })

  it('shows no colour without an address, although it has a price: not on a page, and not in the list', async () => {
    const colour = (name: string) => ({
      texts: { en: { name } },
      variants: [{ size: 'M', code: `CAPE-${name}`, amount: 5900 }],
    })
    await fillIn(app, plainProduct('Cape', { colours: [colour('Navy'), colour('Sand')] }))
    const takeAddress = (address: string) =>
      database.pool.query('UPDATE colour SET address = NULL WHERE address = $1', [address])
    const list = async () => (await ask('?language=en&size=1')).json<{ total: number; products: unknown[] }>()
    const { total, products } = await list()
    expect(products).toMatchObject([{ colours: [{ address: 'cape-navy' }, { address: 'cape-sand' }] }])

    await takeAddress('cape-sand')
    expect((await ask('/cape-navy?language=en')).json()).toMatchObject({ colour: { name: 'Navy' }, otherColours: [] })
    expect(await list()).toMatchObject({ total, products: [{ name: 'Cape', colours: [{ address: 'cape-navy' }] }] })

    // Without any address the whole product goes, and the page of the list is filled with the next one.
    await takeAddress('cape-navy')
    expect((await ask('/cape-navy?language=en')).statusCode).toBe(404)
    const without = await list()
    expect(without).toMatchObject({ total: total - 1, products: [{}] })
    expect(without.products).not.toMatchObject([{ name: 'Cape' }])
  })

  it.each([
    { path: '', fields: [{ field: 'language', code: 'missing' }] },
    { path: '?language=de', fields: [{ field: 'language', code: 'unknown' }] },
    { path: '/merino-crew-neck-navy', fields: [{ field: 'language', code: 'missing' }] },
    { path: '?language=en&page=0', fields: [{ field: 'page', code: 'too-small' }] },
    { path: '?language=en&page=1.5', fields: [{ field: 'page', code: 'not-a-whole-number' }] },
    {
      path: '?language=de&page=two&size=101',
      fields: [
        { field: 'language', code: 'unknown' },
        { field: 'page', code: 'not-a-whole-number' },
        { field: 'size', code: 'too-large' },
      ],
    },
  ])('answers 400 and names each wrong parameter: "$path"', async ({ path, fields }) => {
    const answer = await ask(path)

    expect(answer.statusCode).toBe(400)
    expect(answer.headers['content-type']).toMatch(/^application\/problem\+json/)
    expect(answer.json()).toMatchObject({ type: '/problems/wrong-value', title: 'Bad Request', status: 400, fields })
  })
})
