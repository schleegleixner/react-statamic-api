import { NextRequest } from 'next/server'
import { describe, expect, it, vi } from 'vitest'
import { useTemporaryCache } from '../test/cache'
import { protected_env, useEnv } from '../test/env'
import createProxy from '../routing/createProxy'
import {
  createAuthToken,
  getInternalAuthHeaders,
  verifyAuthToken,
} from '../utils/auth'
import responseAuth from './responseAuth'
import responseContent from './responseContent'
import responseDownload from './responseDownload'
import responseImage from './responseImage'
import responseLiveData from './responseLiveData'
import { getAPI } from '../lib/cms'

vi.mock('../lib/cms', () => ({ getAPI: vi.fn(async () => ({ payload: 1 })) }))

const cookieOf = (response: Response) =>
  /site_auth=([^;]*)/.exec(response.headers.get('set-cookie') ?? '')?.[1]

describe('protected dashboard', () => {
  useEnv(protected_env)
  const cache = useTemporaryCache()

  const cases = (headers: Record<string, string>) => {
    cache.write('default/content/tile/a.json', { payload: 1 })
    cache.write('default/source/a.csv', 'a')
    const get = (path: string) =>
      new Request(`http://localhost${path}`, { headers })

    return {
      content: () =>
        responseContent(
          get('/api/cache?content_type=content&folder=tile&id=a'),
        ),
      download: () => responseDownload('a.csv', get('/download/a.csv')),
      data: () => responseLiveData(get('/api/data?route=weather')),
      image: () => responseImage('a.jpg', get('/images/a.jpg'), vi.fn()),
    }
  }

  it('answers 401 without a login', async () => {
    for (const call of Object.values(cases({}))) {
      expect((await call()).status).toBe(401)
    }
    expect(getAPI).not.toHaveBeenCalled()
  })

  it('serves content with the login cookie', async () => {
    const { content, download, data } = cases({
      cookie: `site_auth=${createAuthToken()}`,
    })

    expect((await content()).status).toBe(200)
    expect((await download()).status).toBe(200)
    expect((await data()).status).toBe(200)
  })

  it('serves the cache to the rendering server', async () => {
    expect((await cases(getInternalAuthHeaders()).content()).status).toBe(200)
  })

  it('keeps downloads open for callers that pass no request', async () => {
    cache.write('default/source/a.csv', 'a')

    expect((await responseDownload('a.csv')).status).toBe(200)
  })
})

describe('responseAuth', () => {
  useEnv(protected_env)

  const post = (password: unknown, client = '10.0.0.1') =>
    responseAuth(
      new Request('https://dashboard.example/api/auth', {
        method: 'POST',
        headers: { host: 'dashboard.example', 'x-forwarded-for': client },
        body: JSON.stringify({ password }),
      }),
    )

  it('sets a signed cookie instead of the password', async () => {
    const response = await post('pass')
    const cookie = decodeURIComponent(cookieOf(response) ?? '')

    expect(response.status).toBe(200)
    expect(cookie).not.toBe('pass')
    expect(verifyAuthToken(cookie)).toBe(true)
    expect(response.headers.get('set-cookie')).toMatch(/HttpOnly/i)
    expect(response.headers.get('set-cookie')).toMatch(/Secure/i)
  })

  it('rejects a wrong or missing password', async () => {
    for (const password of ['wrong', '', undefined, { $ne: '' }]) {
      const response = await post(password, '10.0.0.2')

      expect(response.status).toBe(401)
      expect(cookieOf(response)).toBeUndefined()
    }
  })

  it('blocks a client after ten failures, others stay unaffected', async () => {
    for (let i = 0; i < 10; i++) {
      expect((await post('wrong', '10.0.0.3')).status).toBe(401)
    }

    expect((await post('pass', '10.0.0.3')).status).toBe(429)
    expect((await post('pass', '10.0.0.4')).status).toBe(200)
  })
})

describe('createProxy', () => {
  useEnv({ ...protected_env, SITE_IDS: 'default' })

  const run = (path: string, cookie?: string) =>
    createProxy()(
      new NextRequest(`https://dashboard.example${path}`, {
        headers: {
          host: 'dashboard.example',
          ...(cookie ? { cookie } : {}),
        },
      }),
    )

  it('marks requests without a login as unauthenticated', () => {
    expect(run('/').headers.get('x-site-auth')).toBe('false')
    expect(run('/', 'site_auth=pass').headers.get('x-site-auth')).toBe('false')
  })

  it('accepts the signed cookie', () => {
    expect(
      run('/', `site_auth=${createAuthToken()}`).headers.get('x-site-auth'),
    ).toBe('true')
  })

  it('swaps a valid password in the URL for a signed cookie', () => {
    const response = run('/seite?password=pass&x=1')
    const cookie = decodeURIComponent(cookieOf(response) ?? '')

    expect(response.status).toBe(307)
    expect(response.headers.get('location')).toBe(
      'https://dashboard.example/seite?x=1',
    )
    expect(verifyAuthToken(cookie)).toBe(true)
  })

  it('ignores a wrong password in the URL', () => {
    const response = run('/?password=wrong')

    expect(response.headers.get('location')).toBeNull()
    expect(response.headers.get('x-site-auth')).toBe('false')
    expect(cookieOf(response)).toBeUndefined()
  })
})
