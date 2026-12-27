// Opens the browser of this machine, for the browser test in this folder. `playwright-core` only drives it.
import { chromium } from 'playwright-core'

/** Chrome, or else Edge. Without either it throws, so the test never passes silently (docs/adr/0031). */
export async function openBrowser() {
  const reasons = []
  for (const channel of ['chrome', 'msedge']) {
    try {
      return await chromium.launch({ channel })
    } catch (error) {
      reasons.push(error.message)
    }
  }
  throw new Error(`No browser opens. Install Google Chrome or Microsoft Edge.\n${reasons.join('\n')}`)
}
