import Image from 'next/image'
import type { ReactNode } from 'react'

import { heroPhoto } from '@/content/sample'

import { Logo } from './logo'
import { typefaces } from './typefaces'

import '@/app/globals.css'

/** What is around a page that belongs to no country. Each part of such a page names its own language. */
export function StartFrame({ children }: { children: ReactNode }) {
  return (
    <html lang="en" className={typefaces.en}>
      <body className="grid min-h-dvh grid-rows-[auto_1fr] md:grid-cols-[1fr_2fr] md:grid-rows-none">
        <header className="relative h-64 bg-ink md:h-auto">
          {/* On a wide screen the photograph fills the height and is cropped at the sides, so it is drawn wider than its place. */}
          <Image
            src={heroPhoto.src}
            width={heroPhoto.width}
            height={heroPhoto.height}
            alt=""
            sizes="(min-width: 48rem) 150vh, 100vw"
            loading="eager"
            fetchPriority="high"
            className="absolute inset-0 size-full object-cover object-[70%_50%] brightness-[0.86]"
          />
          <div className="absolute px-gutter py-4 text-page">
            <Logo />
          </div>
        </header>
        <main className="px-gutter py-section md:self-center md:px-section">{children}</main>
      </body>
    </html>
  )
}
