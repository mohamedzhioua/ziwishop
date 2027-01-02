import { createMemoryHistory, RouterProvider } from '@tanstack/react-router'
import { act, cleanup, configure, fireEvent, render, screen, within } from '@testing-library/react'
import type {
  CheckoutBlock,
  Country,
  CountryRule,
  CountrySettings,
  ProblemDetails,
  WrongField,
} from '@ziwishop/api-client'
import { createTranslator } from 'use-intl/core'
import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest'
import { languages, rememberLanguage, type Language } from './languages'
import { createAppRouter } from './router'
// The router loads this page when it opens. Loaded here, that costs the first test no time on a busy computer.
import './SettingsPage'

// Seen on a busy computer: the first page of a file took longer than the second that is usual here.
configure({ asyncUtilTimeout: 10_000 })
vi.setConfig({ testTimeout: 30_000 })

const currencies = { tn: 'TND', fr: 'EUR', gb: 'GBP' } as const
/** "Free from" null: never. */
type Values = [delivery: number, freeFrom: number | null, returnDays: number, returnFee: number]
const ruleOf = (country: Country, [delivery, freeFrom, returnDays, returnFee]: Values): CountryRule => {
  const currency = currencies[country]
  return {
    delivery: { amount: delivery, currency },
    freeFrom: freeFrom === null ? null : { amount: freeFrom, currency },
    returnDays,
    returnFee: { amount: returnFee, currency },
  }
}
/** A country as the API gives it. Without the four values nobody has saved them yet. */
const settings = (country: Country, version: number | null, values?: Values): CountrySettings => ({
  country,
  currency: currencies[country],
  taxRate: country === 'tn' ? 19 : 20,
  waysToPay: country === 'tn' ? ['cash'] : [],
  version,
  rule: values ? ruleOf(country, values) : null,
  noCheckout: [...(values ? [] : ['no-delivery' as const]), ...(country === 'tn' ? [] : ['no-way-to-pay' as const])],
})
/** 7.000 dinars, free from 200.000 on, 30 days, a return for 5.500. */
const TUNISIA: Values = [7000, 200_000, 30, 5500]

/** What the API holds. A save that is kept changes it. */
let now: CountrySettings[]
/** What a question waits for. A page that forgets what it knew shows it meanwhile. */
let answering: () => Promise<unknown>
const save = vi.fn<(country: string, sent: unknown) => Promise<Response>>()

const keeps = (kept: CountrySettings) => () => {
  now = now.map((one) => (one.country === kept.country ? kept : one))
  return Promise.resolve(Response.json(kept))
}
const refuses =
  (status: 400 | 409, ...fields: WrongField[]) =>
  () => {
    const type = status === 400 ? '/problems/wrong-value' : '/problems/refused'
    const problem: ProblemDetails = { type, title: '', status, detail: '', fields }
    return Promise.resolve(Response.json(problem, { status }))
  }

beforeEach(() => {
  answering = () => new Promise((done) => setTimeout(done))
  now = [settings('tn', null), settings('fr', 3, [495, 10_000, 14, 0]), settings('gb', null)]
  vi.stubGlobal('fetch', async (request: Request) => {
    const { pathname } = new URL(request.url)
    if (request.method === 'GET') {
      expect(pathname).toBe('/api/admin/ziwi/countries')
      // What it holds when it is asked, however late the answer comes.
      const countries = now
      await answering()
      return Response.json({ countries })
    }
    expect(request.method).toBe('PUT')
    return save(pathname.replace('/api/admin/ziwi/countries/', ''), await request.json())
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
  save.mockReset()
  vi.unstubAllGlobals()
})

describe.each(Object.keys(languages) as Language[])('the settings of each country in %s', (reader) => {
  const t = createTranslator({ locale: reader, messages: languages[reader].texts })
  const part = (country: Country) => within(screen.getByRole('region', { name: t(`Country.${country}`) }))
  const fields = (country: Country) => {
    const currency = currencies[country]
    return [
      t('Settings.delivery', { currency }),
      t('Settings.freeFrom', { currency }),
      t('Settings.returnDays'),
      t('Settings.returnFee', { currency }),
    ].map((name) => part(country).getByRole<HTMLInputElement>('textbox', { name }))
  }
  const never = (country: Country) =>
    part(country).getByRole<HTMLInputElement>('checkbox', { name: t('Settings.neverFree') })
  const values = (country: Country) => fields(country).map(({ value }) => value)
  /** A null leaves the field as it is. */
  const type = (country: Country, ...typed: (string | null)[]) =>
    typed.forEach((value, at) => value !== null && fireEvent.change(fields(country)[at]!, { target: { value } }))
  const press = (country: Country, name: string) => fireEvent.click(part(country).getByRole('button', { name }))
  /** The library reads every space of the page as a plain one, also those before the French signs. */
  const says = (country: Country, text: string) => part(country).findByText(text.replace(/\s/g, ' '))
  /** What a screen reader says of a field after its name. */
  const said = (field: HTMLInputElement | undefined) =>
    (field!.getAttribute('aria-describedby') ?? '')
      .split(' ')
      .map((id) => document.getElementById(id)?.textContent)
      .filter(Boolean)
  const wrong = (country: Country) => fields(country).map(({ ariaInvalid }) => ariaInvalid === 'true')
  /** The same number as this language writes it. */
  const written = (number: string) => (reader === 'fr' ? number.replace('.', ',') : number)

  async function open() {
    rememberLanguage(reader)
    const router = createAppRouter(createMemoryHistory({ initialEntries: ['/ziwi/orders'] }))
    render(<RouterProvider router={router} />)
    fireEvent.click(await screen.findByRole('link', { name: t('Menu.settings') }))
    await screen.findByRole('region', { name: t('Country.gb') })
    return router
  }

  test('opens from the menu and says for each country whether one can buy there, and what is missing', async () => {
    now[1] = { ...now[1]!, noCheckout: [] }
    await open()
    expect(screen.getByRole('heading', { level: 1, name: t('Menu.settings') })).toBeDefined()
    expect(screen.getAllByRole('heading', { level: 2 }).map(({ textContent }) => textContent)).toEqual([
      t('Country.tn'),
      t('Country.fr'),
      t('Country.gb'),
    ])
    const [noRule, noWay] = [t('Settings.noRule'), t('Settings.noWay')]
    for (const [country, state, missing] of [
      ['tn', t('Settings.closed'), [noRule]],
      ['fr', t('Settings.open'), []],
      ['gb', t('Settings.closed'), [noRule, noWay]],
    ] as const) {
      expect(part(country).getByText(state)).toBeDefined()
      expect([noRule, noWay].filter((text) => part(country).queryByText(text))).toEqual(missing)
    }
  })

  test('asks nobody but the API whether one can buy there, and says no for a reason that it does not know yet', async () => {
    // The API alone knows the rule. Here it says other than the values and the ways to pay would.
    now[0] = { ...settings('tn', null), noCheckout: [] }
    now[1] = { ...settings('fr', 3, TUNISIA), waysToPay: ['cash'], noCheckout: ['no-way-to-pay'] }
    now[2] = { ...settings('gb', 1, TUNISIA), noCheckout: ['closed-for-now' as CheckoutBlock] }
    await open()
    const state = (country: Country) => part(country).getAllByRole('status')[0]!.textContent
    expect(state('tn')).toBe(t('Settings.open'))
    expect(state('fr')).toBe(t('Settings.closed') + t('Settings.noWay'))
    expect(state('gb')).toBe(t('Settings.closed'))
  })

  test('shows the tax rate and the ways to pay as text. Only the four values are fields', async () => {
    await open()
    const facts = (country: Country) =>
      part(country)
        .getAllByRole('definition')
        .map(({ textContent }) => textContent)
    expect(facts('tn')).toEqual([expect.stringContaining('19'), t('WayToPay.cash')])
    expect(facts('gb')).toEqual([expect.stringContaining('20'), t('Settings.none')])
    for (const country of ['tn', 'fr', 'gb'] as const) {
      expect(part(country).getAllByRole('textbox')).toEqual(fields(country))
    }
  })

  test('shows money as staff know it, with three decimals for dinars, and says beside each amount what 0 does', async () => {
    now[0] = settings('tn', 1, TUNISIA)
    await open()
    expect(values('tn')).toEqual([written('7.000'), written('200.000'), '30', written('5.500')])
    expect(values('fr')).toEqual([written('4.95'), written('100.00'), '14', written('0.00')])
    expect(values('gb')).toEqual(['', '', '', ''])
    const [delivery, freeFrom, , returnFee] = fields('gb')
    expect(said(delivery)).toEqual([t('Settings.aboutDelivery')])
    expect(said(freeFrom)).toEqual([t('Settings.aboutFreeFrom')])
    expect(said(returnFee)).toEqual([t('Settings.aboutReturnFee')])
  })

  test('says at once that every delivery is free when 0 stands in "free from" beside a delivery that costs something', async () => {
    await open()
    const warning = t('Settings.alwaysFree')
    const isSaid = () => said(fields('tn')[1]).includes(warning)
    for (const [delivery, freeFrom, expected] of [
      ['7', '', false],
      ['7', '0', true],
      ['7', '0,000', true],
      ['0', '0', false],
      ['7', '0', true],
      ['', '0', false],
      ['7', '200', false],
    ] as const) {
      type('tn', delivery, freeFrom)
      expect([delivery, freeFrom, isSaid()]).toEqual([delivery, freeFrom, expected])
    }

    // It refuses nothing, and says so of what was saved too.
    save.mockImplementation(keeps(settings('tn', 1, [7000, 0, 30, 0])))
    type('tn', '7', '0', '30', '0')
    press('tn', t('Form.save'))
    await says('tn', t('Form.saved'))
    expect(save.mock.calls).toEqual([['tn', { version: null, ...ruleOf('tn', [7000, 0, 30, 0]) }]])
    expect(isSaid()).toBe(true)
  })

  test('takes "never free" as a choice of its own. The amount does not count then, and comes back when it is taken away', async () => {
    save.mockImplementationOnce(keeps(settings('tn', 1, [7000, null, 30, 0])))
    await open()
    expect(never('tn').checked).toBe(false)
    type('tn', '7', '200', '30', '0')
    fireEvent.click(never('tn'))
    expect(never('tn').checked).toBe(true)
    expect([fields('tn')[1]!.disabled, values('tn')[1]]).toEqual([true, ''])
    fireEvent.click(never('tn'))
    expect([fields('tn')[1]!.disabled, values('tn')[1]]).toEqual([false, '200'])

    fireEvent.click(never('tn'))
    press('tn', t('Form.save'))
    await says('tn', t('Form.saved'))
    expect(save.mock.calls).toEqual([['tn', { version: null, ...ruleOf('tn', [7000, null, 30, 0]) }]])
    expect([never('tn').checked, fields('tn')[1]!.disabled]).toEqual([true, true])
    expect(never('gb').checked).toBe(false)
  })

  test('misses the amount where neither one nor "never" was chosen, until it is', async () => {
    save.mockImplementation(refuses(400, { field: '/freeFrom/amount', code: 'too-small' }))
    await open()
    type('tn', '7', null, '30', '0')
    press('tn', t('Form.save'))
    await says('tn', t('FieldCode.missing'))
    expect(save.mock.calls[0]).toMatchObject(['tn', { freeFrom: { amount: -1, currency: 'TND' } }])
    expect(wrong('tn')).toEqual([false, true, false, false])
    fireEvent.click(never('tn'))
    expect(wrong('tn')).toEqual([false, false, false, false])
    expect(part('tn').queryByText(t('FieldCode.missing'))).toBeNull()
  })

  test('opens as "never free" what was saved so. To take that away is a change, to choose it again is none', async () => {
    now[0] = settings('tn', 1, [7000, null, 30, 0])
    await open()
    expect([never('tn').checked, fields('tn')[1]!.disabled, values('tn')[1]]).toEqual([true, true, ''])
    const goAway = () => fireEvent.click(screen.getByRole('link', { name: t('Menu.orders') }))
    fireEvent.click(never('tn'))
    goAway()
    await screen.findByRole('alertdialog')
    fireEvent.click(screen.getByRole('button', { name: t('Form.stay') }))
    await vi.waitFor(() => expect(screen.queryByRole('alertdialog')).toBeNull())

    type('tn', null, '200')
    fireEvent.click(never('tn'))
    goAway()
    await screen.findByRole('heading', { level: 1, name: t('Menu.orders') })
  })

  test('sends the first values of one country without a version, and what is typed in another one stays', async () => {
    save.mockImplementationOnce(keeps(settings('tn', 1, TUNISIA)))
    await open()
    type('fr', '6')
    type('tn', '7', '200,000', '30', '5.5')
    // No list comes after the save: what the page says then comes from the answer to the save.
    answering = () => new Promise(() => {})
    press('tn', t('Form.save'))
    await says('tn', t('Form.saved'))
    expect(save.mock.calls).toEqual([['tn', { version: null, ...ruleOf('tn', TUNISIA) }]])
    expect(part('tn').getByText(t('Settings.open'))).toBeDefined()
    expect(part('tn').queryByText(t('Settings.noRule'))).toBeNull()
    expect(values('tn')).toEqual([written('7.000'), written('200.000'), '30', written('5.500')])
    expect(values('fr')[0]).toBe('6')
    expect(part('fr').getByRole('button', { name: t('Form.save') })).toBeDefined()

    // The next save goes on from the new version. Each amount may be 0.
    save.mockImplementationOnce(keeps(settings('tn', 2, [0, 0, 30, 0])))
    type('tn', '0', '0', null, '0')
    press('tn', t('Form.save'))
    await vi.waitFor(() => expect(save).toHaveBeenCalledTimes(2))
    expect(save.mock.calls[1]).toEqual(['tn', { version: 1, ...ruleOf('tn', [0, 0, 30, 0]) }])
  })

  test('says while somebody types how an amount in dinars is read that can be meant in two ways', async () => {
    await open()
    type('tn', '7,000')
    const read = t('Variants.readAs', { dinars: 7, millimes: 0, whole: 7000 })
    expect(said(fields('tn')[0])).toEqual([t('Settings.aboutDelivery'), read])
  })

  test('sends what is no number too, and says at each field what is wrong until it is changed', async () => {
    save.mockImplementation(
      refuses(
        400,
        { field: '/delivery/amount', code: 'too-small' },
        { field: '/freeFrom/amount', code: 'too-small' },
        { field: '/returnDays', code: 'too-large' },
        { field: '/returnFee/amount', code: 'too-large' },
      ),
    )
    await open()
    type('gb', '', 'never', '400', '99999999999')
    press('gb', t('Form.save'))
    await says('gb', t('Form.refused'))
    // What is no amount never goes out as 0: that would mean "nothing".
    const costs = { delivery: { amount: -1 }, freeFrom: { amount: -1 }, returnFee: { amount: 9_999_999_999_900 } }
    expect(save.mock.calls[0]).toMatchObject(['gb', { version: null, returnDays: 400, ...costs }])

    const [delivery, freeFrom, returnDays, returnFee] = fields('gb')
    expect(said(delivery).at(-1)).toBe(t('FieldCode.missing'))
    expect(said(freeFrom).at(-1)).toBe(t('Settings.notFreeFrom', { example: written('50.00') }))
    expect(said(returnDays)).toEqual([t('Settings.notDays')])
    expect(said(returnFee).at(-1)).toBe(t('FieldCode.too-large'))
    expect(document.activeElement).toBe(delivery)
    expect(values('gb')).toEqual(['', 'never', '400', '99999999999'])
    expect([...wrong('tn'), ...wrong('fr')]).not.toContain(true)

    type('gb', '3.95', '50', '30', '0')
    expect(wrong('gb')).toEqual([false, false, false, false])
  })

  test('says of a delivery and of a return that are no amount that 0 is free. Beside "free from" 0 would make all free', async () => {
    const fieldsOf = ['/delivery/amount', '/freeFrom/amount', '/returnFee/amount']
    save.mockImplementation(refuses(400, ...fieldsOf.map((field) => ({ field, code: 'too-small' as const }))))
    await open()
    type('tn', 'x', 'x', '30', 'x')
    press('tn', t('Form.save'))
    await says('tn', t('Form.refused'))
    const example = written('5.000')
    const [delivery, freeFrom, , returnFee] = fields('tn')
    for (const field of [delivery, returnFee]) expect(said(field).at(-1)).toBe(t('Settings.notAnAmount', { example }))
    expect(said(freeFrom).at(-1)).toBe(t('Settings.notFreeFrom', { example }))
    expect(t('Settings.notFreeFrom', { example: '' })).not.toContain('0')
  })

  test('sends days that are no number as 0, which the API refuses', async () => {
    save.mockImplementation(refuses(400, { field: '/returnDays', code: 'too-small' }))
    await open()
    type('fr', null, null, 'two weeks')
    press('fr', t('Form.save'))
    await says('fr', t('Settings.notDays'))
    expect(save.mock.calls[0]).toMatchObject(['fr', { version: 3, returnDays: 0 }])
    expect(values('fr')[2]).toBe('two weeks')
  })

  test.each<{ what: string; country: Country; theirs: CountrySettings }>([
    { what: 'an old version', country: 'fr', theirs: settings('fr', 4, [600, 12_000, 14, 0]) },
    { what: 'a first save beside another first save', country: 'gb', theirs: settings('gb', 1, [600, 12_000, 14, 0]) },
  ])(
    '$what is refused and typed work stays. The new values open when asked, and nothing else goes away',
    async ({ country, theirs }) => {
      save.mockImplementation(refuses(409, { field: '/version', code: 'changed' }))
      await open()
      type('tn', '8')
      type(country, '7', '90', '21', '1')
      now = now.map((one) => (one.country === country ? theirs : one))
      press(country, t('Form.save'))
      await says(country, t('Settings.changed', { country: t(`Country.${country}`) }))
      expect(values(country)).toEqual(['7', '90', '21', '1'])

      press(country, t('Form.openNew'))
      const opened = [written('6.00'), written('120.00'), '14', written('0.00')]
      await vi.waitFor(() => expect(values(country)).toEqual(opened))
      expect(document.activeElement).toBe(screen.getByRole('heading', { name: t(`Country.${country}`) }))
      expect(values('tn')[0]).toBe('8')
    },
  )

  test('keeps what was typed until the new version is there, and says so when it does not come', async () => {
    save.mockImplementation(refuses(409, { field: '/version', code: 'changed' }))
    await open()
    type('tn', '8')
    type('fr', '7')
    press('fr', t('Form.save'))
    const changed = t('Settings.changed', { country: t('Country.fr') })
    await says('fr', changed)
    now = now.map((one) => (one.country === 'fr' ? settings('fr', 4, [600, 12_000, 14, 0]) : one))

    let fail = () => {}
    answering = () => new Promise((_, failed) => (fail = () => failed(new TypeError('Failed to fetch'))))
    press('fr', t('Form.openNew'))
    await says('fr', t('List.loading'))
    // What is typed now would be thrown away when the answer comes.
    type('fr', '9')
    expect(values('fr')[0]).toBe('7')
    act(() => fail())
    await says('fr', t('Settings.notOpened', { country: t('Country.fr') }))
    expect([values('fr')[0], values('tn')[0]]).toEqual(['7', '8'])
    type('fr', '9')
    await says('fr', changed)

    let arrive = () => {}
    answering = () => new Promise((done) => (arrive = () => done(undefined)))
    press('fr', t('Form.openNew'))
    await says('fr', t('List.loading'))
    expect(values('fr')[0]).toBe('9')
    act(() => arrive())
    await vi.waitFor(() => expect(values('fr')[0]).toBe(written('6.00')))
    expect(document.activeElement).toBe(screen.getByRole('heading', { name: t('Country.fr') }))
    expect(values('tn')[0]).toBe('8')

    // The next save goes on from the version that came.
    type('fr', '7')
    press('fr', t('Form.save'))
    await vi.waitFor(() => expect(save).toHaveBeenCalledTimes(2))
    expect(save.mock.calls[1]).toMatchObject(['fr', { version: 4 }])
  })

  test('keeps what was saved when an answer from before the save comes late', async () => {
    await open()
    const soon = answering
    let arrive = () => {}
    const wait = vi.fn(() => new Promise((done) => (arrive = () => done(undefined))))
    answering = wait
    // Whoever comes back to the page makes it ask again.
    act(() => void window.dispatchEvent(new Event('visibilitychange')))
    await vi.waitFor(() => expect(wait).toHaveBeenCalledTimes(1))
    answering = soon
    save.mockImplementation(keeps(settings('tn', 1, TUNISIA)))
    type('tn', '7', '200', '30', '5.5')
    press('tn', t('Form.save'))
    await says('tn', t('Form.saved'))

    act(() => arrive())
    await expect(says('tn', t('Settings.noRule'))).rejects.toThrow()
    expect(values('tn')[0]).toBe(written('7.000'))
  })

  test('asks for each country with typed work, by its name, before somebody leaves', async () => {
    const router = await open()
    type('tn', '8')
    type('fr', '6')
    fireEvent.click(screen.getByRole('link', { name: t('Menu.orders') }))
    const question = (country: Country) =>
      screen.findByRole('alertdialog', { name: t('Settings.question', { country: t(`Country.${country}`) }) })
    await question('tn')
    fireEvent.click(screen.getByRole('button', { name: t('Form.leave') }))
    await question('fr')
    fireEvent.click(screen.getByRole('button', { name: t('Form.stay') }))
    await vi.waitFor(() => expect(screen.queryByRole('alertdialog')).toBeNull())
    expect(router.state.location.pathname).toBe('/settings')
    expect([values('tn')[0], values('fr')[0]]).toEqual(['8', '6'])

    // What was typed back is no change, in whatever signs.
    type('tn', '')
    type('fr', '4.95')
    fireEvent.click(screen.getByRole('link', { name: t('Menu.orders') }))
    await screen.findByRole('heading', { level: 1, name: t('Menu.orders') })
  })
})
