import type { ImageLoaderProps } from 'next/image'

/**
 * The address of one file of a picture. Next.js asks this for each width that `next.config.ts` names: all of them are ready
 * (docs/adr/0028). It runs in the browser as well, so it reads no setting.
 */
export default function pictureAddress({ src, width }: ImageLoaderProps): string {
  return `${src}/${width}.webp`
}
