'use client'

import { createContext, use, useEffect, useState, type ReactNode } from 'react'

interface Size {
  /** The code of the variant. */
  code: string
  name: string
  price: string
}

const Choice = createContext<{ size?: Size; choose: (size: Size) => void }>({ choose: () => {} })

/**
 * The part of a product's page in which a size is chosen: its price stands above the buttons, and the button below them puts
 * it into the bag.
 */
export function SizeChoice({ className, children }: { className: string; children: ReactNode }) {
  const [size, setSize] = useState<Size>()
  // Each time it is drawn a button says again that it is chosen. The same size again changes nothing.
  const choose = (next: Size) => setSize((before) => (before?.code === next.code ? before : next))
  // Another size than the one in the address was chosen: that one leaves the address, or "back" and a reload would choose it
  // again. With `null` the router of Next.js hears of the new address and puts in what it keeps there itself. Given
  // `history.state`, it would not hear of it, and could write the old address again.
  useEffect(() => {
    const address = new URL(location.href)
    const named = address.searchParams.get('size')
    if (!size || named === null || named === size.code) return
    address.searchParams.delete('size')
    history.replaceState(null, '', address)
  }, [size])
  return (
    <Choice value={{ size, choose }}>
      <div className={className}>{children}</div>
    </Choice>
  )
}

/** The price of the size that was chosen. Until then, and without a script, what stands in here. */
export function ChosenPrice({ children }: { children: ReactNode }) {
  return use(Choice).size?.price ?? children
}

/** The size that was chosen. */
export const useChosenSize = () => use(Choice).size

/** Whether the address names this size. An address in the facts for search engines does (`lib/product-address.ts`). */
const isInAddress = (code: string) => new URLSearchParams(location.search).get('size') === code

interface RadioProps extends Size {
  soldOut: boolean
  /** The id of what a screen reader says after the button. */
  describedBy?: string
}

/** The browser's own radio button, drawn as the box around its label. */
export function SizeRadio({ code, name, price, soldOut, describedBy }: RadioProps) {
  const { choose } = use(Choice)
  return (
    <input
      type="radio"
      name="size"
      value={code}
      disabled={soldOut}
      aria-describedby={describedBy}
      // On a slow line a buyer can choose before this script is there. Then the choice is found here, and it counts more than
      // the size in the address. That one is chosen here and not on the server: the page is kept once for all sizes.
      ref={(input) => {
        if (!input) return
        if (!soldOut && isInAddress(code) && !document.querySelector('input[name=size]:checked')) input.checked = true
        if (input.checked) choose({ code, name, price })
      }}
      onChange={() => choose({ code, name, price })}
      // A browser that loads the page again would put its old choice back, and the price would not know.
      autoComplete="off"
      // Where a device takes away our colours, the thick line alone says which one is chosen.
      className="peer absolute inset-0 appearance-none border border-muted checked:border-4 checked:border-accent checked:bg-accent disabled:border-line"
    />
  )
}
