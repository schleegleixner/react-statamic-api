import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import responseFlush from './responseFlush'
import { fetchFromStatamic } from '../lib/cms'
import invalidateNextCache from '../server/invalidateNextCache'

vi.mock('../lib/cms', () => ({ fetchFromStatamic: vi.fn() }))
vi.mock('../server/invalidateNextCache', () => ({ default: vi.fn() }))

const flush = (
  options: { query?: string; bearer?: string; body?: unknown } = {},
) =>
  responseFlush(
    new Request(`http://localhost/api/flush${options.query ?? ''}`, {
      method: 'POST',
      headers: options.bearer
        ? { authorization: `Bearer ${options.bearer}` }
        : {},
      body: options.body ? JSON.stringify(options.body) : undefined,
    }),
  )

beforeEach(() => {
  vi.stubEnv('API_SECRET', 's3cret')
  vi.stubEnv('SITE_IDS', 'de,en')
  vi.mocked(fetchFromStatamic).mockResolvedValue({ success: true, message: '' })
})

afterEach(() => vi.unstubAllEnvs())

describe('responseFlush', () => {
  it.each([
    ['no secret', {}],
    ['a wrong header', { bearer: 'wrong' }],
    ['a wrong query parameter', { query: '?secret=wrong' }],
  ])('answers 401 for %s', async (_, options) => {
    const response = await flush(options)

    expect(response.status).toBe(401)
    expect(fetchFromStatamic).not.toHaveBeenCalled()
    expect(invalidateNextCache).not.toHaveBeenCalled()
  })

  it('answers 401 when no secret is configured', async () => {
    vi.stubEnv('API_SECRET', '')

    expect((await flush({ query: '?secret=' })).status).toBe(401)
  })

  it.each([
    ['the bearer header', { bearer: 's3cret' }],
    ['the query parameter', { query: '?secret=s3cret' }],
  ])('accepts the secret from %s', async (_, options) => {
    const response = await flush(options)

    expect(response.status).toBe(200)
    expect(fetchFromStatamic).toHaveBeenCalledWith(['de', 'en'], {
      base: undefined,
      release: undefined,
      changes: undefined,
    })
  })

  it('passes sites and release info from the body on', async () => {
    await flush({
      bearer: 's3cret',
      body: { sites: ['preview'], base: 'r1', release: 'r2' },
    })

    expect(fetchFromStatamic).toHaveBeenCalledWith(['preview'], {
      base: 'r1',
      release: 'r2',
      changes: undefined,
    })
  })

  it('invalidates the Next cache after a successful rebuild only', async () => {
    await flush({ bearer: 's3cret' })
    expect(invalidateNextCache).toHaveBeenCalledTimes(1)

    vi.mocked(fetchFromStatamic).mockResolvedValue({
      success: false,
      message: '',
    })
    await flush({ bearer: 's3cret' })
    expect(invalidateNextCache).toHaveBeenCalledTimes(1)
  })
})
