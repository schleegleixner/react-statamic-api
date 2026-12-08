import { describe, expect, it, vi } from 'vitest'
import { useTemporaryCache } from '../test/cache'
import responseContent from './responseContent'
import responseDownload from './responseDownload'
import responseImage from './responseImage'
import responseLiveData from './responseLiveData'
import { getAPI } from '../lib/cms'

vi.mock('../lib/cms', () => ({ getAPI: vi.fn() }))

const request = (path: string, params: Record<string, string> = {}) =>
  new Request(`http://localhost${path}?${new URLSearchParams(params)}`)

// names a route parameter can carry once Next has decoded it
const traversal_names = ['../../.env', '..', '.', 'a/b', '..\\..\\.env', '']

describe('responseDownload', () => {
  const cache = useTemporaryCache()

  it('serves a file from the source folder', async () => {
    cache.write('default/source/Bericht 2024 ä.csv', 'a;b')

    const response = await responseDownload('Bericht 2024 ä.csv')

    expect(response.status).toBe(200)
    expect(await response.text()).toBe('a;b')
    expect(response.headers.get('Content-Disposition')).toBe(
      `attachment; filename="Bericht 2024 _.csv"; filename*=UTF-8''Bericht%202024%20%C3%A4.csv`,
    )
  })

  it.each(traversal_names)(
    'does not leave the source folder: %j',
    async name => {
      cache.write('../.env', 'API_SECRET=secret')
      cache.write('default/source/a.csv', 'a')

      const response = await responseDownload(name)

      expect(response.status).toBe(404)
      expect(await response.text()).not.toContain('secret')
    },
  )

  it('answers 404 for folders and missing files', async () => {
    cache.write('default/source/folder/a.csv', 'a')

    expect((await responseDownload('folder')).status).toBe(404)
    expect((await responseDownload('missing.csv')).status).toBe(404)
  })
})

describe('responseContent', () => {
  const cache = useTemporaryCache()
  const get = (params: Record<string, string>) =>
    responseContent(request('/api/cache', params))
  const tile = { content_type: 'content', folder: 'tile', id: 'a' }

  it('returns the payload of a cached entry', async () => {
    cache.write('default/content/tile/a.json', { payload: { id: 'a' } })

    const response = await get(tile)

    expect(response.status).toBe(200)
    expect(await response.json()).toEqual({ id: 'a' })
  })

  it('reads the site from the header when no parameter is given', async () => {
    cache.write('de/collection/tiles.json', [1, 2])

    const response = await responseContent(
      new Request(
        'http://localhost/api/cache?content_type=collection&folder=tiles',
        { headers: { 'x-site-id': 'de' } },
      ),
    )

    expect(await response.json()).toEqual([1, 2])
  })

  it('answers 410 for expired entries unless stale data is accepted', async () => {
    cache.write('default/content/tile/a.json', { payload: 1, expiry: 1 })

    expect((await get(tile)).status).toBe(410)
    expect((await get({ ...tile, ignore_stale: 'true' })).status).toBe(200)
  })

  it.each([
    ['an unknown content type', { ...tile, content_type: 'source' }],
    ['a traversing content type', { ...tile, content_type: '..' }],
    ['a traversing id', { ...tile, id: '../../../../package' }],
    ['a traversing folder', { ...tile, folder: '../..' }],
    ['a traversing site', { ...tile, site_id: '..' }],
    ['the versions folder', { ...tile, site_id: 'versions' }],
    ['the logs folder', { ...tile, site_id: 'logs' }],
    ['a temporary folder', { ...tile, site_id: 'temp-default' }],
    ['a missing entry', { ...tile, id: 'missing' }],
  ])('answers 404 for %s', async (_, params) => {
    cache.write('../package.json', { name: 'app' })
    cache.write('default/content/tile/a.json', { payload: 1 })
    cache.write('temp-default/content/tile/a.json', { payload: 1 })
    cache.write('versions/content/tile/a.json', { payload: 1 })
    cache.write('logs/content/tile/a.json', { payload: 1 })

    expect((await get(params)).status).toBe(404)
  })
})

describe('responseLiveData', () => {
  const get = (params: Record<string, string>) =>
    responseLiveData(request('/api/data', params))

  it('passes a plain route on and returns the payload', async () => {
    vi.mocked(getAPI).mockResolvedValue({ payload: { value: 1 } })

    const response = await get({ route: 'weather/current?lat=50.1&lon=8.6' })

    expect(response.status).toBe(200)
    expect(await response.json()).toEqual({ value: 1 })
    expect(getAPI).toHaveBeenCalledWith(
      'weather/current?lat=50.1&lon=8.6',
      true,
      undefined,
    )
  })

  it.each([
    ['30', 30],
    ['999999', 7 * 24 * 60],
    ['0', undefined],
    ['-5', undefined],
    ['abc', undefined],
  ])('limits the lifetime %j', async (lifetime, expected) => {
    vi.mocked(getAPI).mockResolvedValue({ payload: 1 })

    await get({ route: 'weather', lifetime })

    expect(getAPI).toHaveBeenCalledWith('weather', true, expected)
  })

  it.each([
    '',
    '../users',
    'weather/../users',
    '/weather',
    'https://example.com/data',
    '//example.com',
    'weather?url=http://example.com',
    'weather#x',
    'a'.repeat(201),
  ])('rejects route %j without calling the CMS', async route => {
    expect((await get({ route })).status).toBe(404)
    expect(getAPI).not.toHaveBeenCalled()
  })

  it('answers 404 when the CMS has no data', async () => {
    vi.mocked(getAPI).mockResolvedValue(null)

    expect((await get({ route: 'weather' })).status).toBe(404)
  })
})

describe('responseImage', () => {
  useTemporaryCache()
  const sharp = vi.fn()

  it.each(traversal_names)('rejects file name %j', async name => {
    const response = await responseImage(name, request('/images/x'), sharp)

    expect(response.status).toBe(404)
    expect(sharp).not.toHaveBeenCalled()
  })

  it.each(['..', 'versions', 'temp-default', 'a/b'])(
    'rejects site %j',
    async site_id => {
      const response = await responseImage(
        'a.jpg',
        request('/images/a.jpg', { site_id }),
        sharp,
      )

      expect(response.status).toBe(404)
      expect(sharp).not.toHaveBeenCalled()
    },
  )
})
