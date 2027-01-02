import { once } from 'node:events'
import { readFileSync } from 'node:fs'
import type { AddressInfo } from 'node:net'
import { connect } from 'node:net'
import { text } from 'node:stream/consumers'
import type { NestFastifyApplication } from '@nestjs/platform-fastify'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { loadConfig } from '../src/config.js'
import { createApp } from '../src/create-app.js'
import { HealthController } from '../src/health/health.controller.js'

const shop = 'https://shop.example'

const { version } = JSON.parse(readFileSync(new URL('../package.json', import.meta.url), 'utf8')) as { version: string }

let app: NestFastifyApplication

beforeEach(async () => {
  // Nobody answers there: what these tests ask needs no database.
  const DATABASE_URL = 'postgresql://ziwi:ziwi@127.0.0.1:1/ziwi'
  app = await createApp(loadConfig({ CORS_ORIGINS: shop, DATABASE_URL }))
  app.useLogger(false)
})

afterEach(async () => {
  await app.close()
})

async function start(): Promise<void> {
  await app.init()
  await app.getHttpAdapter().getInstance().ready()
}

describe('GET /api/health/live', () => {
  it('answers ok with the package version', async () => {
    await start()
    const answer = await app.inject('/api/health/live')

    expect(answer.statusCode).toBe(200)
    expect(answer.json()).toEqual({ status: 'ok', version })
  })
})

describe('error answers', () => {
  it.each(['/api/unknown', '/outside-the-prefix'])('answers 404 as problem+json for %s', async (url) => {
    await start()
    const answer = await app.inject(url)

    expect(answer.statusCode).toBe(404)
    expect(answer.headers['content-type']).toMatch(/^application\/problem\+json/)
    expect(answer.json()).toEqual({
      type: 'about:blank',
      title: 'Not Found',
      status: 404,
      detail: `Cannot GET ${url}`,
    })
  })

  it('answers 400 as problem+json for a malformed URL', async () => {
    await start()
    const answer = await app.inject('/api/%zz')

    expect(answer.statusCode).toBe(400)
    expect(answer.headers['content-type']).toMatch(/^application\/problem\+json/)
    expect(answer.json()).toMatchObject({ title: 'Bad Request', status: 400 })
  })

  it.each([
    [400, 'is half a JSON', 'application/json', '{"sizes": ['],
    [413, 'is over 1 MB', 'application/json', JSON.stringify({ sizes: 'x'.repeat(1024 * 1024) })],
    [415, 'is no JSON', 'application/xml', '<sizes/>'],
    [415, 'is a picture, which only the route for pictures takes', 'image/jpeg', 'a picture'],
  ])('answers %i as problem+json when the body %s', async (status, _, type, payload) => {
    await start()
    const answer = await app.inject({
      method: 'PUT',
      url: '/api/admin/ziwi/sizes',
      headers: { 'content-type': type },
      payload,
    })

    expect(answer.statusCode).toBe(status)
    expect(answer.headers['content-type']).toMatch(/^application\/problem\+json/)
    expect(answer.json()).toMatchObject({ type: 'about:blank', status })
  })

  it('answers 500 as problem+json without the message or the stack', async () => {
    vi.spyOn(app.get(HealthController), 'live').mockImplementation(() => {
      throw new Error('secret-of-the-server')
    })
    await start()
    const answer = await app.inject('/api/health/live')

    expect(answer.statusCode).toBe(500)
    expect(answer.headers['content-type']).toMatch(/^application\/problem\+json/)
    expect(answer.json()).toEqual({
      type: 'about:blank',
      title: 'Internal Server Error',
      status: 500,
      detail: 'The server could not answer this request.',
    })
  })

  it('answers 400 as problem+json when the request is not HTTP', async () => {
    await app.listen(0, '127.0.0.1')
    const { port } = app.getHttpServer().address() as AddressInfo
    const socket = connect(port, '127.0.0.1')
    await once(socket, 'connect')
    socket.write('this is not http\r\n\r\n')
    const answer = await text(socket)

    expect(answer).toMatch(/^HTTP\/1\.1 400 Bad Request\r\n/)
    expect(answer).toContain('Content-Type: application/problem+json\r\n')
    expect(JSON.parse(answer.split('\r\n\r\n')[1] ?? '')).toMatchObject({
      title: 'Bad Request',
      status: 400,
    })
  })
})

describe('CORS', () => {
  it('allows a listed origin, without credentials', async () => {
    await start()
    const answer = await app.inject({
      url: '/api/health/live',
      headers: { origin: shop },
    })

    expect(answer.headers['access-control-allow-origin']).toBe(shop)
    expect(answer.headers).not.toHaveProperty('access-control-allow-credentials')
  })

  it('does not allow an unlisted origin', async () => {
    await start()
    const answer = await app.inject({
      url: '/api/health/live',
      headers: { origin: 'https://other.example' },
    })

    expect(answer.headers).not.toHaveProperty('access-control-allow-origin')
  })

  it('lets a page of a listed origin change data', async () => {
    await start()
    const answer = await app.inject({
      method: 'OPTIONS',
      url: '/api/admin/ziwi/sizes',
      headers: {
        origin: shop,
        'access-control-request-method': 'PUT',
        'access-control-request-headers': 'content-type',
      },
    })

    expect(answer.headers['access-control-allow-methods']).toBe('GET, HEAD, POST, PUT, DELETE')
    expect(answer.headers['access-control-allow-headers']).toBe('content-type')
  })
})
