import type { NestFastifyApplication } from '@nestjs/platform-fastify'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { fillIn } from '../src/fill-in.js'
import { LANGUAGES } from '../src/languages.js'
import { plainProduct, startApp } from './support/app.js'
import { useDatabase } from './support/database.js'

interface Category {
  id: string
}
interface Entry {
  address: string
  name: string
}
interface Frame {
  menu: { hasNew: boolean; categories: (Entry & { below: Entry[] })[] }
  inMainLanguage: string[]
}

// What a buyer sees of it is the test S1-S7-menu-from-categories of the shop front.
describe('the frame of a page', { tags: ['database'] }, () => {
  const { url, pool } = useDatabase()
  let app: NestFastifyApplication
  let ofAnEmptyShop: Frame

  const ask = (query: string) => app.inject(`/api/shop/ziwi/frame${query}`)
  const frame = async (country: string, language = 'en') => {
    const answer = await ask(`?country=${country}&language=${language}`)
    expect(answer.statusCode).toBe(200)
    return answer.json<Frame>()
  }
  /** The menu in one line for each entry of the first level: `women: women-coats women-dresses`. */
  const menu = async (country: string) =>
    (await frame(country)).menu.categories.map(({ address, below }) =>
      `${address}: ${below.map(({ address }) => address).join(' ')}`.trim(),
    )
  const change = (statement: string, name: string) =>
    pool.query(statement.replace('THIS', '(SELECT product_id FROM product_text WHERE name = $1)'), [name])

  beforeAll(async () => {
    app = await startApp({ DATABASE_URL: url })
    ofAnEmptyShop = await frame('fr')
    const make = async (names: { en: string; fr?: string }, above?: Category) => {
      const texts = LANGUAGES.map((language) => ({ language, name: { ar: null, ...names }[language] ?? null }))
      const payload = { parentId: above?.id ?? null, texts }
      return (await app.inject({ method: 'POST', url: '/api/admin/ziwi/categories', payload })).json<Category>()
    }
    const women = await make({ en: 'Women', fr: 'Femme' })
    const men = await make({ en: 'Men' })
    await make({ en: 'Children' })
    const dresses = await make({ en: 'Dresses', fr: 'Robes' }, women)
    const coats = await make({ en: 'Coats' }, women)
    await make({ en: 'Skirts' }, women)
    const summer = await make({ en: 'Summer' }, dresses)

    // The kaftan is in a smaller group only. No country but France sells the parka, and nobody has shown the cap.
    for (const [name, category] of [
      ['Kaftan', summer],
      ['Parka', coats],
      ['Shirt', men],
      ['Cap', men],
    ] as const) {
      await fillIn(app, plainProduct(name))
      await change(`INSERT INTO product_in_category (product_id, category_id) VALUES (THIS, '${category.id}')`, name)
    }
    await change(`UPDATE product SET is_shown = false WHERE id = THIS`, 'Cap')
    await change(
      `DELETE FROM price WHERE currency <> 'EUR'
         AND variant_id IN (SELECT v.id FROM variant v JOIN colour c ON c.id = v.colour_id WHERE c.product_id = THIS)`,
      'Parka',
    )
    for (const name of ['Kaftan', 'Shirt', 'Cap']) {
      await change(`UPDATE product SET first_shown_at = now() - interval '31 days' WHERE id = THIS`, name)
    }
  }, 30_000)
  afterAll(() => app.close())

  it('has the first two levels of the categories as its menu, in the order of staff', async () => {
    const answer = await ask('?country=fr&language=fr')

    expect(answer.statusCode).toBe(200)
    expect(answer.json()).toEqual({
      menu: {
        hasNew: true,
        categories: [
          {
            address: 'women',
            name: 'Femme',
            below: [
              { address: 'women-dresses', name: 'Robes' },
              { address: 'women-coats', name: 'Coats' },
            ],
          },
          { address: 'men', name: 'Men', below: [] },
        ],
      },
      // Nobody has written one. What staff write there stands in bar.test.ts.
      bar: null,
      mainLanguage: 'en',
      inMainLanguage: ['/menu/categories/0/below/1/name', '/menu/categories/1/name'],
    })
  })

  it('has an entry only where it leads to a product that this country sells, and so for New', async () => {
    expect(await menu('fr')).toEqual(['women: women-dresses women-coats', 'men:'])
    expect(await menu('gb')).toEqual(['women: women-dresses', 'men:'])
    // The parka alone is new.
    expect((await frame('fr')).menu.hasNew).toBe(true)
    expect((await frame('tn')).menu.hasNew).toBe(false)

    await change(`UPDATE product SET is_shown = false WHERE id = THIS`, 'Shirt')
    expect(await menu('gb')).toEqual(['women: women-dresses'])
    await change(`UPDATE product SET is_shown = true WHERE id = THIS`, 'Shirt')
  })

  it('has a menu without an entry while the shop is empty', () => {
    expect(ofAnEmptyShop.menu).toEqual({ hasNew: false, categories: [] })
  })

  it('refuses a question without a country or with an unknown language', async () => {
    const answer = await ask('?language=de')

    expect(answer.statusCode).toBe(400)
    expect(answer.json()).toMatchObject({
      fields: [
        { field: 'country', code: 'missing' },
        { field: 'language', code: 'unknown' },
      ],
    })
  })
})
