import { createBrowserHistory, createMemoryHistory, RouterProvider } from '@tanstack/react-router'
import { act as inReact, cleanup, configure, fireEvent, render, screen, within } from '@testing-library/react'
import type { AdminOrder, NoteLook, OrderNote } from '@ziwishop/api-client'
import { createFormatter, createTranslator } from 'use-intl/core'
import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest'
import { languages, rememberLanguage, type Language } from './languages'
import './OrderPage'
import { createAppRouter } from './router'

const SOON = { timeout: 10_000 }
configure({ asyncUtilTimeout: SOON.timeout })
vi.setConfig({ testTimeout: 30_000 })

const nothing = { amount: 0, currency: 'TND' } as const
const order: AdminOrder = {
  ...{ id: 'id-one', number: '2345-6789', orderedAt: '2026-12-30T14:05:00.000Z', country: 'tn', language: 'ar' },
  ...{ tabs: ['to-send'], waits: null, paymentState: 'waiting', deliveryState: 'not-sent', acts: [], next: null },
  ...{ confirmedAt: null, cancelledAt: null, cancelReason: null, lines: [], returnRule: null, history: [] },
  costs: { pieces: nothing, delivery: nothing, total: nothing },
  address: {
    ...{ email: 'amal@example.com', name: 'أمل مثال', phone: null, addressLine1: '12 rue Exemple' },
    ...{ addressLine2: null, postcode: null, town: 'Exempleville' },
  },
}
const forStaff: OrderNote = { id: 'n1', writtenAt: '2026-12-30T15:00:00.000Z', text: 'اتصلت\nمرتين', email: null }
const forCustomer = (email: NonNullable<OrderNote['email']>): OrderNote => ({
  ...{ id: 'n2', writtenAt: '2026-12-30T16:00:00.000Z', text: 'We called you.', email },
})
const page =
  '<!doctype html><html><head><title>x</title></head><body><a href="https://parcel.example">x</a></body></html>'
const looked = (seen = 'mark-1'): NoteLook => ({
  ...{ to: 'amal@example.com', language: 'ar', subject: 'بخصوص طلبك', html: page, text: 'x', seen },
})

let now: { order: AdminOrder; notes: OrderNote[] }
/** What the API says to a note: the last part of the address, and the body. */
const post = vi.fn<(name: string, body: { key: string; text: string; seen?: string }) => Promise<Response>>()
const list = vi.fn<() => Promise<Response> | undefined>()

const answer = (body: object, status = 200) => Promise.resolve(Response.json(body, { status }))
const problem = (status: number, rest: object = {}) =>
  answer({ type: 'about:blank', title: '', status, detail: '', ...rest }, status)
const refused = (field: string, code: string) => problem(409, { type: '/problems/refused', fields: [{ field, code }] })
const noAnswer = () => Promise.reject(new TypeError('Failed to fetch'))
const keeps = (note: OrderNote) => {
  now.notes = [note, ...now.notes]
  return answer(note)
}

beforeEach(() => {
  now = { order, notes: [] }
  vi.stubGlobal('fetch', async (request: Request) => {
    const { pathname } = new URL(request.url)
    if (request.method === 'POST') return post(pathname.split('/').at(-1)!, (await request.json()) as never)
    if (pathname.endsWith('/notes')) return list() ?? answer({ notes: now.notes })
    return answer(pathname.startsWith('/api/admin/ziwi/orders/') ? now.order : { status: 'ok', version: '1.2.3' })
  })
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
  for (const mock of [post, list]) mock.mockReset()
  vi.unstubAllGlobals()
})

/** A new load begins with this event, and so does a tab that is closed. When a page objects to it, the browser asks. */
const browserAsks = () => !window.dispatchEvent(new Event('beforeunload', { cancelable: true }))

describe.each(Object.keys(languages) as Language[])('the notes of an order in %s', (language) => {
  const t = createTranslator({ locale: language, messages: languages[language].texts })
  const format = createFormatter({ locale: language })
  /** The library reads every space of the page as a plain one, also those before the French signs. */
  const plain = (text: string) => text.replaceAll(/\s+/g, ' ').trim()
  const moment = (at: string) =>
    plain(format.dateTime(new Date(at), { dateStyle: 'medium', timeStyle: 'short', numberingSystem: 'latn' }))

  async function open(history = createMemoryHistory({ initialEntries: ['/ziwi/orders/id-one'] })) {
    rememberLanguage(language)
    const router = createAppRouter(history)
    render(<RouterProvider router={router} />)
    await screen.findByRole('region', { name: t('Notes.title') })
    return router
  }
  const notes = () => within(screen.getByRole('region', { name: t('Notes.title') }))
  const field = () => notes().getByRole<HTMLTextAreaElement>('textbox')
  const type = (value: string) => fireEvent.change(field(), { target: { value } })
  const button = (name: string) => notes().getByRole('button', { name: plain(name) })
  const isAwake = (name: string) =>
    vi.waitFor(() => expect(button(name).getAttribute('aria-disabled')).toBe('false'), SOON)
  async function press(name: string) {
    await isAwake(name)
    fireEvent.click(button(name))
  }
  const says = (words: string) => notes().findByText(plain(words))
  const isGone = (words: string) => expect(notes().queryByText(plain(words))).toBeNull()
  const chooseCustomer = () => fireEvent.click(notes().getAllByRole('radio')[1]!)
  /** Types a note for the customer and opens its e-mail. */
  async function lookAt(words: string) {
    chooseCustomer()
    type(words)
    post.mockImplementationOnce(() => answer(looked()))
    await press(t('Notes.look'))
    return await notes().findByTitle<HTMLIFrameElement>(plain(t('Notes.frame')))
  }

  test('lists each with its moment, its kind, and what became of its e-mail', async () => {
    const at = '2026-12-30T16:05:00.000Z'
    for (const email of [
      { state: 'waiting', moment: null },
      { state: 'sent', moment: at },
      { state: 'given-up', moment: at },
    ] as const) {
      now.notes = [forCustomer(email), forStaff]
      await open()
      const [first, second] = (await notes().findAllByRole('listitem')).map((line) => plain(line.textContent))
      expect(first).toBe(
        plain(
          `${t('Notes.customer')} ${moment('2026-12-30T16:00:00.000Z')} We called you. ${t(`Notes.email.${email.state}`)}` +
            (email.moment ? ` ${moment(at)}` : ''),
        ),
      )
      expect(second).toBe(plain(`${t('Notes.staff')} ${moment(forStaff.writtenAt)} ${forStaff.text}`))
      // Its lines stay, and it turns nothing around that stands beside it.
      expect(notes().getByText(/اتصلت/).tagName).toBe('BDI')
      cleanup()
    }
  })

  test('says that there are none, that it waits, and that they could not be loaded', async () => {
    list.mockImplementation(() => new Promise(() => {}))
    await open()
    await says(t('List.loading'))
    cleanup()

    list.mockImplementation(() => problem(500))
    await open()
    await says(t('Notes.failed'))
    // Whoever cannot read the others can still write one.
    expect(field()).toBeDefined()
    list.mockReset()
    fireEvent.click(button(t('List.tryAgain')))
    await says(t('Notes.none'))
    isGone(t('Notes.failed'))
  })

  test('keeps a note for staff alone at one press, also at a double one, and asks for no e-mail', async () => {
    await open()
    await says(t('Notes.none'))
    type('Rang twice')
    let answers: (response: Response) => void = () => {}
    post.mockImplementation(() => new Promise((resolve) => (answers = resolve)))
    await isAwake(t('Notes.keep'))
    const keep = button(t('Notes.keep'))
    // Both before the page is drawn again, as with a fast double click.
    inReact(() => {
      keep.click()
      keep.click()
    })
    await says(t('Orders.working'))
    expect(field().readOnly).toBe(true)
    expect(post.mock.calls).toEqual([['notes', { key: expect.any(String) as string, text: 'Rang twice' }]])

    const note = { ...forStaff, text: 'Rang twice' }
    now.notes = [note]
    await inReact(async () => answers(await answer(note)))
    await says(t('Notes.said.kept'))
    // The second click of a slow double one would send an empty note.
    fireEvent.click(button(t('Notes.keep')))
    expect(post).toHaveBeenCalledTimes(1)
    expect(field().value).toBe('')
    expect(await notes().findAllByRole('listitem')).toHaveLength(1)

    // The next one is another note.
    post.mockImplementation(() => keeps({ ...forStaff, id: 'n3' }))
    type('Rang twice')
    await press(t('Notes.keep'))
    await vi.waitFor(() => expect(post).toHaveBeenCalledTimes(2), SOON)
    expect(post.mock.calls[1]![1].key).not.toBe(post.mock.calls[0]![1].key)
  })

  test('shows the e-mail in a frame that can do nothing, and sends it at a press on another button', async () => {
    await open()
    const frame = await lookAt('We called you.')
    expect(frame.getAttribute('sandbox')).toBe('')
    // A link in it would take the place of the e-mail.
    expect(frame.srcdoc.replace('<base target="_blank" />', '')).toBe(page)
    expect(frame.srcdoc).toContain('<head><base target="_blank" />')
    expect(notes().getByText('amal@example.com').tagName).toBe('BDI')
    expect(notes().getByText('بخصوص طلبك')).toBeDefined()
    expect(post.mock.calls).toEqual([['look', { text: 'We called you.' }]])
    expect(document.activeElement?.textContent).toBe(t('Notes.lookTitle'))

    // The second click of a slow double one: the button to send stands there by now.
    fireEvent.click(button(t('Notes.send')))
    await inReact(() => new Promise((resolve) => setTimeout(resolve)))
    expect(post).toHaveBeenCalledTimes(1)

    post.mockImplementation(() => keeps(forCustomer({ state: 'waiting', moment: null })))
    await press(t('Notes.send'))
    fireEvent.click(button(t('Notes.send')))
    await says(t('Notes.said.onItsWay'))
    expect(post.mock.calls.slice(1)).toEqual([
      ['send', { key: expect.any(String) as string, text: 'We called you.', seen: 'mark-1' }],
    ])
    expect(document.activeElement?.textContent).toBe(plain(t('Notes.said.onItsWay')))
    expect(field().value).toBe('')
    expect((await notes().findAllByRole('listitem')).length).toBe(1)
  })

  test('goes back to the words, and changes who it is for without losing them', async () => {
    await open()
    await lookAt('We called you.')
    await press(t('Notes.back'))
    expect(field().value).toBe('We called you.')
    expect(document.activeElement).toBe(field())
    fireEvent.click(notes().getAllByRole('radio')[0]!)
    expect(field().value).toBe('We called you.')
    expect(notes().queryByRole('button', { name: plain(t('Notes.look')) })).toBeNull()
    expect(button(t('Notes.keep'))).toBeDefined()
  })

  test('looks again when something has changed since, and sends the new mark', async () => {
    await open()
    await lookAt('We called you.')
    post
      .mockImplementationOnce(() => refused('/seen', 'changed'))
      .mockImplementationOnce(() => answer(looked('mark-2')))
    await press(t('Notes.send'))
    await says(t('Notes.said.changed'))
    expect(notes().getByTitle(plain(t('Notes.frame')))).toBeDefined()
    expect(post.mock.calls.map(([name]) => name)).toEqual(['look', 'send', 'look'])
    // It is another e-mail now: nobody sends it by a press that was meant for the one before.
    expect(button(t('Notes.send')).getAttribute('aria-disabled')).toBe('true')

    post.mockImplementation(() => keeps(forCustomer({ state: 'waiting', moment: null })))
    await press(t('Notes.send'))
    await says(t('Notes.said.onItsWay'))
    expect(post.mock.calls.at(-1)![1].seen).toBe('mark-2')
  })

  test('sends the same key again when no answer came, for both kinds', async () => {
    await open()
    type('Rang twice')
    post.mockImplementation(noAnswer)
    await press(t('Notes.keep'))
    await says(t('Notes.said.notCertain'))
    expect(field().value).toBe('Rang twice')
    await press(t('Notes.keep'))
    await vi.waitFor(() => expect(post).toHaveBeenCalledTimes(2), SOON)
    expect(post.mock.calls[1]).toEqual(post.mock.calls[0])

    await says(t('Notes.said.notCertain'))
    post.mockReset()
    await lookAt('We called you.')
    post.mockImplementation(() => problem(500))
    await press(t('Notes.send'))
    await says(t('Notes.said.notCertainEmail'))
    await press(t('Notes.send'))
    await vi.waitFor(() => expect(post).toHaveBeenCalledTimes(3), SOON)
    expect(post.mock.calls[2]).toEqual(post.mock.calls[1])

    // Whoever goes back to the words still reads that the e-mail perhaps goes out.
    await says(t('Notes.said.notCertainEmail'))
    await press(t('Notes.back'))
    expect(field().value).toBe('We called you.')
    await says(t('Notes.said.notCertainEmail'))
    type('We called you twice.')
    isGone(t('Notes.said.notCertainEmail'))
  })

  test('says that the note of before is there when its words were changed, and makes the next one another note', async () => {
    await open()
    type('Rang once')
    post.mockImplementation(noAnswer)
    await press(t('Notes.keep'))
    await says(t('Notes.said.notCertain'))
    type('Rang twice')
    isGone(t('Notes.said.notCertain'))
    post.mockImplementation(() => refused('/key', 'taken'))
    await press(t('Notes.keep'))
    await says(t('Notes.said.taken'))
    expect(field().value).toBe('Rang twice')
    post.mockImplementation(() => keeps(forStaff))
    await press(t('Notes.keep'))
    await says(t('Notes.said.kept'))
    expect(post.mock.calls[2]![1].key).not.toBe(post.mock.calls[1]![1].key)
  })

  test('names what is wrong with the words, at the field, and gives it the keyboard', async () => {
    await open()
    const tooLong = t('Notes.tooLong', { count: format.number(2001), most: format.number(2000) })
    for (const [code, words] of [
      ['missing', t('FieldCode.missing')],
      ['too-long', tooLong],
      ['not-valid', t('FieldCode.not-valid')],
    ] as const) {
      type(code === 'missing' ? '' : 'x'.repeat(2001))
      post.mockImplementation(() => problem(400, { type: '/problems/wrong-value', fields: [{ field: '/text', code }] }))
      await press(t('Notes.keep'))
      const line = await says(words)
      expect(field().getAttribute('aria-invalid')).toBe('true')
      expect(field().getAttribute('aria-describedby')).toBe(line.id)
      expect(document.activeElement).toBe(field())
      type('Rang')
      expect(field().getAttribute('aria-invalid')).toBe('false')
      isGone(words)
    }
  })

  test('says that nothing was kept while the order is being changed, and that an e-mail could not be shown', async () => {
    await open()
    type('Rang twice')
    post.mockImplementation(() => problem(503, { type: '/problems/being-saved' }))
    await press(t('Notes.keep'))
    await says(t('Notes.said.beingSaved'))

    chooseCustomer()
    post.mockImplementation(noAnswer)
    await press(t('Notes.look'))
    await says(t('Notes.said.notShown'))
    expect(field().value).toBe('Rang twice')
  })

  test('has no note to the customer without an address, also when it goes meanwhile', async () => {
    await open()
    await lookAt('We called you.')
    now.order = { ...order, address: null }
    post.mockImplementation(() => problem(409, { type: '/problems/no-address' }))
    await press(t('Notes.send'))
    await says(t('Notes.said.addressGone'))
    await says(t('Notes.noAddress'))
    expect(notes().queryAllByRole('radio')).toEqual([])
    // The words are still there, and can only be kept for staff.
    expect(field().value).toBe('We called you.')
    expect(button(t('Notes.keep'))).toBeDefined()
  })

  test('lets the browser ask at a new load as long as there are typed words', async () => {
    window.history.replaceState(null, '', '/ziwi/orders/id-one')
    const router = await open(createBrowserHistory())
    try {
      expect(browserAsks()).toBe(false)
      type('Rang twice')
      expect(browserAsks()).toBe(true)
      type('')
      expect(browserAsks()).toBe(false)
    } finally {
      router.history.destroy()
    }
  })

  test('asks before typed words are lost, also while the e-mail is looked at, and not once they are kept', async () => {
    const router = await open()
    await lookAt('We called you.')
    void router.navigate({ to: '/reports' })
    const question = await screen.findByRole('alertdialog', { name: plain(t('Notes.leaving')) })
    fireEvent.click(within(question).getByRole('button', { name: t('Form.stay') }))
    await vi.waitFor(() => expect(screen.queryByRole('alertdialog')).toBeNull(), SOON)
    expect(notes().getByTitle(plain(t('Notes.frame')))).toBeDefined()

    // Whoever leaves while it is being sent goes on once it is kept, and nobody asks.
    let answers: (response: Response) => void = () => {}
    post.mockImplementation(() => new Promise((resolve) => (answers = resolve)))
    await press(t('Notes.send'))
    await says(t('Orders.working'))
    void router.navigate({ to: '/reports' })
    await inReact(() => new Promise((resolve) => setTimeout(resolve, 50)))
    expect(screen.queryByRole('alertdialog')).toBeNull()
    expect(router.state.location.pathname).toBe('/orders/id-one')
    await inReact(async () => answers(await answer(forCustomer({ state: 'waiting', moment: null }))))
    expect(await screen.findByRole('heading', { level: 1, name: t('Menu.reports') })).toBeDefined()
    // No word of a note stays in the browser.
    expect(JSON.stringify([{ ...localStorage }, { ...sessionStorage }, router.history.location])).not.toContain(
      'We called',
    )
  })
})
