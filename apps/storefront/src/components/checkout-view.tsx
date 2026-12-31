'use client'

import type { Checkout, Order } from '@ziwishop/api-client'
import { useFormatter, useLocale, useTranslations } from 'next-intl'
import { useCallback, useEffect, useRef, useState } from 'react'

import { useRouter } from '@/i18n/navigation'
import { buy, openCheckout, type Bought, type Opened, type Wrong } from '@/lib/checkout'
import { priceText } from '@/lib/price'
import { answered, isSecondPress } from '@/lib/second-press'
import { FIELDS, forgetTyped, keepTyped, readTyped, useTypedEnds, type Field, type Typed } from '@/lib/typed'

import { CheckoutField } from './checkout-field'
import { CheckoutOrder, Ordered } from './checkout-order'
import { CheckoutSays, useClock, type Changed, type Says } from './checkout-says'
import { useLeaveFocusTo } from './leave-focus'

/** The checkout of this browser's bag: from the held pieces to the number of the order. The API decides all of it. */
export function CheckoutView() {
  const t = useTranslations('Checkout')
  const locale = useLocale()
  const router = useRouter()
  const [opened, setOpened] = useState<Opened | null>(null)
  const [done, setDone] = useState<{ number: string; order?: Order } | null>(null)
  const isEmpty = opened?.is === 'empty'

  useEffect(() => {
    let isLeft = false
    void openCheckout(locale).then((opened) => isLeft || setOpened(opened))
    return () => {
      isLeft = true
    }
  }, [locale])

  // The page of the bag says so, and names the last order: somebody may have loaded this page again after a purchase. It takes
  // the place of this one, so "back" does not lead here again. What was typed for that purchase has served.
  useEffect(() => {
    if (!isEmpty) return
    forgetTyped(locale)
    router.replace('/bag')
  }, [isEmpty, locale, router])

  if (done) return <Ordered {...done} />
  return (
    <>
      <h1 id="checkout" tabIndex={-1} className="mt-4 text-h2">
        {t('title')}
      </h1>
      {!opened || isEmpty ? (
        <p role="status" className="min-h-[60svh] pt-6 text-lead text-muted noscript:hidden">
          {t('loading')}
        </p>
      ) : opened.is === 'open' ? (
        <CheckoutForm
          checkout={opened.checkout}
          onChanged={(checkout) => setOpened({ is: 'open', checkout })}
          onDone={(number, order) => setDone({ number, order })}
        />
      ) : (
        <NotOpen says={opened} onAgain={async () => setOpened(await openCheckout(locale))} />
      )}
    </>
  )
}

/** There is no checkout now. Another try can help, but for a piece that is gone and for a country in which nobody can buy. */
function NotOpen({ says, onAgain }: { says: Says; onAgain: () => Promise<void> }) {
  const t = useTranslations()
  const [trying, setTrying] = useState(false)
  const button = useLeaveFocusTo('checkout')
  const canHelp = says.is !== 'noCheckout' && !(says.is === 'inTheWay' && says.lines.length > 0)

  async function tryAgain() {
    setTrying(true)
    await onAgain()
    setTrying(false)
  }

  return (
    <div className="grid justify-items-start gap-5 pt-6">
      <div role="status">{says.is === 'failed' ? <p>{t('Checkout.notOpen')}</p> : <CheckoutSays says={says} />}</div>
      {canHelp && (
        <>
          <button
            ref={button}
            type="button"
            aria-disabled={trying || undefined}
            onClick={() => trying || tryAgain()}
            className="slow-to-fade cursor-pointer bg-accent px-6 py-3 text-on-accent hover:underline"
          >
            {t('Unavailable.tryAgain')}
          </button>
          <p role="status" className="text-muted">
            {trying && t('Unavailable.trying')}
          </p>
        </>
      )}
    </div>
  )
}

interface FormProps {
  checkout: Checkout
  onChanged: (checkout: Checkout) => void
  onDone: (number: string, order?: Order) => void
}

function CheckoutForm({ checkout, onChanged, onDone }: FormProps) {
  const t = useTranslations('Checkout')
  const inBag = useTranslations('Bag')
  const format = useFormatter()
  const clock = useClock()
  const locale = useLocale()
  const [before] = useState(() => readTyped(locale))
  const form = useRef<HTMLFormElement>(null)
  const message = useRef<HTMLDivElement>(null)
  /** A second press can come before the page is drawn anew. */
  const isBuying = useRef(false)
  const [waiting, setWaiting] = useState(false)
  const [wrong, setWrong] = useState<Partial<Record<Field, Wrong>>>({})
  const [says, setSays] = useState<Says | null>(null)
  /** What the last press led to: a new one each time, also when it says the same. */
  const [bought, setBought] = useState<Bought | null>(null)
  const { bag, ends, addressNeeds } = checkout

  useEffect(() => {
    if (bought?.is === 'wrong') document.getElementById(FIELDS.find((field) => bought.fields[field])!)?.focus()
    // The keyboard leaves the button, so that a key which is still pressed does not buy what nobody has looked at yet.
    if (bought?.is === 'changed') message.current?.focus()
  }, [bought])

  useTypedEnds(
    useCallback(() => {
      for (const field of form.current!.querySelectorAll('input')) field.value = ''
    }, []),
  )

  const typed = () => Object.fromEntries(new FormData(form.current!)) as Typed

  async function press(click: { detail: number }) {
    if (isBuying.current || isSecondPress('order', click)) return
    isBuying.current = true
    setWaiting(true)
    setWrong({})
    setSays(null)
    keepTyped(locale, typed())
    const bought = await buy(locale, checkout, typed())
    await learn(bought)
    setBought(bought)
    answered('order')
    setWaiting(false)
    isBuying.current = false
  }

  async function learn(bought: Bought) {
    switch (bought.is) {
      case 'ordered':
      case 'alreadyOrdered':
        forgetTyped(locale)
        if (bought.is === 'ordered') onDone(bought.order.number, bought.order)
        else onDone(bought.number)
        return
      case 'wrong':
        return setWrong(bought.fields)
      case 'changed': {
        const now = await openCheckout(locale)
        if (now.is !== 'open') return setSays(now)
        onChanged(now.checkout)
        return setSays({ is: 'changed', what: whatChanged(checkout, now.checkout) })
      }
      default:
        setSays(bought)
    }
  }

  return (
    // Only the button orders: Enter in a field does not, because an order has to be paid. So nothing here is ever sent as a form,
    // and nothing that was typed can come into an address.
    <form
      ref={form}
      method="post"
      noValidate
      onSubmit={(event) => event.preventDefault()}
      onChange={({ target }) => {
        keepTyped(locale, typed())
        setWrong((all) => ({ ...all, [(target as unknown as HTMLInputElement).name]: undefined }))
      }}
      className="grid gap-8"
    >
      <p className="mt-2 text-muted">{t('held', { time: clock(ends) })}</p>
      <section aria-labelledby="contact" className="grid gap-4">
        <h2 id="contact" className="text-h3">
          {t('contact')}
        </h2>
        <CheckoutField name="email" typed={before.email} wrong={wrong.email} isSent={waiting} />
        {addressNeeds.includes('phone') && (
          <CheckoutField name="phone" typed={before.phone} wrong={wrong.phone} hint={t('phoneWhy')} isSent={waiting} />
        )}
      </section>
      <section aria-labelledby="address" className="grid gap-4">
        <h2 id="address" className="text-h3">
          {t('address')}
        </h2>
        {(['name', 'addressLine1', 'addressLine2', 'postcode', 'town'] as const).map(
          (name) =>
            (name !== 'postcode' || addressNeeds.includes(name)) && (
              <CheckoutField key={name} name={name} typed={before[name]} wrong={wrong[name]} isSent={waiting} />
            ),
        )}
      </section>
      {/* One way of each, so there is nothing to choose, and nothing that looks as if there were. */}
      <section aria-labelledby="delivery">
        <h2 id="delivery" className="text-h3">
          {inBag('delivery')}
        </h2>
        <p className="mt-2 flex flex-wrap justify-between gap-x-4">
          <span>{t('home')}</span>
          {bag.delivery && (
            <span className="whitespace-nowrap">
              {bag.delivery.amount === 0 ? inBag('free') : priceText(format, bag.delivery)}
            </span>
          )}
        </p>
      </section>
      <section aria-labelledby="way-to-pay">
        <h2 id="way-to-pay" className="text-h3">
          {t('wayToPay')}
        </h2>
        <p className="mt-2">{t('cash')}</p>
      </section>
      <CheckoutOrder {...checkout} />
      <div>
        <p className="text-muted">{t('agree')}</p>
        <div ref={message} role="status" tabIndex={-1}>
          {says && (
            <div className="mt-4 border-2 border-ink p-4">
              <CheckoutSays says={says} />
            </div>
          )}
          {waiting && <p className="mt-4">{t('ordering')}</p>}
        </div>
        <button
          type="button"
          aria-disabled={waiting || undefined}
          onClick={press}
          className="slow-to-fade mt-4 min-h-12 w-full cursor-pointer bg-accent px-6 py-3 text-on-accent hover:underline"
        >
          {t('order')}
        </button>
      </div>
    </form>
  )
}

/** What the buyer has not seen yet. */
function whatChanged(before: Checkout, now: Checkout): Changed[] {
  const linesOf = ({ bag }: Checkout) =>
    bag.lines.map(({ code, pieces, price }) => `${code} ${pieces} ${price?.amount}`)
  const changed: Changed[] = []
  if (linesOf(before).join() !== linesOf(now).join()) changed.push('changedPieces')
  if (before.bag.delivery?.amount !== now.bag.delivery?.amount) changed.push('changedDelivery')
  if (before.returnDays !== now.returnDays || before.returnFee.amount !== now.returnFee.amount)
    changed.push('changedReturns')
  return changed
}
