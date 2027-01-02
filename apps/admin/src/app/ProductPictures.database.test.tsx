// A picture on its way from the field into PostgreSQL and the folder of the API, and back onto the page: sent, refused, sorted,
// described and taken away. No answer of the API is written by hand here.
import { createMemoryHistory, RouterProvider } from '@tanstack/react-router'
import { cleanup, configure, fireEvent, render, screen, within } from '@testing-library/react'
import { adminProductsAdd, adminProductsOne, adminProductsSave } from '@ziwishop/api-client'
import { createTranslator } from 'use-intl/core'
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, test, vi } from 'vitest'
import { shop } from '../first-shop'
import { chosenFile, photograph } from '../../../api/test/support/chosen-file.mjs'
import { startApi } from '../../../api/test/support/running-api.mjs'
import { api } from '../lib/api'
import { languages, rememberLanguage } from './languages'
import { createAppRouter } from './router'

const running = await startApi()
const t = createTranslator({ locale: 'en', messages: languages.en.texts })

// Asks the network, and the whole check may keep the computer busy.
configure({ asyncUtilTimeout: 30_000 })
vi.setConfig({ testTimeout: 90_000, hookTimeout: 60_000 })

beforeEach(() => {
  vi.stubGlobal('scrollTo', vi.fn())
  // jsdom knows the element and neither of its functions.
  Object.assign(HTMLDialogElement.prototype, {
    showModal(this: HTMLDialogElement) {
      this.open = true
    },
    close(this: HTMLDialogElement, answer = '') {
      this.open = false
      this.returnValue = answer
      this.dispatchEvent(new Event('close'))
    },
  })
})
afterEach(() => {
  cleanup()
  localStorage.clear()
  vi.unstubAllGlobals()
})

describe(
  'the pictures of a product, from the database',
  { skip: running === null }, // no database answers
  () => {
    beforeAll(() => {
      api.setConfig({ baseUrl: running!.origin })
    })
    afterAll(() => running!.close())

    test('arrive one after the other, are sorted and described in one save, and go for good', async () => {
      const names = (name: string) => (['ar', 'fr', 'en'] as const).map((language) => ({ language, name }))
      const texts = names('Kaftan').map((text) => ({ ...text, description: null }))
      const { data: added } = await adminProductsAdd({
        client: api,
        path: { shop },
        body: { texts },
        throwOnError: true,
      })
      const { id } = added
      const body = { version: 1, texts, colours: [{ texts: names('Navy'), variants: [] }] }
      await adminProductsSave({ client: api, path: { shop, id }, body, throwOnError: true })
      const kept = async () => {
        const { data } = await adminProductsOne({ client: api, path: { shop, id }, throwOnError: true })
        return data.colours[0]!.pictures
      }

      rememberLanguage('en')
      const history = createMemoryHistory({ initialEntries: [`/products/${id}`] })
      render(<RouterProvider router={createAppRouter(history)} />)
      const part = within(await screen.findByRole('group', { name: t('Pictures.title') }))
      const files = [
        chosenFile('front.jpg', 'image/jpeg', photograph),
        chosenFile('letter.jpg'),
        chosenFile('logo.svg', 'image/svg+xml', '<svg xmlns="http://www.w3.org/2000/svg"/>'),
        chosenFile('back.jpg', 'image/jpeg', photograph),
      ]
      fireEvent.change(part.getByLabelText(t('Pictures.add')), { target: { files } })
      await part.findByText(t('Pictures.added', { added: 2, total: 4 }))
      for (const name of ['letter.jpg', 'logo.svg']) {
        expect(part.getByText(t('Pictures.not-a-picture', { name: `\u2068${name}\u2069` }))).toBeDefined()
      }
      const [first, second] = await kept()
      const shown = () => part.queryAllByRole<HTMLImageElement>('img').map(({ src }) => src)
      const fileOf = (picture?: { id: string }) => `${running!.origin}/api/admin/ziwi/pictures/${picture!.id}/400.webp`
      expect(shown()).toEqual([fileOf(first), fileOf(second)])
      expect((await fetch(shown()[0]!)).headers.get('content-type')).toBe('image/webp')

      fireEvent.click(part.getByRole('button', { name: t('Pictures.up', { place: 2 }) }))
      fireEvent.click(part.getByRole('button', { name: t('Pictures.textOf', { place: 1 }) }))
      fireEvent.change(part.getByRole('textbox', { name: 'Français' }), { target: { value: ' De dos ' } })
      fireEvent.click(screen.getByRole('button', { name: t('Form.save') }))
      await screen.findByText(t('Form.saved'))
      expect((await kept()).map(({ id, texts }) => [id, ...texts.map(({ text }) => text)])).toEqual([
        [second!.id, null, 'De dos', null],
        [first!.id, null, null, null],
      ])

      fireEvent.click(part.getByRole('button', { name: t('Pictures.takeAway', { place: 1 }) }))
      fireEvent.click(await screen.findByRole('button', { name: t('Pictures.confirm') }))
      await vi.waitFor(() => expect(shown()).toEqual([fileOf(first)]), { timeout: 30_000 })
      expect(await kept()).toMatchObject([{ id: first!.id }])
      expect((await fetch(fileOf(second))).status).toBe(404)
    })
  },
)
