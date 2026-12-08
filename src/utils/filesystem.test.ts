import fs from 'fs'
import path from 'path'
import { describe, expect, it, vi } from 'vitest'
import { useTemporaryCache } from '../test/cache'
import {
  getCachedFilePath,
  getCachePath,
  isInsideCache,
  isSafeSegment,
  isSafeSiteId,
  moveTemporaryFolder,
} from './filesystem'

describe('isSafeSegment', () => {
  it.each(['data.csv', 'tile-1', 'Jahresbericht 2024.pdf', '.hidden'])(
    'accepts plain name %j',
    value => expect(isSafeSegment(value)).toBe(true),
  )

  it.each([
    '',
    '.',
    '..',
    '../.env',
    'a/b',
    'a\\b',
    'a\0b',
    'x'.repeat(256),
    null,
    undefined,
    1,
    true,
    ['a'],
  ])('rejects %j', value => expect(isSafeSegment(value)).toBe(false))
})

describe('isSafeSiteId', () => {
  it.each(['default', 'preview', 'de', 'en_US', 'site-2'])(
    'accepts %j',
    value => expect(isSafeSiteId(value)).toBe(true),
  )

  it.each(['versions', 'logs', 'temp-default', 'a.b', 'a b', '..', '', null])(
    'rejects %j',
    value => expect(isSafeSiteId(value)).toBe(false),
  )
})

describe('isInsideCache', () => {
  const cache = useTemporaryCache()

  it('accepts paths below the given folder', () => {
    expect(
      isInsideCache(
        cache.path('default', 'source', 'a.csv'),
        'default',
        'source',
      ),
    ).toBe(true)
  })

  it('rejects paths that leave the folder', () => {
    const escaped = cache.path('default', 'source', '..', '..', '..', '.env')

    expect(isInsideCache(escaped, 'default', 'source')).toBe(false)
    expect(isInsideCache(path.join(cache.root(), '.env'))).toBe(false)
  })

  it('rejects the folder itself and siblings sharing its prefix', () => {
    expect(isInsideCache(cache.path('default'), 'default')).toBe(false)
    expect(isInsideCache(cache.path('default-2', 'a.json'), 'default')).toBe(
      false,
    )
  })
})

describe('cache paths', () => {
  const cache = useTemporaryCache()

  it('falls back to the default site', () => {
    expect(getCachePath(false, 'source', 'a.csv')).toBe(
      cache.path('default', 'source', 'a.csv'),
    )
  })

  it('builds the file path from folder and id', () => {
    expect(getCachedFilePath('de', 'content', 'tile', 'abc')).toBe(
      cache.path('de', 'content', 'tile', 'abc.json'),
    )
    // without an id the folder is the file name
    expect(getCachedFilePath('de', 'collection', 'tiles', false)).toBe(
      cache.path('de', 'collection', 'tiles.json'),
    )
    expect(getCachedFilePath('de', 'global', false, false)).toBe(
      cache.path('de', 'global', 'default.json'),
    )
  })
})

describe('moveTemporaryFolder', () => {
  const cache = useTemporaryCache()
  const read = (file: string) => fs.readFileSync(cache.path(file), 'utf8')

  it('publishes the temporary folder as a new version behind a link', async () => {
    cache.write('temp-default/content/a.json', 'one')

    expect(await moveTemporaryFolder('temp-default', 'default')).toBe(true)

    expect(fs.lstatSync(cache.path('default')).isSymbolicLink()).toBe(true)
    expect(read('default/content/a.json')).toBe('one')
    expect(fs.existsSync(cache.path('temp-default'))).toBe(false)
  })

  it('swaps the link and keeps the previous version', async () => {
    cache.write('temp-default/content/a.json', 'one')
    await moveTemporaryFolder('temp-default', 'default')
    const first_target = fs.readlinkSync(cache.path('default'))

    // same second on purpose: the live version must not be reused
    cache.write('temp-default/content/a.json', 'two')
    expect(await moveTemporaryFolder('temp-default', 'default')).toBe(true)

    expect(read('default/content/a.json')).toBe('two')
    expect(fs.readlinkSync(cache.path('default'))).not.toBe(first_target)
    expect(read(`${first_target}/content/a.json`)).toBe('one')
    expect(fs.existsSync(cache.path('default.next'))).toBe(false)
    expect(fs.readdirSync(cache.path('versions/default'))).toHaveLength(2)
  })

  it('replaces a plain folder from before versioning', async () => {
    cache.write('default/content/a.json', 'old')
    cache.write('temp-default/content/a.json', 'new')

    expect(await moveTemporaryFolder('temp-default', 'default')).toBe(true)

    expect(fs.lstatSync(cache.path('default')).isSymbolicLink()).toBe(true)
    expect(read('default/content/a.json')).toBe('new')
  })

  it('reports a failure when there is nothing to publish', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => undefined)
    cache.write('temp-default/content/a.json', 'one')
    await moveTemporaryFolder('temp-default', 'default')

    expect(await moveTemporaryFolder('temp-default', 'default')).toBe(false)
    expect(read('default/content/a.json')).toBe('one')
  })
})
