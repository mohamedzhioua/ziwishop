'use client'

import { createContext, use, useState, type ReactNode } from 'react'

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

/** The browser's own radio button, drawn as the box around its label. */
export function SizeRadio({ code, name, price, soldOut }: Size & { soldOut: boolean }) {
  const { choose } = use(Choice)
  return (
    <input
      type="radio"
      name="size"
      value={code}
      disabled={soldOut}
      // On a slow line a buyer can choose before this script is there. Then the choice is found here.
      ref={(input) => {
        if (input?.checked) choose({ code, name, price })
      }}
      onChange={() => choose({ code, name, price })}
      // A browser that loads the page again would put its old choice back, and the price would not know.
      autoComplete="off"
      // Where a device takes away our colours, the thick line alone says which one is chosen.
      className="peer absolute inset-0 appearance-none border border-muted checked:border-4 checked:border-accent checked:bg-accent disabled:border-line"
    />
  )
}
