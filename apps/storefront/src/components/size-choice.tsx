'use client'

import { createContext, use, useState, type ReactNode } from 'react'

const Choice = createContext<{ price?: string; choose: (price: string) => void }>({ choose: () => {} })

/** The part of a product's page in which a size is chosen: its price stands above the buttons. */
export function SizeChoice({ className, children }: { className: string; children: ReactNode }) {
  const [price, choose] = useState<string>()
  return (
    <Choice value={{ price, choose }}>
      <div className={className}>{children}</div>
    </Choice>
  )
}

/** The price of the size that was chosen. Until then, and without a script, what stands in here. */
export function ChosenPrice({ children }: { children: ReactNode }) {
  return use(Choice).price ?? children
}

/** The browser's own radio button, drawn as the box around its label. */
export function SizeRadio({ code, price, soldOut }: { code: string; price: string; soldOut: boolean }) {
  const { choose } = use(Choice)
  return (
    <input
      type="radio"
      name="size"
      value={code}
      disabled={soldOut}
      // On a slow line a buyer can choose before this script is there. Then the choice is found here.
      ref={(input) => {
        if (input?.checked) choose(price)
      }}
      onChange={() => choose(price)}
      // A browser that loads the page again would put its old choice back, and the price would not know.
      autoComplete="off"
      // Where a device takes away our colours, the thick line alone says which one is chosen.
      className="peer absolute inset-0 appearance-none border border-muted checked:border-4 checked:border-accent checked:bg-accent disabled:border-line"
    />
  )
}
