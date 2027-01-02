import type { MetadataRoute } from 'next'

/** What a phone needs to put the shop on its home screen. It opens in the browser, like every other link. */
export default function manifest(): MetadataRoute.Manifest {
  const sizes = [192, 512]
  const icon = (name: string, purpose: 'any' | 'maskable') =>
    sizes.map((size) => ({
      src: `/icons/phone/${name}-${size}.png`,
      sizes: `${size}x${size}`,
      type: 'image/png',
      purpose,
    }))

  return {
    name: 'ZIWI',
    short_name: 'ZIWI',
    start_url: '/',
    display: 'browser',
    // The colour `page` of globals.css. This file cannot read it there.
    background_color: '#faf6ef',
    theme_color: '#faf6ef',
    // The phone cuts a "maskable" one to a shape of its own.
    icons: [...icon('icon', 'any'), ...icon('maskable', 'maskable')],
  }
}
