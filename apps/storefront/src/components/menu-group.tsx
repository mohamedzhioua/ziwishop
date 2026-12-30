'use client'

import { useEffect, useRef, type ReactNode } from 'react'

/**
 * An entry of the menu that opens. The browser itself does that, so it works without a script, and it closes the one that
 * was open before. The script only closes it as well when somebody is done with it.
 */
export function MenuGroup({ name, children }: { name: ReactNode; children: ReactNode }) {
  const group = useRef<HTMLDetailsElement>(null)
  const close = () => {
    group.current!.open = false
  }

  useEffect(() => {
    const onPointerDown = ({ target }: PointerEvent) => {
      if (!group.current!.contains(target as Node)) close()
    }
    const onKeyDown = ({ key }: KeyboardEvent) => {
      if (key !== 'Escape' || !group.current!.open) return
      // The keyboard would lose its place in what closes.
      if (group.current!.contains(document.activeElement)) group.current!.querySelector('summary')!.focus()
      close()
    }
    document.addEventListener('pointerdown', onPointerDown)
    document.addEventListener('keydown', onKeyDown)
    return () => {
      document.removeEventListener('pointerdown', onPointerDown)
      document.removeEventListener('keydown', onKeyDown)
    }
  }, [])

  return (
    <details
      ref={group}
      name="menu"
      className="group"
      // The Tab key left it. It lies over the page, and would hide what the keyboard is on now.
      onBlur={({ relatedTarget }) => {
        if (relatedTarget && !group.current!.contains(relatedTarget)) close()
      }}
    >
      <summary className="flex min-h-11 cursor-pointer list-none items-center underline-offset-4 group-open:underline group-has-aria-[current]:underline hover:underline [&::-webkit-details-marker]:hidden">
        {name}
      </summary>
      {/* It hangs on the header, so the row of the menu can be swiped and does not cut it off. */}
      <div className="absolute inset-x-0 top-full z-10 border-y border-line bg-page px-gutter py-3 whitespace-normal">
        {/* A link leads on, and the frame stays as it is. */}
        <ul
          className="grid gap-x-6 text-body md:grid-cols-[repeat(auto-fill,minmax(14rem,1fr))]"
          onClick={({ target }) => {
            if ((target as Element).closest('a')) close()
          }}
        >
          {children}
        </ul>
      </div>
    </details>
  )
}
