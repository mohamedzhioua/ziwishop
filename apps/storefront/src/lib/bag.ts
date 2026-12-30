import { createClient, shopBagAdd, shopBagOne, shopBagSet, type Bag, type ProblemDetails } from '@ziwishop/api-client'
import { useSyncExternalStore } from 'react'

import { placeOf, type Locale } from '@/i18n/routing'

/**
 * The browser's own connection to the API, at the address of the shop: only so does the cookie of the bag go with it. The
 * one of the server is in `api.ts`. The API gives up a change after four seconds, so an answer that takes longer than this
 * does not come any more.
 */
const client = createClient({
  parseAs: 'json',
  fetch: (request) => fetch(request, { signal: AbortSignal.timeout(10_000) }),
})

/** The most that the API takes. It alone decides (`bag.service.ts`): here they stand for the sentence that says so. */
export const MOST = { tooManyOfOne: 10, tooMany: 30 } as const

/** Why a change did not happen: the keys of the texts in `Refused`. `unsure`: nobody can say whether it did. */
export type Reason = 'soldOut' | 'noMore' | 'gone' | 'tooManyOfOne' | 'tooMany' | 'beingSaved' | 'failed' | 'unsure'

interface Known {
  /** The bag of this browser in the country of the page. Null: nobody knows it, or not yet. */
  bag: Bag | null
  /** The last look at it was not answered. */
  failed: boolean
}
const NOTHING: Known = { bag: null, failed: false }

let known = NOTHING
const listeners = new Set<() => void>()
function learn(bag: Bag | null) {
  known = { bag, failed: bag === null }
  for (const listener of listeners) listener()
}
const listen = (listener: () => void) => {
  listeners.add(listener)
  return () => void listeners.delete(listener)
}

/**
 * What this page knows of the bag. The server knows nothing of it, so nothing of it can stand in a page that is kept for
 * everybody.
 */
export const useBag = () =>
  useSyncExternalStore(
    listen,
    () => known,
    () => NOTHING,
  )

let last: Promise<unknown> = Promise.resolve()
/**
 * One question after the other. Two first pieces at once would make two bags, and one of them would be lost (README of the
 * module `bag`). The lock of the browser holds for its other tabs too. It is only there with https and on `localhost`.
 */
function inTurn<Result>(work: () => Promise<Result>): Promise<Result> {
  const turn = last.then(async () => (navigator.locks ? await navigator.locks.request('bag', work) : await work()))
  last = turn.catch(() => {})
  return turn
}

const queryOf = (locale: Locale) => {
  const { country, language } = placeOf(locale)
  return { country, language }
}

/** The bag of now. Null: no answer. */
const ask = async (locale: Locale) => (await shopBagOne({ client, query: queryOf(locale) })).data ?? null

async function look(locale: Locale) {
  learn(await ask(locale))
  return known.bag !== null
}

const piecesOf = (code: string) => known.bag?.lines.find((line) => line.code === code)?.pieces ?? 0

/** Looks at the bag again: when a page opens, and when somebody comes back to it from another one. */
export const lookAtBag = (locale: Locale) => inTurn(() => look(locale))

/** A piece that was sent off without an answer, when the bag did not answer either. */
let inDoubt: { code: string; before: number } | null = null

/** Puts one more piece into the bag. Null: it is there. */
export const addPiece = (locale: Locale, code: string) =>
  inTurn(async (): Promise<Reason | null> => {
    const doubt = known.bag === null && inDoubt?.code === code ? inDoubt : null
    if (known.bag === null && !(await look(locale))) return doubt ? 'unsure' : 'failed'
    inDoubt = null
    // It did go in the last time.
    if (doubt && piecesOf(code) > doubt.before) return null

    const before = piecesOf(code)
    const { data, error } = await shopBagAdd({ client, query: queryOf(locale), body: { code, pieces: 1 } })
    if (data) {
      learn(data)
      return null
    }
    // Whatever it was, the bag that is shown can be an old one.
    const isKnown = await look(locale)
    const reason = reasonIn(error, before)
    if (reason) return reason
    if (isKnown) return piecesOf(code) > before ? null : 'failed'
    inDoubt = { code, before }
    return 'unsure'
  })

/** Gives a line another number of pieces, seen from the one that it has when its turn comes. 0 takes it out. Null: done. */
export const setPieces = (locale: Locale, code: string, to: (now: number) => number) =>
  inTurn(async (): Promise<Reason | null> => {
    const before = piecesOf(code)
    const pieces = to(before)
    // A press before this one took it out, or there is nothing to change.
    if (before === 0 || pieces === before) return null
    const { data, error } = await shopBagSet({ client, query: queryOf(locale), body: { code, pieces } })
    if (data) {
      learn(data)
      return null
    }
    const isKnown = await look(locale)
    return reasonIn(error, before) ?? (isKnown && piecesOf(code) === pieces ? null : 'failed')
  })

/** Which of these countries have a bag of this browser that is not empty. One that does not answer is left out. */
export async function bagsIn(locales: Locale[]): Promise<Locale[]> {
  const bags = await Promise.all(locales.map(ask))
  return locales.filter((_, at) => (bags[at]?.lines.length ?? 0) > 0)
}

/** What a refusal of the API means to a buyer who has so many pieces already. Null: it was none, but an error. */
function reasonIn(error: unknown, before: number): Reason | null {
  // Without an answer it is an error of the browser, and one of nginx is a text.
  const { type, fields = [] } = (error ?? {}) as Partial<ProblemDetails>
  if (type === '/problems/being-saved') return 'beingSaved'
  const says = (field: string, code: string) => fields.some((wrong) => wrong.field === field && wrong.code === code)
  if (says('/code', 'unknown')) return 'gone'
  if (says('/pieces', 'too-large')) return 'tooManyOfOne'
  if (says('/pieces', 'not-enough')) return before > 0 ? 'noMore' : 'soldOut'
  return says('', 'too-large') ? 'tooMany' : null
}
