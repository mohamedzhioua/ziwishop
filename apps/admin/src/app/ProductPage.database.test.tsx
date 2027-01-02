// The way of a product from the form into PostgreSQL and back: its texts, its colours, their sizes, its facts, its version, a
// refusal at its field, into the shop and out of it, and its pieces. No answer of the API is written by hand here.
import { createMemoryHistory, RouterProvider } from '@tanstack/react-router'
import { cleanup, configure, fireEvent, render, screen, within } from '@testing-library/react'
import {
  adminProductsAdd,
  adminProductsList,
  adminProductsOne,
  adminProductsSave,
  adminSizesSave,
  adminStockChange,
  adminStockHistory,
} from '@ziwishop/api-client'
import { createTranslator } from 'use-intl/core'
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, test, vi } from 'vitest'
import { startApi } from '../../../api/test/support/running-api.mjs'
import { api } from '../lib/api'
import { languages, rememberLanguage, type Language } from './languages'
import { createAppRouter } from './router'

const shop = 'ziwi'

const running = await startApi()
const t = createTranslator({ locale: 'en', messages: languages.en.texts })

// Asks the network, and the whole check may keep the computer busy.
configure({ asyncUtilTimeout: 20_000 })
vi.setConfig({ testTimeout: 60_000, hookTimeout: 60_000 })

beforeEach(() => {
  vi.stubGlobal('scrollTo', vi.fn())
})
afterEach(() => {
  cleanup()
  localStorage.clear()
  vi.unstubAllGlobals()
})

describe(
  'the page of a product, from the database',
  { skip: running === null }, // no database answers
  () => {
    beforeAll(() => {
      api.setConfig({ baseUrl: running!.origin })
    })
    afterAll(() => running!.close())

    const field = async (kind: 'name' | 'description', language: Language, description?: string) =>
      within(await screen.findByRole('group', { name: t(`Product.${kind}`) })).findByRole<HTMLInputElement>('textbox', {
        name: languages[language].name,
        description,
      })
    const type = async (kind: 'name' | 'description', language: Language, value: string) =>
      fireEvent.change(await field(kind, language), { target: { value } })
    const press = async (name: string) => fireEvent.click(await screen.findByRole('button', { name }))

    test('keeps a new product with its name alone, then each text in its language, and notices another save', async () => {
      rememberLanguage('en')
      render(
        <RouterProvider router={createAppRouter(createMemoryHistory({ initialEntries: ['/ziwi/products/new'] }))} />,
      )
      await type('name', 'en', ' Kaftan ')
      await press(t('Form.save'))
      expect(await screen.findByRole('heading', { level: 1, name: 'Kaftan' })).toBeDefined()
      const { data: all } = await adminProductsList({ client: api, path: { shop }, throwOnError: true })
      expect(all.products).toHaveLength(1)
      const { id } = all.products[0]!
      const kept = async () => (await adminProductsOne({ client: api, path: { shop, id }, throwOnError: true })).data

      await type('name', 'ar', 'قفطان')
      await type('description', 'fr', 'En coton.\nLong.')
      await press(t('Form.save'))
      expect(await screen.findByText(t('Form.saved'))).toBeDefined()
      const opened = await kept()
      expect(opened).toMatchObject({
        version: 2,
        texts: [
          { language: 'ar', name: 'قفطان', description: null },
          { language: 'fr', name: null, description: 'En coton.\nLong.' },
          { language: 'en', name: 'Kaftan', description: null },
        ],
      })

      await type('name', 'en', ' ')
      await press(t('Form.save'))
      const reasons = `${t('Product.mainLanguage')} ${t('Product.missing')} ${t('FieldCode.missing')}`
      expect((await field('name', 'en', reasons)).ariaInvalid).toBe('true')

      const { version, texts, colours } = opened
      await adminProductsSave({
        client: api,
        path: { shop, id },
        body: { version, texts, colours },
        throwOnError: true,
      })
      await type('name', 'en', 'Long kaftan')
      await press(t('Form.save'))
      expect(await screen.findByText(t('Form.changed'))).toBeDefined()
      expect((await field('name', 'en')).value).toBe('Long kaftan')
      expect(await kept()).toEqual({ ...opened, version: 3 })

      await press(t('Form.openNew'))
      expect(await screen.findByDisplayValue('Kaftan')).toBeDefined()
      expect((await field('description', 'fr')).value).toBe('En coton.\nLong.')

      const typeColour = async (place: number, language: Language, value: string) => {
        const group = await screen.findByRole('group', { name: t('Colours.colour', { place }) })
        const field = within(group).getByRole('textbox', { name: languages[language].name })
        fireEvent.change(field, { target: { value } })
      }
      await press(t('Colours.add'))
      await typeColour(1, 'en', ' Navy ')
      await press(t('Colours.add'))
      await typeColour(2, 'en', 'White')
      await typeColour(2, 'ar', 'أبيض')
      await press(t('Colours.up', { place: 2 }))
      await press(t('Form.save'))
      expect(await screen.findByText(t('Form.saved'))).toBeDefined()
      const names = (await kept()).colours.map(({ texts }) => texts.map(({ name }) => name))
      expect(names).toEqual([
        ['أبيض', null, 'White'],
        [null, null, 'Navy'],
      ])

      const list = await adminSizesSave({
        client: api,
        path: { shop },
        body: { sizes: [{ name: 'S' }] },
        throwOnError: true,
      })
      const sizeId = list.data.sizes[0]!.id
      const { data: coat } = await adminProductsAdd({
        client: api,
        path: { shop },
        body: { texts: opened.texts },
        throwOnError: true,
      })
      const prices = coat.currencies.map((currency) => ({ currency, amount: 19990 }))
      const taken = { texts: opened.texts, variants: [{ sizeId, code: 'KFT-S', prices }] }
      const body = { version: coat.version, texts: coat.texts, colours: [taken] }
      await adminProductsSave({ client: api, path: { shop, id: coat.id }, body, throwOnError: true })

      // Whoever comes back to the page makes it ask again.
      window.dispatchEvent(new Event('visibilitychange'))
      const white = within(await screen.findByRole('group', { name: t('Colours.colour', { place: 1 }) }))
      fireEvent.click(await white.findByRole('checkbox', { name: 'S' }))
      const inSmall = (column: string, description?: string) =>
        white.findByRole<HTMLInputElement>('textbox', { name: `${column} S`, description })
      const code = t('Products.code')
      const [inDinar, inEuro, inPound] = [
        t('Variants.price', { currency: 'TND' }),
        t('Variants.price', { currency: 'EUR' }),
        t('Variants.price', { currency: 'GBP' }),
      ]
      fireEvent.change(await inSmall(code), { target: { value: ' kft-white-s ' } })
      fireEvent.change(await inSmall(inDinar), { target: { value: '199,5' } })
      fireEvent.change(await inSmall(inEuro), { target: { value: '59,90' } })
      await press(t('Form.save'))
      expect((await inSmall(inPound, t('FieldCode.missing'))).ariaInvalid).toBe('true')

      fireEvent.change(await inSmall(inPound), { target: { value: '52' } })
      fireEvent.change(await inSmall(code), { target: { value: ' kft-s ' } })
      await press(t('Form.save'))
      expect((await inSmall(code, t('FieldCode.taken'))).ariaInvalid).toBe('true')
      expect((await inSmall(inEuro)).value).toBe('59,90')

      fireEvent.change(await inSmall(code), { target: { value: 'kft-white-s' } })
      await press(t('Form.save'))
      expect(await screen.findByText(t('Form.saved'))).toBeDefined()
      const keptPrices = [
        { currency: 'TND', amount: 199_500 },
        { currency: 'EUR', amount: 5990 },
        { currency: 'GBP', amount: 5200 },
      ]
      expect((await kept()).colours.map(({ variants }) => variants)).toMatchObject([
        [{ sizeId, code: 'KFT-WHITE-S', prices: keptPrices }],
        [],
      ])
      expect((await inSmall(code)).value).toBe('KFT-WHITE-S')
      expect((await inSmall(inDinar)).value).toBe('199.500')

      // Without a picture there is nothing to show. The first one is enough, and the page need not be opened again for it.
      await press(t('InShop.show'))
      expect(await screen.findByText(t('InShop.needsColour'))).toBeDefined()
      await running!.addPicture((await kept()).colours[0]!.id)
      await press(t('InShop.show'))
      expect(await screen.findByText(t('InShop.shown'))).toBeDefined()
      // The page that is open can still save it. This was its last size.
      fireEvent.click(await white.findByRole('checkbox', { name: `${t('Variants.noLongerSold')} S` }))
      await press(t('Form.save'))
      expect(await screen.findByText(t('ProductState.nothingToShow'))).toBeDefined()
      expect(await kept()).toMatchObject({
        state: 'in-shop',
        colours: [
          { missing: ['size-for-sale'], variants: [{ code: 'KFT-WHITE-S', forSale: false }] },
          { missing: ['size-for-sale', 'picture'] },
        ],
      })

      await press(t('InShop.hide'))
      expect(await screen.findByText(t('InShop.hidden'))).toBeDefined()
      await press(t('InShop.show'))
      expect(await screen.findByText(t('InShop.needsColour'))).toBeDefined()
      expect((await kept()).state).toBe('hidden')

      // Its last size is no longer sold, and its pieces are still there. What happens to them is no save of the product.
      const { version: saved, stock: lines } = await kept()
      const { variantId } = lines[0]!
      expect(lines).toEqual([{ variantId, pieces: 0, promised: 0, lowLevel: 2 }])
      const stock = within(await screen.findByRole('region', { name: t('Stock.title') }))
      const say = (reason: 'received' | 'counted', pieces: string) => {
        fireEvent.click(stock.getByRole('radio', { name: t(`Stock.${reason}`) }))
        const name = `${t(`Stock.${reason}`)} White S`
        fireEvent.change(stock.getByRole('textbox', { name }), { target: { value: pieces } })
        saveStock()
      }
      const saveStock = () => fireEvent.click(stock.getByRole('button', { name: t('Form.save') }))
      say('received', '5')
      await stock.findByText(t('Form.saved'))
      expect(stock.getByRole('cell', { name: '5' })).toBeDefined()

      const damaged = { reason: 'damaged' as const, lines: [{ variantId, pieces: 2 }] }
      await adminStockChange({ client: api, path: { shop }, body: damaged, throwOnError: true })
      say('counted', '4')
      await stock.findByText(t('Stock.changed', { pieces: '3' }))
      saveStock()
      await stock.findByText(t('Form.saved'))
      expect(await kept()).toMatchObject({ version: saved, stock: [{ variantId, pieces: 4 }] })
      const { data: history } = await adminStockHistory({ client: api, path: { shop, variantId }, throwOnError: true })
      expect(history.lines).toMatchObject([
        { reason: 'counted', change: 1, piecesAfter: 4 },
        { reason: 'damaged', change: -2, piecesAfter: 3 },
        { reason: 'received', change: 5, piecesAfter: 5 },
      ])
    })

    test('keeps the facts of a product, and says at the shares when they do not make 100', async () => {
      const texts = (['ar', 'fr', 'en'] as const).map((language) => ({ language, name: 'Cape', description: null }))
      const { id } = (await adminProductsAdd({ client: api, path: { shop }, body: { texts }, throwOnError: true })).data
      rememberLanguage('en')
      const history = createMemoryHistory({ initialEntries: [`/ziwi/products/${id}`] })
      render(<RouterProvider router={createAppRouter(history)} />)
      await press(t('Facts.add-fabric'))
      fireEvent.change(screen.getByRole('combobox', { name: t('Facts.fibre', { place: 1 }) }), {
        target: { value: 'silk' },
      })
      const share = (description?: string) =>
        screen.findByRole('textbox', { name: t('Facts.percent', { place: 1 }), description })
      fireEvent.change(await share(), { target: { value: '90' } })
      await press(t('Form.save'))
      fireEvent.change(await share(t('FieldCode.not-100-percent')), { target: { value: '100' } })
      fireEvent.change(screen.getByRole('combobox', { name: t('Facts.origin') }), { target: { value: 'TN' } })
      await press(t('Form.save'))

      expect(await screen.findByText(t('Form.saved'))).toBeDefined()
      const { data: kept } = await adminProductsOne({ client: api, path: { shop, id }, throwOnError: true })
      expect(kept.facts).toMatchObject({ fabric: [{ fibre: 'silk', percent: 100 }], lining: [], origin: 'TN' })
    })
  },
)
