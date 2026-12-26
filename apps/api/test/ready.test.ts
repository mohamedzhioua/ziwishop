import type { NestFastifyApplication } from '@nestjs/platform-fastify'
import { afterEach, describe, expect, it } from 'vitest'
import { loadConfig } from '../src/config.js'
import { createApp } from '../src/create-app.js'
import { useDatabase } from './support/database.js'

let app: NestFastifyApplication

async function askReady(DATABASE_URL: string) {
  app = await createApp(loadConfig({ DATABASE_URL }))
  app.useLogger(false)
  await app.init()
  await app.getHttpAdapter().getInstance().ready()
  return app.inject('/api/health/ready')
}

afterEach(() => app.close())

describe('GET /api/health/ready', { tags: ['database'] }, () => {
  const database = useDatabase()

  it('answers ok when the database answers', async () => {
    const answer = await askReady(database.url)

    expect(answer.statusCode).toBe(200)
    expect(answer.json()).toEqual({ status: 'ok' })
  })
})

describe('GET /api/health/ready, without a database', () => {
  it('answers 503 as problem+json, and does not say where the database should be', async () => {
    const answer = await askReady('postgresql://ziwi:ziwi@127.0.0.1:1/ziwi')

    expect(answer.statusCode).toBe(503)
    expect(answer.headers['content-type']).toMatch(/^application\/problem\+json/)
    expect(answer.json()).toEqual({
      type: 'about:blank',
      title: 'Service Unavailable',
      status: 503,
      detail: 'The server could not answer this request.',
    })
  })
})
