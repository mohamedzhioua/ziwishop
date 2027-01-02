import { mutationOptions } from '@tanstack/react-query'
import { adminProductsFileDownload } from '@ziwishop/api-client'
import { answerWithin, api, DOWNLOAD_WITHIN_MS } from '../lib/api'
import { shopHere } from '../lib/shop'
import type { Language } from './languages'

/** The name of everything that moves a file with products, out or in. A new load of the page would cut it off. */
export const productsFile = ['products-file']

/**
 * Puts the file with all products among the downloads of the browser, and gives back its name. It is there whole or not at
 * all: a file that breaks off on its way is an error. The language says which signs the spreadsheet of the reader expects.
 */
export const productsDownload = mutationOptions({
  mutationKey: productsFile,
  mutationFn: async (language: Language) => {
    const shop = shopHere()
    const { data: file } = await adminProductsFileDownload({
      client: api,
      path: { shop },
      query: { language },
      parseAs: 'blob',
      signal: answerWithin(undefined, DOWNLOAD_WITHIN_MS),
      throwOnError: true,
    })
    // A page from another program on that address is no file with products.
    if (!file.type.startsWith('text/csv')) throw new TypeError(`"${file.type}" is no CSV file`)
    const name = `${shop}-products-${today()}.csv`
    download(file, name)
    return name
  },
  networkMode: 'always',
})

/** The day by the clock of the reader, such as 2026-12-28. So the names of several files stand in the order of their days. */
function today(): string {
  const now = new Date()
  return [now.getFullYear(), now.getMonth() + 1, now.getDate()].map((part) => String(part).padStart(2, '0')).join('-')
}

function download(file: Blob, name: string) {
  const link = document.createElement('a')
  link.href = URL.createObjectURL(file)
  link.download = name
  link.click()
  // The browser has taken the file with the click. Without this it would stay in the memory until the page is closed.
  URL.revokeObjectURL(link.href)
}
