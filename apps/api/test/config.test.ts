import { existsSync, readFileSync } from 'node:fs'
import path from 'node:path'
import { parseEnv } from 'node:util'
import { describe, expect, it } from 'vitest'
import { envSchema, loadConfig } from '../src/config.js'

const app = path.resolve(import.meta.dirname, '..')

describe('loadConfig', () => {
  it('has a default for every variable', () => {
    expect(loadConfig({})).toEqual({
      NODE_ENV: 'production',
      HOST: '127.0.0.1',
      PORT: 3001,
      CORS_ORIGINS: [],
      DATABASE_URL: 'postgresql://ziwi_app:ziwi_app@127.0.0.1:5435/ziwi',
      SHOP_URL: 'http://localhost:3000',
      PICTURES_DIR: path.join(app, 'pictures'),
      MAIL_URL: '',
      MAIL_FROM: null,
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

  it.each(['', 'shop.example', 'https://shop.example/', 'https://shop.example/tn', '*'])(
    'refuses SHOP_URL=%j',
    (SHOP_URL) => {
      expect(() => loadConfig({ SHOP_URL })).toThrow(/\bSHOP_URL\b/)
    },
  )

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

  const MAIL_FROM = 'orders@shop.example'

  it.each(['smtps://ziwi:secret@mail.example', 'smtp://mail.example:587', 'smtp://127.0.0.1:2525/'])(
    'takes MAIL_URL=%j',
    (MAIL_URL) => {
      expect(loadConfig({ MAIL_URL, MAIL_FROM }).MAIL_URL).toBe(MAIL_URL)
    },
  )

  it.each([
    'mail.example',
    'https://ziwi:secret@mail.example',
    'smtp://',
    'smtp://mail.example/box',
    'smtps://ziwi:secret@mail.example?tls.rejectUnauthorized=false',
    'smtps://ziwi:sec#ret@mail.example',
  ])('refuses MAIL_URL=%j, and does not repeat it: it can hold a password', (MAIL_URL) => {
    expect(() => loadConfig({ MAIL_URL, MAIL_FROM })).toThrow(
      /^Bad environment:\n {2}MAIL_URL: must be empty, or [^\n]*$/,
    )
    expect(() => loadConfig({ MAIL_URL, MAIL_FROM })).not.toThrow(/secret|sec#ret/)
  })

  it.each([
    ['orders@shop.example', { name: '', address: 'orders@shop.example' }],
    ['ZIWI, Tunis <orders@shop.example>', { name: 'ZIWI, Tunis', address: 'orders@shop.example' }],
  ])('reads MAIL_FROM=%j', (from, read) => {
    expect(loadConfig({ MAIL_FROM: from }).MAIL_FROM).toEqual(read)
  })

  it.each(['ZIWI', 'orders@shop.example, other@shop.example', 'ZIWI <orders>', 'ZIWI\r\nBcc: x <orders@shop.example>'])(
    'refuses MAIL_FROM=%j',
    (from) => {
      expect(() => loadConfig({ MAIL_FROM: from })).toThrow(/\bMAIL_FROM\b/)
    },
  )

  it('wants MAIL_FROM as soon as there is a mail server', () => {
    expect(() => loadConfig({ MAIL_URL: 'smtp://mail.example' })).toThrow(/MAIL_FROM: must be there when MAIL_URL is/)
  })

  it.each([
    ['photographs/of-shirts', path.join(app, 'photographs', 'of-shirts')],
    ['src', path.join(app, 'src')],
    [import.meta.dirname, import.meta.dirname],
  ])('takes PICTURES_DIR=%s, also when it is not there yet, and makes nothing', (PICTURES_DIR, folder) => {
    expect(loadConfig({ PICTURES_DIR }).PICTURES_DIR).toBe(folder)
    expect(existsSync(path.join(app, 'photographs'))).toBe(false)
  })

  it.each([
    ['that is empty', ''],
    ['that is a file', 'package.json'],
    ['inside a file', 'package.json/pictures'],
  ])('refuses a PICTURES_DIR %s, in words', (_, PICTURES_DIR) => {
    expect(() => loadConfig({ PICTURES_DIR })).toThrow(/^Bad environment:\n {2}PICTURES_DIR: must be a folder [^\n]*$/)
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
