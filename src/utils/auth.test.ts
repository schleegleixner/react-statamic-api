import { describe, expect, it, vi } from 'vitest'
import { protected_env, useEnv } from '../test/env'
import {
  checkPassword,
  createAuthToken,
  getInternalAuthHeaders,
  isAuthenticated,
  isRequestAuthorized,
  verifyAuthToken,
} from './auth'
import { createRateLimit } from './rateLimit'

const day = 24 * 60 * 60 * 1000
const request = (headers: Record<string, string> = {}) =>
  new Request('http://localhost/api/cache', { headers })

describe('auth token', () => {
  useEnv(protected_env)

  it('is valid for seven days and does not contain the password', () => {
    const now = Date.UTC(2026, 11, 8)
    const token = createAuthToken(now)

    expect(token).not.toContain('pass')
    expect(verifyAuthToken(token, now)).toBe(true)
    expect(verifyAuthToken(token, now + 7 * day - 1000)).toBe(true)
    expect(verifyAuthToken(token, now + 7 * day)).toBe(false)
  })

  it('rejects forged and malformed tokens', () => {
    const token = createAuthToken()
    const [expiry, signature] = token.split('.')

    expect(verifyAuthToken(`${Number(expiry) + 1}.${signature}`)).toBe(false)
    expect(verifyAuthToken(`${expiry}.${'0'.repeat(64)}`)).toBe(false)
    expect(verifyAuthToken(`${token}.x`)).toBe(false)
    expect(verifyAuthToken(expiry)).toBe(false)
    // what the cookie held before 1.14
    expect(verifyAuthToken('pass')).toBe(false)
    expect(verifyAuthToken('')).toBe(false)
    expect(verifyAuthToken(undefined)).toBe(false)
  })

  it.each(['PASSWORD', 'API_SECRET'])('is void once %s changes', variable => {
    const token = createAuthToken()
    vi.stubEnv(variable, 'changed')

    expect(verifyAuthToken(token)).toBe(false)
  })

  it('cannot exist without a configured password', () => {
    vi.stubEnv('PASSWORD', '')

    expect(createAuthToken()).toBe('')
    expect(verifyAuthToken('')).toBe(false)
    expect(checkPassword('')).toBe(false)
  })
})

describe('isAuthenticated', () => {
  useEnv({ ...protected_env, PASSWORD_PROTECTED: 'false' })

  it('lets everyone into public sites', () => {
    expect(isAuthenticated('', 'default')).toBe(true)
  })

  it('asks for a token on preview and protected sites', () => {
    const token = createAuthToken()

    expect(isAuthenticated('', 'preview')).toBe(false)
    expect(isAuthenticated('pass', 'preview')).toBe(false)
    expect(isAuthenticated(token, 'preview')).toBe(true)
    expect(isAuthenticated('', 'default', true)).toBe(false)

    vi.stubEnv('PASSWORD_PROTECTED', 'true')
    expect(isAuthenticated('', 'default')).toBe(false)
    expect(isAuthenticated(token, 'default')).toBe(true)
  })
})

describe('isRequestAuthorized', () => {
  useEnv(protected_env)

  it('accepts the login cookie among other cookies', () => {
    const cookie = `a=1; site_auth=${encodeURIComponent(createAuthToken())}; b=2`

    expect(isRequestAuthorized(request({ cookie }))).toBe(true)
  })

  it('accepts internal requests of the server', () => {
    expect(isRequestAuthorized(request(getInternalAuthHeaders()))).toBe(true)
  })

  it('rejects everything else on a protected site', () => {
    expect(isRequestAuthorized(request())).toBe(false)
    expect(isRequestAuthorized(request({ cookie: 'site_auth=pass' }))).toBe(
      false,
    )
    expect(isRequestAuthorized(request({ 'x-internal-auth': 's3cret' }))).toBe(
      false,
    )
    expect(isRequestAuthorized(request({ cookie: 'site_auth=%E0%A4%A' }))).toBe(
      false,
    )
  })

  it('protects preview even on a public dashboard', () => {
    vi.stubEnv('PASSWORD_PROTECTED', 'false')

    expect(isRequestAuthorized(request(), 'default')).toBe(true)
    expect(isRequestAuthorized(request(), 'preview')).toBe(false)
  })

  it('is not enforced outside production builds', () => {
    vi.stubEnv('NODE_ENV', 'development')

    expect(isRequestAuthorized(request(), 'preview')).toBe(true)
  })
})

describe('createRateLimit', () => {
  it('blocks a key after the limit until the window has passed', () => {
    const limit = createRateLimit(2, 1000)

    limit.fail('a', 0)
    expect(limit.isBlocked('a', 10)).toBe(false)
    limit.fail('a', 20)

    expect(limit.isBlocked('a', 30)).toBe(true)
    expect(limit.isBlocked('b', 30)).toBe(false)
    expect(limit.isBlocked('a', 1010)).toBe(false)
  })
})
