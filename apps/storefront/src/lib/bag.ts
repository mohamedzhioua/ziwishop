import { createClient, shopBagAdd, shopBagOne, shopBagSet, type Bag, type ProblemDetails } from '@ziwishop/api-client'
import { useSyncExternalStore } from 'react'

import type { Here } from '@/i18n/here'
import { placeOf, type Locale } from '@/i18n/routing'

/**
 * The browser's own connection to the API, at the address of the shop: only so does the cookie of the bag go with it. The
 * one of the server is in `api.ts`. After so many milliseconds without an answer it gives up.
 */
export const connection = (patience: number) =>
  createClient({
    parseAs: 'json',
    fetch: (request) => fetch(request, { signal: AbortSignal.timeout(patience) }),
  })
/** The API gives up a change after four seconds, so an answer that takes longer than this does not come any more. */
const client = connection(10_000)

/** The most that the API takes. It alone decides (`bag.service.ts`): here they stand for the sentence that says so. */
export const MOST = { tooManyOfOne: 10, tooMany: 30 } as const

/** Why a change did not happen: the keys of the texts in `Refused`. `unsure`: nobody can say whether it did. */
export type Reason = 'soldOut' | 'noMore' | 'gone' | 'tooManyOfOne' | 'tooMany' | 'beingSaved' | 'failed' | 'unsure'

interface Known {
  /** The bag of this browser in the shop and the country of the page, as it was known last. Null: it never was. */
  bag: Bag | null
  /** The last look at it was not answered, so it can be an old one. */
  failed: boolean
}
const NOTHING: Known = { bag: null, failed: false }

/** A change that was sent off without an answer, when the look after it had none either. */
interface Unanswered {
  pieces: number
  /** A look since then was answered, so the page shows what became of it. */
  isSeen: boolean
}
/** For a piece that was added: how many there were before it. */
const added = new Map<string, Unanswered>()
/** For another number of pieces: which one it was. */
const asked = new Map<string, Unanswered>()
/** What a buyer cannot know when they press. Such a press is another try, and any other one is a wish of its own. */
function unseen(changes: Map<string, Unanswered>, code: string) {
  const change = changes.get(code)
  return change?.isSeen ? undefined : change
}

let known = NOTHING
const listeners = new Set<() => void>()
function learn(bag: Bag | null) {
  known = { bag: bag ?? known.bag, failed: bag === null }
  if (bag) for (const change of [...added.values(), ...asked.values()]) change.isSeen = true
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
/** One question of this page after the other, so that no old answer comes after a new one. */
export function inTurn<Result>(work: () => Promise<Result>): Promise<Result> {
  const turn = last.then(work)
  last = turn.catch(() => {})
  return turn
}

/**
 * One change after the other, also from the other tabs of this browser with the same shop. Two first pieces at once would make
 * two bags, and one of them would be lost (README of the module `bag`). The lock for that is only there with https and on
 * `localhost`. When it is refused, or another tab keeps it for too long, nothing was sent, and `notSent` is the answer. A look
 * needs no lock, so no other tab can stop a page.
 */
export const changeInTurn = <Result>({ shop }: Here, notSent: Result, work: () => Promise<Result>) =>
  inTurn(async () => {
    if (!navigator.locks) return await work()
    try {
      return await navigator.locks.request(`bag-${shop}`, { signal: AbortSignal.timeout(10_000) }, work)
    } catch {
      return notSent
    }
  })

/** A change goes on when its page is left meanwhile: its answer can bring the cookie of the bag. */
const keepalive = true

/** What each question about a bag names: the shop in its path, and the country and the language behind it. */
export const questionFrom = ({ shop, locale }: Here) => {
  const { country, language } = placeOf(locale)
  return { path: { shop }, query: { country, language } }
}

/** The bag of now. Null: no answer. */
const ask = async (here: Here) => (await shopBagOne({ client, ...questionFrom(here) })).data ?? null

/** For whoever has the turn already: any other one asks with `lookAtBag`. */
export async function look(here: Here) {
  learn(await ask(here))
  return !known.failed
}

/** The bag as this page knows it. */
export const knownBag = () => known.bag

const lineOf = (code: string) => known.bag?.lines.find((line) => line.code === code)
/** So many pieces of this variant are in the bag, as far as this page knows. */
export const piecesOf = (code: string) => lineOf(code)?.pieces ?? 0

/** Looks at the bag again: when a page opens, and when somebody comes back to it from another one. */
export const lookAtBag = (here: Here) => inTurn(() => look(here))

/**
 * Puts one more piece into the bag. Null: it is there. After one without an answer the buyer was told that another try does not
 * add it twice. That holds for the next one, whatever is known of the bag since: the page of a product does not show it.
 */
export const addPiece = (here: Here, code: string) =>
  changeInTurn<Reason | null>(here, 'failed', () => add(here, code, true))

/** One more piece of a line. Null: done, or the line is gone since the press. It never takes out what another tab put in. */
export function oneMore(here: Here, code: string) {
  const isAgain = unseen(added, code) !== undefined
  return changeInTurn<Reason | null>(here, 'failed', async () =>
    piecesOf(code) === 0 ? null : await add(here, code, isAgain),
  )
}

async function add(here: Here, code: string, isAgain: boolean): Promise<Reason | null> {
  const doubt = added.get(code)
  const isSure = known.bag !== null && !known.failed && !doubt
  if (!isSure && !(await look(here))) return doubt ? 'unsure' : 'failed'
  added.delete(code)
  // It did go in the last time.
  if (isAgain && doubt && piecesOf(code) > doubt.pieces) return null

  const before = piecesOf(code)
  const { data, error } = await shopBagAdd({
    client,
    keepalive,
    ...questionFrom(here),
    body: { code, pieces: 1 },
  })
  if (data) {
    learn(data)
    return null
  }
  // Whatever it was, the bag that is shown can be an old one.
  const isKnown = await look(here)
  const reason = reasonIn(error, code)
  if (reason) return reason
  if (isKnown) return piecesOf(code) > before ? null : 'failed'
  added.set(code, { pieces: before, isSeen: false })
  return 'unsure'
}

/** One piece fewer of a line, but never the last one. Null: done, or the line is gone since the press. */
export function oneFewer(here: Here, code: string) {
  const before = unseen(asked, code)
  return changeInTurn<Reason | null>(here, 'failed', () => set(here, code, (now) => Math.max(1, now - 1), before))
}

/** Takes a line out. Null: it is gone. */
export const takeOut = (here: Here, code: string) =>
  changeInTurn<Reason | null>(here, 'failed', () => set(here, code, () => 0))

/** Gives a line another number of pieces, seen from the one that it has now. `again`: the change that this is another try of. */
async function set(here: Here, code: string, to: (now: number) => number, again?: Unanswered): Promise<Reason | null> {
  if (known.failed && !(await look(here))) return 'failed'
  // Not when a press before this one was that other try already.
  const isAgain = again !== undefined && asked.get(code) === again
  asked.delete(code)
  const before = piecesOf(code)
  // It was done the last time.
  if (isAgain && before === again.pieces) return null
  const pieces = to(before)
  // A press before this one took it out, or there is nothing to change.
  if (before === 0 || pieces === before) return null
  const { data, error } = await shopBagSet({
    client,
    keepalive,
    ...questionFrom(here),
    body: { code, pieces },
  })
  if (data) {
    learn(data)
    // The buyer has said how many it shall be.
    added.delete(code)
    return null
  }
  const isKnown = await look(here)
  const reason = reasonIn(error, code)
  if (reason) return reason
  if (isKnown) return piecesOf(code) === pieces ? null : 'failed'
  asked.set(code, { pieces, isSeen: false })
  return 'failed'
}

/** Which of these countries have a bag of this browser that is not empty. One that does not answer is left out. */
export async function bagsIn(shop: string, locales: Locale[]): Promise<Locale[]> {
  const bags = await Promise.all(locales.map((locale) => ask({ shop, locale })))
  return locales.filter((_, at) => (bags[at]?.lines.length ?? 0) > 0)
}

/** What a refusal of the API means to the buyer, with the bag of now. Null: it was none, but an error. */
function reasonIn(error: unknown, code: string): Reason | null {
  // Without an answer it is an error of the browser, and one of nginx is a text.
  const { type, fields = [] } = (error ?? {}) as Partial<ProblemDetails>
  if (type === '/problems/being-saved') return 'beingSaved'
  const says = (field: string, what: string) => fields.some((wrong) => wrong.field === field && wrong.code === what)
  if (says('/code', 'unknown')) return 'gone'
  if (says('/pieces', 'too-large')) return 'tooManyOfOne'
  if (says('/pieces', 'not-enough')) {
    const line = lineOf(code)
    return line && line.problem !== 'sold-out' ? 'noMore' : 'soldOut'
  }
  return says('', 'too-large') ? 'tooMany' : null
}
