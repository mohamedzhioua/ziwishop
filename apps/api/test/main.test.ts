import { mkdtemp, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import path from 'node:path'
import { pathToFileURL } from 'node:url'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { JOBS, type Kind } from '../src/known-jobs.js'
import { startApi, type RunningApi } from './support/running-api.mjs'

/** On a busy computer. */
const SOON = { timeout: 30_000, interval: 200 }

/** The tests of the API never run `main.ts`. This one runs the program that was built, as the server does. */
describe('the built program', { tags: ['database'] }, () => {
  let folder: string
  let api: RunningApi

  beforeAll(async () => {
    folder = await mkdtemp(path.join(tmpdir(), 'ziwi-main-'))
    const stops = pathToFileURL(path.resolve(import.meta.dirname, 'support/stops-when-asked.mjs')).href
    api = (await startApi({ STOP_FILE: path.join(folder, 'stop'), NODE_OPTIONS: `--import=${stops}` }))!
  }, 240_000)
  afterAll(async () => {
    await api.close()
    await rm(folder, { recursive: true, force: true })
  }, 60_000)

  it('says once that it sends no e-mail, because no mail server is set', () => {
    expect(api.said().match(/MAIL_URL is empty: no e-mail is sent/g)).toHaveLength(1)
  })

  it('does its jobs, and ends the list of work in order when it is asked to stop', { timeout: 90_000 }, async () => {
    const timed = (Object.entries(JOBS) as [string, Kind][]).filter(([, { every }]) => every).map(([name]) => name)
    const names = async () => (await api.run('SELECT name FROM pgboss.schedule ORDER BY name')).map(({ name }) => name)
    await expect.poll(names, SOON).toEqual(timed.toSorted())
    // Whoever does jobs has a row here. One that is torn away leaves it as it is.
    const lists = 'SELECT stopped_on IS NOT NULL AS "hasEnded" FROM pgboss.instance'
    await expect.poll(() => api.run(lists), SOON).toEqual([{ hasEnded: false }])

    await writeFile(path.join(folder, 'stop'), '')
    await expect.poll(() => api.run(lists), SOON).toEqual([{ hasEnded: true }])
    const isOver = () =>
      fetch(`${api.origin}/api/health/live`).then(
        () => false,
        () => true,
      )
    await expect.poll(isOver, SOON).toBe(true)
  })
})
