import type { ShopPicture } from '@ziwishop/api-client'
import Image from 'next/image'

interface Props {
  picture: ShopPicture
  /** Of its text, where it came in the main language. */
  language: { lang?: string; dir?: string }
  isFirstRow: boolean
}

/** The picture of a card. All cards have one shape, so a picture of another shape loses a little at its edges. */
export function CardPicture({ picture: { path, width, height, text }, language, isFirstRow }: Props) {
  return (
    <Image
      src={path}
      width={width}
      height={height}
      alt={text}
      {...language}
      sizes="(min-width: 64rem) 25vw, 50vw"
      loading={isFirstRow ? 'eager' : 'lazy'}
      className="aspect-4/5 w-full bg-tile object-cover"
    />
  )
}
