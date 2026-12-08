import path from 'path'
import { describe, expect, it } from 'vitest'
import { useTemporaryCache } from '../test/cache'
import {
  getCachedFilePath,
  getCachePath,
  isInsideCache,
  isSafeSegment,
  isSafeSiteId,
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
