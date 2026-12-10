import fs from 'fs'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import responseFlush from './response/responseFlush'
import responseHealth from './response/responseHealth'
import { getAPI } from './lib/cms'
import { fetchFile, fetchJSON } from './utils/api'
import { useTemporaryCache } from './test/cache'
import { useTestServer } from './test/server'

// Both directions over real HTTP: a stand-in for the CMS that enforces its
// API password like sdd-statamic-core does, and the route handlers of the
// app behind a server that the "CMS" calls with the flush secret.

vi.mock('./server/invalidateNextCache', () => ({ default: vi.fn() }))

const cms_password = 'cms-pass'
const api_secret = 's3cret'

const success = (payload: unknown) =>
  Response.json({ result: 'success', payload })

// what the fake CMS reports and delivers; reset before every test
let contract: unknown = { addon: '2.0.0', api: 2, min_client_api: 1 }
let sources: { file_name: string; downloadable: boolean; hash: string }[] = []

const rows = [{ INDEX: 2020, Fläche: 8.7, Hinweis: null }]

const payloads: Record<string, unknown> = {
  '/api/collection/pages': [{ slug: 'home' }],
  '/api/content/page/home': { slug: 'home', title: 'Home' },
  '/api/taxonomy/icons': [{ slug: 'sun' }],
  '/api/global/settings': { title: 'Dashboard' },
  '/api/navigation': [],
  '/api/dwd/weather': { temperature: 4 },
}

const cms = useTestServer(req => {
  const { pathname } = new URL(req.url)

  if (req.headers.get('x-api-password') !== cms_password) {
    return Response.json(
      { result: 'error', code: 'unauthorized' },
      { status: 401 },
    )
  }

  if (pathname === '/api/version') {
    return contract
      ? success(contract)
      : Response.json({ result: 'missing' }, { status: 404 })
  }

  if (pathname === '/api/collection/sources') {
    return success(
      sources.map(source => ({
        file_name: source.file_name,
        url: cms.url(`/api/source/${source.file_name}`),
        data_url: cms.url(`/api/source-data/${source.file_name}`),
        data_hash: source.hash,
        downloadable: source.downloadable,
        columns: ['Fläche', 'Hinweis'],
      })),
    )
  }

  if (pathname.startsWith('/api/source-data/')) {
    const source = sources.find(s => pathname.endsWith(`/${s.file_name}`))

    return success({ file_name: source?.file_name, hash: source?.hash, rows })
  }

  if (pathname.startsWith('/api/source/')) {
    return new Response('a;b\n1;2\n')
  }

  return pathname in payloads
    ? success(payloads[pathname])
    : Response.json({ result: 'error' }, { status: 404 })
})

const app = useTestServer(req => {
  const { pathname } = new URL(req.url)

  return pathname === '/api/flush' ? responseFlush(req) : responseHealth(req)
})

const other = useTestServer(() => new Response('other'))

const cache = useTemporaryCache()

const bearer = (secret: string) => ({ authorization: `Bearer ${secret}` })

const flush = (secret: string, body: unknown = { sites: ['default'] }) =>
  fetch(app.url('/api/flush'), {
    method: 'POST',
    headers: { 'content-type': 'application/json', ...bearer(secret) },
    body: JSON.stringify(body),
  })

beforeEach(() => {
  vi.stubEnv('SSD_API', cms.url('/api/'))
  vi.stubEnv('CMS_API_PASSWORD', cms_password)
  vi.stubEnv('API_SECRET', api_secret)
  vi.stubEnv('SITE_IDS', 'default')
  vi.stubEnv('SET_COLLECTIONS', 'pages')
  vi.stubEnv('SET_TAXONOMIES', 'icons')
  vi.stubEnv('SET_GLOBAL', 'settings')
  vi.spyOn(console, 'error').mockImplementation(() => undefined)
  contract = { addon: '2.0.0', api: 2, min_client_api: 1 }
  sources = []
})

describe('app to CMS', () => {
  it('reads JSON with the API password as header', async () => {
    expect(await fetchJSON(cms.url('/api/collection/pages'))).toEqual([
      { slug: 'home' },
    ])
    expect(cms.requests[0].headers['x-api-password']).toBe(cms_password)
  })

  it('gets nothing with a wrong password and keeps it out of the log', async () => {
    vi.stubEnv('CMS_API_PASSWORD', 'wrong-pass')

    expect(await fetchJSON(cms.url('/api/collection/pages'))).toBeNull()
    expect(JSON.stringify(vi.mocked(console.error).mock.calls)).not.toContain(
      'wrong-pass',
    )
  })

  it('downloads files with the API password', async () => {
    const file = await fetchFile(cms.url('/api/source/data.csv'))

    expect(file?.toString()).toBe('a;b\n1;2\n')
  })

  it('fetches live data once and serves it from the cache afterwards', async () => {
    expect(await getAPI('dwd/weather')).toEqual({ temperature: 4 })
    // the cache file is written in the background
    await vi.waitFor(() =>
      expect(
        fs
          .readdirSync(cache.path('global/api'))
          .filter(name => name.endsWith('.json')),
      ).toHaveLength(1),
    )
    expect(await getAPI('dwd/weather')).toEqual({ temperature: 4 })
    expect(cms.requests).toHaveLength(1)
    expect(cms.requests[0].headers['x-api-password']).toBe(cms_password)
  })

  it('sends no credentials to other hosts', async () => {
    await fetchJSON(other.url('/data.json'))
    await fetchFile(other.url('/file.csv'))

    expect(other.requests).toHaveLength(2)
    other.requests.forEach(request => {
      expect(request.headers['x-api-password']).toBeUndefined()
      expect(request.headers.authorization).toBeUndefined()
    })
  })
})

describe('CMS to app', () => {
  it('rejects a flush without the secret before the CMS is contacted', async () => {
    const response = await flush('wrong')

    expect(response.status).toBe(401)
    expect(cms.requests).toHaveLength(0)
  })

  it('rebuilds the cache and reports the release through health', async () => {
    const response = await flush(api_secret, {
      sites: ['default'],
      release: 'r42',
    })
    const result = await response.json()

    expect(response.status).toBe(200)
    expect(result.success).toBe(true)
    expect(
      JSON.parse(fs.readFileSync(cache.path('default/release.json'), 'utf8'))
        .release,
    ).toBe('r42')

    // every request authenticated by header, no secret in any URL
    expect(cms.requests.length).toBeGreaterThan(0)
    cms.requests.forEach(request => {
      expect(request.headers['x-api-password']).toBe(cms_password)
      expect(request.url).not.toContain(cms_password)
      expect(request.url).not.toContain(api_secret)
      expect(request.headers.authorization).toBeUndefined()
    })
    expect(app.requests[0].url).toBe('/api/flush')

    const health = await fetch(app.url('/api/health'), {
      headers: bearer(api_secret),
    })
    const body = await health.json()

    expect(body.status).toBe('ok')
    expect(body.sites[0]).toMatchObject({ site_id: 'default', release: 'r42' })
    expect(body.config.cms_api_password).toBe(true)
  })

  it('fails the flush and keeps the live cache when the CMS rejects the password', async () => {
    cache.write('default/release.json', { release: 'old' })
    vi.stubEnv('CMS_API_PASSWORD', 'wrong-pass')

    const result = await (
      await flush(api_secret, { sites: ['default'], release: 'new' })
    ).json()

    expect(result.success).toBe(false)
    expect(
      JSON.parse(fs.readFileSync(cache.path('default/release.json'), 'utf8'))
        .release,
    ).toBe('old')
  })

  it('keeps health closed without the secret', async () => {
    expect((await fetch(app.url('/api/health'))).status).toBe(401)
  })
})

describe('source data', () => {
  const requested = (path: string) =>
    cms.requests.filter(request => request.url.startsWith(path)).length

  const populated = () =>
    JSON.parse(
      fs.readFileSync(
        cache.path('default/collection/sources.populated.json'),
        'utf8',
      ),
    ).payload

  beforeEach(() => {
    vi.stubEnv('SET_COLLECTIONS', 'pages,sources')
    sources = [
      { file_name: 'offen.csv', downloadable: true, hash: 'h1' },
      { file_name: 'intern.csv', downloadable: false, hash: 'h1' },
    ]
  })

  it('takes the rows from the CMS as they are and marks downloads', async () => {
    const result = await (await flush(api_secret)).json()

    expect(result.success).toBe(true)
    expect(populated()).toMatchObject([
      {
        file_name: 'offen.csv',
        downloadable: true,
        content: rows,
        timeline: [2020],
        entry_count: 1,
        columns: ['Fläche', 'Hinweis'],
      },
      { file_name: 'intern.csv', downloadable: false, content: rows },
    ])
  })

  it('caches only the files a tile offers as download', async () => {
    await flush(api_secret)

    expect(fs.existsSync(cache.path('default/source/offen.csv'))).toBe(true)
    expect(fs.existsSync(cache.path('default/source/intern.csv'))).toBe(false)
    expect(requested('/api/source/intern.csv')).toBe(0)
  })

  it('drops a cached file once its download is withdrawn', async () => {
    await flush(api_secret, { sites: ['default'], release: 'r1' })
    sources[0].downloadable = false

    await flush(api_secret, {
      sites: ['default'],
      base: 'r1',
      release: 'r2',
      changes: { tiles: [], sources: [], images: [] },
    })

    expect(fs.existsSync(cache.path('default/source/offen.csv'))).toBe(false)
    expect(populated()[0].content).toEqual(rows)
  })

  it('refetches rows only when the CMS reports another state', async () => {
    await flush(api_secret, { sites: ['default'], release: 'r1' })
    cms.requests.length = 0
    sources[1].hash = 'h2'

    await flush(api_secret, {
      sites: ['default'],
      base: 'r1',
      release: 'r2',
      changes: { tiles: [], sources: [], images: [] },
    })

    expect(requested('/api/source-data/offen.csv')).toBe(0)
    expect(requested('/api/source-data/intern.csv')).toBe(1)
  })

  it.each([
    ['without the version endpoint', null],
    ['on an older interface level', { addon: '1.7.3', api: 1 }],
    ['that requires a newer app', { api: 3, min_client_api: 3 }],
  ])('refuses to flush against a CMS %s', async (_, reported) => {
    cache.write('default/release.json', { release: 'old' })
    contract = reported

    const result = await (
      await flush(api_secret, { sites: ['default'], release: 'new' })
    ).json()

    expect(result.success).toBe(false)
    expect(result.error).toContain('interface level')
    expect(requested('/api/collection')).toBe(0)
    expect(
      JSON.parse(fs.readFileSync(cache.path('default/release.json'), 'utf8'))
        .release,
    ).toBe('old')
  })
})
