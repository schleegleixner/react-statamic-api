import { createHash, createHmac, randomBytes } from 'crypto'
import { describe, expect, it } from 'vitest'
import { hmacSha256Hex, sha256 } from './hmac'

const hex = (bytes: Uint8Array) => Buffer.from(bytes).toString('hex')

describe('sha256', () => {
  it('matches the known digests', () => {
    expect(hex(sha256(new Uint8Array()))).toBe(
      'e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855',
    )
    expect(hex(sha256(new TextEncoder().encode('abc')))).toBe(
      'ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad',
    )
  })

  it('matches node for every length around the block boundaries', () => {
    for (let length = 0; length <= 200; length++) {
      const message = randomBytes(length)

      expect(hex(sha256(message))).toBe(
        createHash('sha256').update(message).digest('hex'),
      )
    }
  })
})

describe('hmacSha256Hex', () => {
  it('matches RFC 4231 test case 2', () => {
    expect(hmacSha256Hex('Jefe', 'what do ya want for nothing?')).toBe(
      '5bdcc146bf60754e6a042426089575c75a003f089d2739839dec58b964ec3843',
    )
  })

  it('matches node for short, long and non-ASCII keys and messages', () => {
    const samples = ['', 'a', 'pässwört €', 'k'.repeat(64), 'k'.repeat(65)]
    const messages = ['', '1767225600', 'ü'.repeat(100), 'm'.repeat(1000)]

    for (const key of [...samples, randomBytes(40).toString('base64')]) {
      for (const message of messages) {
        expect(hmacSha256Hex(key, message)).toBe(
          createHmac('sha256', key).update(message).digest('hex'),
        )
      }
    }
  })
})
