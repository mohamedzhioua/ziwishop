import type { ShopProduct } from '@ziwishop/api-client'
import { useTranslations } from 'next-intl'
import Image from 'next/image'
import type { CSSProperties } from 'react'

import { languages } from '@/i18n/routing'

/**
 * All pictures of the colour, in the order of staff: on a phone in one row that is swiped sideways, on a wide screen in two
 * columns (docs/design/README.md). None is cropped. The page knows the shape of each before it is there, so nothing jumps.
 */
export function ProductPictures({ colour: { pictures }, inMainLanguage, mainLanguage }: ShopProduct) {
  const t = useTranslations('Product')
  const isOnly = pictures.length === 1

  return (
    <div
      // With the keyboard on the row, the arrows move it.
      {...(!isOnly && { role: 'group', tabIndex: 0, 'aria-label': t('pictures') })}
      style={{ '--pictures': pictures.length } as CSSProperties}
      className={`snap-x snap-mandatory self-start overflow-x-auto focus-visible:-outline-offset-2 lg:col-span-3 lg:overflow-x-visible ${isOnly ? '' : 'max-lg:swiped'}`}
    >
      <ul className="flex md:gap-0.5 lg:grid lg:grid-cols-2">
        {pictures.map(({ path, width, height, text }, at) => (
          <li
            key={path}
            className="w-full shrink-0 snap-start bg-tile md:w-[calc(50%-1px)] md:only:w-full lg:w-auto lg:only:col-span-2"
          >
            <Image
              src={path}
              width={width}
              height={height}
              alt={text}
              {...(inMainLanguage.includes(`/colour/pictures/${at}/text`) && {
                lang: mainLanguage,
                dir: languages[mainLanguage].dir,
              })}
              sizes={
                isOnly ? '(min-width: 64rem) 60vw, 100vw' : '(min-width: 64rem) 30vw, (min-width: 48rem) 50vw, 100vw'
              }
              loading={at === 0 ? 'eager' : 'lazy'}
              fetchPriority={at === 0 ? 'high' : undefined}
              className="size-full object-contain"
            />
          </li>
        ))}
      </ul>
    </div>
  )
}
