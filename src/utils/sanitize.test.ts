import { describe, expect, it } from 'vitest'
import {
  replaceContentTags,
  sanitizeName,
  sanitizeNumber,
  sanitizeString,
} from './sanitize'

describe('sanitizeNumber', () => {
  it.each([
    ['1.234,5', 1234.5],
    ['12,5 %', 12.5],
    ['3 ‰', 3],
    ['-7', -7],
    [' 42 ', 42],
    [0, 0],
    [1.5, 1.5],
  ])('parses %j', (value, expected) =>
    expect(sanitizeNumber(value)).toBe(expected),
  )

  it.each(['abc', '', '1,2,3', '12 kg', '1e3', Infinity, NaN])(
    'returns NaN for %j',
    value => expect(sanitizeNumber(value)).toBeNaN(),
  )

  it('returns the default for missing or invalid values', () => {
    expect(sanitizeNumber(null, 0)).toBe(0)
    expect(sanitizeNumber(undefined, 0)).toBe(0)
    expect(sanitizeNumber('n/a', 'n/a')).toBe('n/a')
  })
})

describe('sanitizeString', () => {
  it('keeps ASCII and trims', () => {
    expect(sanitizeString('  Jahr 2024 ')).toBe('Jahr 2024')
  })

  it('replaces characters outside ASCII', () => {
    expect(sanitizeString('Preis in €')).toBe('Preis in ?')
  })
})

describe('sanitizeName', () => {
  it('reduces a name to lowercase letters and digits', () => {
    expect(sanitizeName(' CO2 Bilanz-2024 ')).toBe('co2bilanz2024')
    expect(sanitizeName(null)).toBe('')
  })
})

describe('replaceContentTags', () => {
  it('replaces animate tags with their value', () => {
    expect(replaceContentTags('Rund [animate: 1.234,5] Tonnen')).toBe(
      'Rund 1.234,5 Tonnen',
    )
  })
})
