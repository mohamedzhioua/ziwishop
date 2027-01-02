'use client'

import type { FollowedOrder } from '@ziwishop/api-client'
import { useTranslations } from 'next-intl'
import { useEffect, useRef, useState } from 'react'
import { flushSync } from 'react-dom'

import { useHere } from '@/i18n/here'
import type { Wrong } from '@/lib/checkout'
import {
  FOLLOW_FIELDS,
  followOrder,
  MOST_TO_FOLLOW,
  type Followed,
  type FollowField,
  type NotShown,
} from '@/lib/followed-order'
import { useIsReady } from '@/lib/is-ready'
import { answered, isSecondPress } from '@/lib/second-press'
import { isOld } from '@/lib/typed'

import { takeFocus } from './checkout-order'
import { useClock } from './checkout-says'
import { FollowedOrderView } from './followed-order-view'
import { EMAIL, FormField } from './form-field'

/**
 * An order for whoever types its number and its e-mail address. What was typed and what came back live in this page and nowhere
 * else, so nobody who comes to this computer next finds them: loaded again, or come back to, the page asks for both.
 */
export function FollowView() {
  const t = useTranslations('FollowOrder')
  // The server sends no field: before the script is there, a press would send both values to it.
  const isReady = useIsReady()
  /** A new `visit` begins with empty fields. */
  const [now, setNow] = useState<{ visit: number; order?: FollowedOrder; isAnother?: boolean }>({ visit: 0 })

  // A browser can keep a page as it was, for whoever presses "back". So it is emptied before it goes. One that stays open is
  // emptied half an hour after the last key or answer. While a computer sleeps no timer runs, so it looks when it is seen again.
  useEffect(() => {
    let last = Date.now()
    const touch = () => (last = Date.now())
    const empty = () => flushSync(() => setNow(({ visit }) => ({ visit: visit + 1 })))
    const look = () => isOld(last) && empty()
    const timer = setInterval(look, 60_000)
    window.addEventListener('pagehide', empty)
    document.addEventListener('input', touch)
    document.addEventListener('visibilitychange', look)
    return () => {
      clearInterval(timer)
      window.removeEventListener('pagehide', empty)
      document.removeEventListener('input', touch)
      document.removeEventListener('visibilitychange', look)
    }
  }, [now])

  if (now.order)
    return <FollowedOrderView order={now.order} onAnother={() => setNow({ visit: now.visit + 1, isAnother: true })} />
  return (
    <>
      <h1 ref={now.isAnother ? takeFocus : undefined} tabIndex={-1} className="mt-4 text-h2">
        {t('title')}
      </h1>
      {isReady ? (
        <FollowForm
          key={now.visit}
          // An answer that comes after its page was left shows nothing.
          onFound={(order) => setNow((later) => (later.visit === now.visit ? { ...later, order } : later))}
        />
      ) : (
        <p role="status" className="min-h-[60svh] pt-6 text-lead text-muted noscript:hidden">
          {t('loading')}
        </p>
      )}
    </>
  )
}

function FollowForm({ onFound }: { onFound: (order: FollowedOrder) => void }) {
  const t = useTranslations('FollowOrder')
  const atCheckout = useTranslations('Checkout')
  const here = useHere()
  const form = useRef<HTMLFormElement>(null)
  const message = useRef<HTMLDivElement>(null)
  /** A second press can come before the page is drawn anew. */
  const isAsking = useRef(false)
  const [waiting, setWaiting] = useState(false)
  const [wrong, setWrong] = useState<Partial<Record<FollowField, Wrong>>>({})
  const [says, setSays] = useState<NotShown | null>(null)
  /** What the last press led to: a new one each time, also when it says the same. */
  const [followed, setFollowed] = useState<Followed | null>(null)

  // To the first field that is wrong, or to the sentence: a phone then takes its keyboard away from in front of it.
  useEffect(() => {
    if (followed?.is === 'wrong')
      document.getElementById(FOLLOW_FIELDS.find((field) => followed.fields[field])!)?.focus()
    else if (followed) message.current?.focus()
  }, [followed])

  async function press(click: { detail: number }) {
    if (isAsking.current || isSecondPress('follow', click)) return
    isAsking.current = true
    setWaiting(true)
    setWrong({})
    setSays(null)
    const typed = Object.fromEntries(new FormData(form.current!)) as Record<FollowField, string>
    const followed = await followOrder(here, typed)
    answered('follow')
    isAsking.current = false
    setWaiting(false)
    if (followed.is === 'order') return onFound(followed.order)
    if (followed.is === 'wrong') setWrong(followed.fields)
    else setSays(followed)
    setFollowed(followed)
  }

  const sentence = (name: FollowField) => {
    const what = wrong[name]
    if (!what) return null
    if (what === 'tooLong') return atCheckout('tooLong', { most: MOST_TO_FOLLOW[name] })
    if (what === 'missing') return name === 'number' ? t('missingNumber') : atCheckout('missing.email')
    return atCheckout(name === 'number' ? 'notValid' : 'notValidEmail')
  }

  return (
    // Enter in a field presses the button. Nothing is ever sent as a form, so nothing that was typed can come into an address.
    <form
      ref={form}
      method="post"
      noValidate
      onSubmit={(event) => event.preventDefault()}
      onChange={({ target }) =>
        setWrong((all) => ({ ...all, [(target as unknown as HTMLInputElement).name]: undefined }))
      }
      className="mt-2 grid gap-4"
    >
      <p className="mb-2 text-pretty text-muted">{t('about')}</p>
      <FormField
        name="number"
        label={t('number')}
        hint={t('numberWhere')}
        wrong={sentence('number')}
        readOnly={waiting}
        // Read from left to right in Arabic too. No browser keeps it for the next time.
        dir="ltr"
        autoComplete="off"
        autoCapitalize="characters"
      />
      <FormField name="email" label={atCheckout('email')} wrong={sentence('email')} readOnly={waiting} {...EMAIL} />
      <div>
        <div ref={message} role="status" tabIndex={-1}>
          {says && (
            <div className="border-2 border-ink p-4">
              <Sentence says={says} />
            </div>
          )}
          {waiting && <p>{t('asking')}</p>}
        </div>
        <button
          type="submit"
          aria-disabled={waiting || undefined}
          onClick={press}
          className="slow-to-fade mt-4 min-h-12 w-full cursor-pointer bg-accent px-6 py-3 text-on-accent hover:underline"
        >
          {t('show')}
        </button>
      </div>
    </form>
  )
}

function Sentence({ says }: { says: NotShown }) {
  const t = useTranslations('FollowOrder')
  const clock = useClock()
  return <p>{says.is === 'tooManyTries' ? t(says.is, { time: clock(says.from) }) : t(says.is)}</p>
}
