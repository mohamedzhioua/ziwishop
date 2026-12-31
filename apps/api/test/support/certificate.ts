import { generateKeyPairSync, randomBytes, sign } from 'node:crypto'

/** One value of DER, the way in which a certificate is written: its kind, its length and what is in it. */
function der(kind: number, ...inside: Buffer[]): Buffer {
  const all = Buffer.concat(inside)
  const { length } = all
  const size = length < 0x80 ? [length] : length < 0x100 ? [0x81, length] : [0x82, length >> 8, length & 0xff]
  return Buffer.concat([Buffer.from([kind, ...size]), all])
}
const list = (...inside: Buffer[]) => der(0x30, ...inside)
const name = (hex: string) => der(0x06, Buffer.from(hex, 'hex'))
const day = (moment: Date) => der(0x17, Buffer.from(`${moment.toISOString().replace(/\D/g, '').slice(2, 14)}Z`))

/**
 * A certificate that nobody but itself vouches for, good for this address (IPv4) and for a day, with its key. Both are made anew
 * for each test, so no key lies in the repository. Node can read a certificate and make none.
 */
export function selfSigned(address: string): { key: string; cert: string } {
  const { privateKey, publicKey } = generateKeyPairSync('ec', { namedCurve: 'prime256v1' })
  const ecdsaWithSha256 = list(name('2a8648ce3d040302'))
  const itself = list(der(0x31, list(name('550403'), der(0x0c, Buffer.from('mail receiver of a test')))))
  const forAddress = list(der(0x87, Buffer.from(address.split('.').map(Number))))
  const content = list(
    der(0xa0, der(0x02, Buffer.from([2]))),
    der(0x02, Buffer.concat([Buffer.from([1]), randomBytes(8)])),
    ecdsaWithSha256,
    itself,
    list(day(new Date(Date.now() - 3_600_000)), day(new Date(Date.now() + 86_400_000))),
    itself,
    publicKey.export({ type: 'spki', format: 'der' }),
    der(0xa3, list(list(name('551d11'), der(0x04, forAddress)))),
  )
  const signed = list(content, ecdsaWithSha256, der(0x03, Buffer.from([0]), sign('sha256', content, privateKey)))
  return {
    key: privateKey.export({ type: 'pkcs8', format: 'pem' }).toString(),
    cert: `-----BEGIN CERTIFICATE-----\n${signed
      .toString('base64')
      .match(/.{1,64}/g)!
      .join('\n')}\n-----END CERTIFICATE-----\n`,
  }
}
