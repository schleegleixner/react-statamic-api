import { afterEach, describe, expect, it, vi } from 'vitest'
import { getRequestSecret, redactSecrets, safeEqual } from './secret'

afterEach(() => vi.unstubAllEnvs())

describe('safeEqual', () => {
  it('accepts equal strings only', () => {
    expect(safeEqual('s3cret', 's3cret')).toBe(true)
  })

  it.each([
    ['s3cret', 's3creT'],
    ['s3cret', 's3cre'],
    ['abab', 'ab'],
    ['ab', 'abab'],
    ['', ''],
    ['', 'a'],
    ['a', ''],
    [undefined, 'a'],
    ['a', null],
    [1, 1],
  ])('rejects %j / %j', (a, b) => expect(safeEqual(a, b)).toBe(false))
})

describe('getRequestSecret', () => {
  const request = (url: string, authorization?: string) =>
    new Request(url, { headers: authorization ? { authorization } : {} })

  it('prefers the bearer token over the query parameter', () => {
    expect(
      getRequestSecret(
        request('http://x/api/flush?secret=query', 'Bearer header'),
      ),
    ).toBe('header')
    expect(
      getRequestSecret(request('http://x/api/flush', 'bearer header')),
    ).toBe('header')
  })

  it('falls back to the query parameter', () => {
    expect(getRequestSecret(request('http://x/api/flush?secret=query'))).toBe(
      'query',
    )
    expect(
      getRequestSecret(request('http://x/api/flush?secret=query', 'Basic abc')),
    ).toBe('query')
  })

  it('returns an empty string without a secret', () => {
    expect(getRequestSecret(request('http://x/api/flush'))).toBe('')
  })
})

describe('redactSecrets', () => {
  it('masks configured secrets, plain and URL-encoded', () => {
    vi.stubEnv('API_SECRET', 'a&b')
    vi.stubEnv('CMS_API_PASSWORD', 'pass')

    expect(redactSecrets('GET /x?secret=a%26b failed for a&b with pass')).toBe(
      'GET /x?secret=*** failed for *** with ***',
    )
  })

  it('leaves the text alone when nothing is configured', () => {
    vi.stubEnv('API_SECRET', '')
    vi.stubEnv('CMS_API_PASSWORD', '')

    expect(redactSecrets('nothing to hide')).toBe('nothing to hide')
  })
})
