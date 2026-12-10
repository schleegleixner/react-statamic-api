import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { checkSecret, fetchFile, getCMSHeaders } from './api'

beforeEach(() => {
  vi.stubEnv('SSD_API', 'https://cms.example/api/')
  vi.stubEnv('CMS_API_PASSWORD', 'pass')
  vi.stubEnv('API_SECRET', 's3cret')
})

afterEach(() => {
  vi.unstubAllEnvs()
  vi.unstubAllGlobals()
})

describe('checkSecret', () => {
  it('compares against API_SECRET', () => {
    expect(checkSecret('s3cret')).toBe(true)
    expect(checkSecret('other')).toBe(false)
    expect(checkSecret('')).toBe(false)
  })

  it('rejects everything when no secret is configured', () => {
    vi.stubEnv('API_SECRET', '')

    expect(checkSecret('')).toBe(false)
    expect(checkSecret('undefined')).toBe(false)
  })
})

describe('getCMSHeaders', () => {
  it('sends the API password to the CMS only', () => {
    expect(getCMSHeaders('https://cms.example/api/collection/tiles')).toEqual({
      'X-API-Password': 'pass',
    })
    expect(getCMSHeaders('https://cdn.example/a.jpg')).toEqual({})
    expect(getCMSHeaders('http://cms.example/api/x')).toEqual({})
    expect(getCMSHeaders('https://cms.example.evil.test/api/x')).toEqual({})
    expect(getCMSHeaders('/api/cache')).toEqual({})
  })

  it('follows a CMS configured with http to its https address', () => {
    vi.stubEnv('SSD_API', 'http://cms.example/api/')

    expect(getCMSHeaders('https://cms.example/api/source-data/a.csv')).toEqual({
      'X-API-Password': 'pass',
    })
    expect(getCMSHeaders('https://cms.example:8443/api/x')).toEqual({})
    expect(getCMSHeaders('https://other.example/api/x')).toEqual({})
  })

  it('sends nothing without a configured password', () => {
    vi.stubEnv('CMS_API_PASSWORD', '')

    expect(getCMSHeaders('https://cms.example/api/x')).toEqual({})
  })
})

describe('fetchFile', () => {
  const stubFetch = () => {
    const fetch_mock = vi.fn(async () => new Response('data'))
    vi.stubGlobal('fetch', fetch_mock)
    return fetch_mock
  }

  it('authenticates downloads from the CMS', async () => {
    const fetch_mock = stubFetch()

    const result = await fetchFile('https://cms.example/api/image/a.jpg')

    expect(result?.toString()).toBe('data')
    expect(fetch_mock).toHaveBeenCalledWith(
      'https://cms.example/api/image/a.jpg',
      expect.objectContaining({ headers: { 'X-API-Password': 'pass' } }),
    )
  })

  it('keeps the password away from other hosts', async () => {
    const fetch_mock = stubFetch()

    await fetchFile('https://cdn.example/a.jpg')

    expect(fetch_mock).toHaveBeenCalledWith(
      'https://cdn.example/a.jpg',
      expect.objectContaining({ headers: {} }),
    )
  })
})
