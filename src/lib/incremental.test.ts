import fs from 'fs'
import { describe, expect, it } from 'vitest'
import { useTemporaryCache } from '../test/cache'
import {
  fileNameFromPath,
  needsTransfer,
  parseRelease,
  prepareTemporaryFolder,
  pruneOrphans,
  readRelease,
  writeRelease,
} from './incremental'

const changes = { tiles: ['a'], sources: [], images: [] }

describe('parseRelease', () => {
  it('reads base, release and changes', () => {
    expect(
      parseRelease({ base: 'r1', release: 'r2', changes: { tiles: ['a', 1] } }),
    ).toEqual({
      base: 'r1',
      release: 'r2',
      changes: { tiles: ['a'], sources: [], images: [] },
    })
  })

  it.each([null, undefined, 'x', {}, { base: 1, release: '', changes: [] }])(
    'drops malformed input %j',
    body =>
      expect(parseRelease(body)).toEqual({
        base: undefined,
        release: undefined,
        changes: undefined,
      }),
  )
})

describe('release stamp', () => {
  const cache = useTemporaryCache()

  it('writes, reads and removes the stamp', () => {
    fs.mkdirSync(cache.path('default'))
    expect(readRelease('default')).toBeNull()

    writeRelease('default', 'r1')
    expect(readRelease('default')).toBe('r1')

    writeRelease('default')
    expect(readRelease('default')).toBeNull()
  })
})

describe('prepareTemporaryFolder', () => {
  const cache = useTemporaryCache()

  it('copies the live cache when the base matches', () => {
    cache.write('default/release.json', { release: 'r1' })
    cache.write('default/content/tile/a.json', { payload: 1 })
    // leftovers of a failed run
    cache.write('temp-default/stale.json', {})

    expect(
      prepareTemporaryFolder('temp-default', 'default', {
        base: 'r1',
        release: 'r2',
        changes,
      }),
    ).toBe('incremental')
    expect(fs.existsSync(cache.path('temp-default/content/tile/a.json'))).toBe(
      true,
    )
    expect(fs.existsSync(cache.path('temp-default/stale.json'))).toBe(false)
  })

  it.each([
    ['the base differs', { base: 'r0', release: 'r2', changes }],
    ['there is no change list', { base: 'r1', release: 'r2' }],
    ['there is no base', { release: 'r2', changes }],
  ])('starts empty when %s', (_, release) => {
    cache.write('default/release.json', { release: 'r1' })
    cache.write('default/content/tile/a.json', { payload: 1 })

    expect(prepareTemporaryFolder('temp-default', 'default', release)).toBe(
      'full',
    )
    expect(fs.readdirSync(cache.path('temp-default'))).toEqual([])
  })

  it('starts empty when the site has no cache yet', () => {
    expect(
      prepareTemporaryFolder('temp-default', 'default', {
        base: 'r1',
        release: 'r2',
        changes,
      }),
    ).toBe('full')
  })
})

describe('needsTransfer', () => {
  const cache = useTemporaryCache()

  it('transfers everything without a change list', () => {
    const cached = cache.write('temp-default/content/tile/b.json', {})
    expect(needsTransfer(undefined, 'tiles', 'b', cached)).toBe(true)
  })

  it('transfers changed and missing items only', () => {
    const cached = cache.write('temp-default/content/tile/b.json', {})

    expect(needsTransfer(changes, 'tiles', 'a', cached)).toBe(true)
    expect(needsTransfer(changes, 'tiles', 'b', cached)).toBe(false)
    expect(
      needsTransfer(changes, 'tiles', 'c', cache.path('temp-default/c.json')),
    ).toBe(true)
  })
})

describe('pruneOrphans', () => {
  const cache = useTemporaryCache()

  it('removes files that are no longer listed', () => {
    cache.write('temp-default/content/tile/a.json', {})
    cache.write('temp-default/content/tile/gone.json', {})
    cache.write('temp-default/images/a.jpg', '')
    cache.write('temp-default/images/gone.jpg', '')
    cache.write('temp-default/images/processed/a_480xauto_q75.jpg', '')
    cache.write('temp-default/source/keep.csv', '')

    pruneOrphans('temp-default', {
      tiles: [{ tile_id: 'a' }],
      images: [{ url: 'https://cms.example/assets/a.jpg' }],
      // a list that failed to load must not empty its folder
      sources: null,
    })

    expect(fs.readdirSync(cache.path('temp-default/content/tile'))).toEqual([
      'a.json',
    ])
    expect(fs.readdirSync(cache.path('temp-default/images')).sort()).toEqual([
      'a.jpg',
      'processed',
    ])
    expect(fs.readdirSync(cache.path('temp-default/source'))).toEqual([
      'keep.csv',
    ])
  })
})

describe('fileNameFromPath', () => {
  it('reduces URLs to their file name and keeps relative paths', () => {
    expect(fileNameFromPath('https://cms.example/assets/a.jpg')).toBe('a.jpg')
    expect(fileNameFromPath('data.csv')).toBe('data.csv')
  })
})
