import fs from 'fs'
import { describe, expect, it } from 'vitest'
import responseHealth from './responseHealth'
import { version } from '../version'
import { hmacSha256Hex } from '../utils/hmac'
import { useTemporaryCache } from '../test/cache'
import { useEnv } from '../test/env'

const cache = useTemporaryCache()

useEnv({ API_SECRET: 's3cret', SITE_IDS: 'de,en' })

const health = (bearer?: string) =>
  responseHealth(
    new Request('http://localhost/api/health', {
      headers: bearer ? { authorization: `Bearer ${bearer}` } : {},
    }),
  )

describe('responseHealth', () => {
  it.each([
    ['no secret', undefined],
    ['a wrong secret', 'wrong'],
  ])('answers 401 for %s', async (_, bearer) => {
    const response = await health(bearer)

    expect(response.status).toBe(401)
    expect(await response.json()).toEqual({ message: 'Unauthorized' })
  })

  it('reports the cached release of every site', async () => {
    cache.write('de/release.json', {
      release: 'r1',
      updated_at: '2026-12-09T10:00:00.000Z',
    })

    const response = await health('s3cret')
    const body = await response.json()

    expect(response.status).toBe(200)
    expect(response.headers.get('cache-control')).toBe('no-store')
    expect(body.status).toBe('degraded')
    expect(body.version).toBe(version)
    expect(body.api).toBe(2)
    expect(body.sites).toEqual([
      {
        site_id: 'de',
        cached: true,
        release: 'r1',
        updated_at: '2026-12-09T10:00:00.000Z',
        password_protected: false,
      },
      {
        site_id: 'en',
        cached: false,
        release: null,
        updated_at: null,
        password_protected: false,
      },
    ])
  })

  it('falls back to the folder time for a cache without a release', async () => {
    cache.write('de/content/x.json', {})
    cache.write('en/content/x.json', {})

    const body = await (await health('s3cret')).json()

    expect(body.status).toBe('ok')
    expect(body.sites[0].release).toBeNull()
    expect(Date.parse(body.sites[0].updated_at)).not.toBeNaN()
  })

  it('tells which protections are configured, without their values', async () => {
    process.env.CMS_API_PASSWORD = 'cms-pass'
    process.env.PASSWORD_PROTECTED = 'true'

    const text = await (await health('s3cret')).text()
    const body = JSON.parse(text)

    expect(body.config).toEqual({
      cms_api_password: true,
      cms_api_password_proof: hmacSha256Hex('s3cret', 'cms-pass'),
      insecure_tls: false,
    })
    expect(body.sites[0].password_protected).toBe(true)
    expect(text).not.toContain('cms-pass')
    expect(text).not.toContain('s3cret')

    delete process.env.CMS_API_PASSWORD
    delete process.env.PASSWORD_PROTECTED
  })
})

describe('version', () => {
  it('matches package.json', () => {
    expect(version).toBe(
      JSON.parse(fs.readFileSync('package.json', 'utf8')).version,
    )
  })
})
