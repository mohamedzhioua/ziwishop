// The way of a size guide from the form into PostgreSQL and back, and the way of a refusal to its cell. No answer of the API
// is written by hand here.
import { createMemoryHistory, RouterProvider } from '@tanstack/react-router'
import { cleanup, configure, fireEvent, render, screen, within } from '@testing-library/react'
import { adminSizeGuidesList, adminSizeGuidesSave, adminSizesSave } from '@ziwishop/api-client'
import { createTranslator } from 'use-intl/core'
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, test, vi } from 'vitest'
import { shop } from '../first-shop'
import { startApi } from '../../../api/test/support/running-api.mjs'
import { api } from '../lib/api'
import { languages, rememberLanguage } from './languages'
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
  'a size guide, from the database',
  { skip: running === null }, // no database answers
  () => {
    beforeAll(async () => {
      api.setConfig({ baseUrl: running!.origin })
      const sizes = [{ name: 'S' }, { name: 'M' }]
      await adminSizesSave({ client: api, path: { shop }, body: { sizes }, throwOnError: true })
    })
    afterAll(() => running!.close())

    const press = async (name: string) => fireEvent.click(await screen.findByRole('button', { name }))
    const type = (field: HTMLElement, value: string) => fireEvent.change(field, { target: { value } })
    const nameIn = async (group: string) =>
      within(await screen.findByRole('group', { name: group })).getByRole('textbox', { name: 'English' })
    const cell = (name: string, description?: string) =>
      screen.findByRole<HTMLInputElement>('textbox', { name, description })

    test('keeps what was typed, marks a number that is none, and notices what somebody else wrote', async () => {
      rememberLanguage('en')
      const history = createMemoryHistory({ initialEntries: ['/content/size-guides/new'] })
      render(<RouterProvider router={createAppRouter(history)} />)
      type(await nameIn(t('Product.name')), 'Knitwear')
      await press(t('Measures.add'))
      type(await nameIn(t('Measures.measure', { place: 1 })), 'Chest')
      for (const name of ['S', 'M']) fireEvent.click(await screen.findByRole('checkbox', { name }))
      type(await cell('S Chest'), '52,5')
      type(await cell('M Chest'), '54 or so')
      await press(t('Form.save'))
      const how = t('SizeGuides.notANumber', { example: '52.5' })
      expect((await cell('M Chest', how)).value).toBe('54 or so')

      type(await cell('M Chest'), '')
      await press(t('Form.save'))
      await screen.findByRole('heading', { level: 1, name: 'Knitwear' })
      expect((await cell('S Chest')).value).toBe('52.5')
      const read = async () => {
        const { data } = await adminSizeGuidesList({ client: api, path: { shop }, throwOnError: true })
        return data.sizeGuides[0]!
      }
      const { id, version, texts, measures } = await read()
      expect(measures[0]!.measurements.map(({ millimetres }) => millimetres)).toEqual([525, null])

      // Somebody else saves it meanwhile.
      const theirs = texts.map((text) => ({ ...text, name: text.name && 'Jumpers' }))
      await adminSizeGuidesSave({
        client: api,
        path: { shop, id },
        body: { version, texts: theirs, measures },
        throwOnError: true,
      })
      type(await cell('M Chest'), '54')
      await press(t('Form.save'))
      await screen.findByText(t('Form.changed'))
      expect((await cell('M Chest')).value).toBe('54')

      await press(t('Form.openNew'))
      await screen.findByRole('heading', { level: 1, name: 'Jumpers' })
      type(await cell('M Chest'), '54')
      await press(t('Form.save'))
      await screen.findByText(t('Form.saved'))
      expect((await read()).measures[0]!.measurements.map(({ millimetres }) => millimetres)).toEqual([525, 540])
    })
  },
)
