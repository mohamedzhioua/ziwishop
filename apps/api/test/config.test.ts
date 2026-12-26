import { readFileSync } from 'node:fs'
import { parseEnv } from 'node:util'
import { describe, expect, it } from 'vitest'
import { envSchema, loadConfig } from '../src/config.js'

describe('loadConfig', () => {
  it('has a default for every variable', () => {
    expect(loadConfig({})).toEqual({
      NODE_ENV: 'production',
      HOST: '127.0.0.1',
      PORT: 3001,
      CORS_ORIGINS: [],
      CURRENCY: 'EUR',
      DATABASE_URL: 'postgresql://ziwi:ziwi@127.0.0.1:5435/ziwi',
    })
  })

  it('reads CORS_ORIGINS as a comma list', () => {
    const config = loadConfig({
      CORS_ORIGINS: 'https://shop.example, http://localhost:3000',
    })

    expect(config.CORS_ORIGINS).toEqual(['https://shop.example', 'http://localhost:3000'])
  })

  it.each(['abc', '0', '65536', '30.5', ''])('refuses PORT=%j', (PORT) => {
    expect(() => loadConfig({ PORT })).toThrow(/\bPORT\b/)
  })

  it.each(['*', 'https://shop.example,*', 'https://*.shop.example', 'https://shop.example/', 'shop.example'])(
    'refuses CORS_ORIGINS=%j',
    (CORS_ORIGINS) => {
      expect(() => loadConfig({ CORS_ORIGINS })).toThrow(/\bCORS_ORIGINS\b/)
    },
  )

  it.each(['', 'eur', 'EURO', '€'])('refuses CURRENCY=%j', (CURRENCY) => {
    expect(() => loadConfig({ CURRENCY })).toThrow(/\bCURRENCY\b/)
  })

  it.each([
    '',
    'ziwi',
    'mysql://ziwi:ziwi@127.0.0.1/ziwi',
    'postgres://ziwi:ziwi@127.0.0.1/ziwi',
    'postgresql://',
    'postgresql:///ziwi',
    'postgresql://ziwi:ziwi@127.0.0.1:5435',
    'postgresql://ziwi:ziwi@127.0.0.1:5435/',
    'postgresql://ziwi:ziwi@127.0.0.1:99999/ziwi',
  ])('refuses DATABASE_URL=%j, and does not repeat it: it can hold a password', (DATABASE_URL) => {
    expect(() => loadConfig({ DATABASE_URL })).toThrow(
      /^Bad environment:\n {2}DATABASE_URL: must be a whole address, [^@]*$/,
    )
  })
})

describe('.env.example', () => {
  const example = parseEnv(readFileSync(new URL('../.env.example', import.meta.url), 'utf8'))

  it('lists exactly the variables of the schema', () => {
    expect(Object.keys(example).sort()).toEqual(Object.keys(envSchema.shape).sort())
  })

  it('holds values the API accepts', () => {
    expect(() => loadConfig(example)).not.toThrow()
  })
})
