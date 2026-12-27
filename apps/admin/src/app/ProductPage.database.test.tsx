// The way of a product from the form into PostgreSQL and back: its texts, its colours, its version, and a refusal at its
// field. No answer of the API is written by hand here.
import { createMemoryHistory, RouterProvider } from '@tanstack/react-router'
import { cleanup, configure, fireEvent, render, screen, within } from '@testing-library/react'
import { adminProductsList, adminProductsOne, adminProductsSave } from '@ziwishop/api-client'
import { createTranslator } from 'use-intl/core'
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, test, vi } from 'vitest'
import { startApi } from '../../../api/test/support/running-api.mjs'
import { api } from '../lib/api'
import { languages, rememberLanguage, type Language } from './languages'
import { createAppRouter } from './router'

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
      render(<RouterProvider router={createAppRouter(createMemoryHistory({ initialEntries: ['/products/new'] }))} />)
      await type('name', 'en', ' Kaftan ')
      await press(t('Form.save'))
      expect(await screen.findByRole('heading', { level: 1, name: 'Kaftan' })).toBeDefined()
      const { data: all } = await adminProductsList({ client: api, throwOnError: true })
      expect(all.products).toHaveLength(1)
      const { id } = all.products[0]!
      const kept = async () => (await adminProductsOne({ client: api, path: { id }, throwOnError: true })).data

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
      await adminProductsSave({ client: api, path: { id }, body: { version, texts, colours }, throwOnError: true })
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
    })
  },
)
