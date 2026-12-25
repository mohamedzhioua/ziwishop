import { useTranslations } from 'next-intl'
import Image from 'next/image'

import { heroPhoto } from '@/content/sample'

// This page has no changing part: another first word of the address is a page that does not exist.
export const dynamicParams = false

export default function HomePage() {
  const t = useTranslations('Sample')

  return (
    <>
      <section className="relative h-[min(122vw,85svh)] min-h-88 overflow-hidden bg-ink text-page md:h-[clamp(27.5rem,50vw,47.5rem)]">
        {/* On a phone the photograph fills the height and is cropped at the sides, so it is drawn wider than the screen. */}
        <Image
          src={heroPhoto.src}
          width={heroPhoto.width}
          height={heroPhoto.height}
          alt={t('hero.photo')}
          sizes="(min-width: 48rem) 100vw, 183vw"
          loading="eager"
          fetchPriority="high"
          className="size-full object-cover object-[70%_50%] brightness-[0.86] motion-safe:animate-settle md:object-[62%_42%]"
        />
        {/* The words stand on the left in every language: there the photograph has room. */}
        <div className="absolute inset-x-0 bottom-0 grid [justify-content:left] gap-2 bg-linear-to-t from-ink/75 to-transparent px-gutter pt-24 pb-[clamp(1.25rem,3vw,2.5rem)]">
          <h1 className="text-h1">{t('hero.title')}</h1>
          <p className="text-lead">{t('hero.line')}</p>
        </div>
      </section>
      <section className="grid gap-x-10 gap-y-3 px-gutter pt-section md:grid-cols-2">
        <h2 className="text-h2">{t('intro.title')}</h2>
        <p className="max-w-[60ch] text-lead text-muted">{t('intro.text')}</p>
      </section>
    </>
  )
}
