import { describe, expect, it, vi } from 'vitest'
import { getRouteParam } from './params'
import { GET as download } from './download'
import { createIconRoute } from './icon'
import * as flush from './flush'
import responseDownload from '../response/responseDownload'
import responseIcon from '../response/responseIcon'

vi.mock('sharp', () => ({ default: vi.fn() }))
vi.mock('../lib/cms', () => ({ fetchFromStatamic: vi.fn() }))
vi.mock('../response/responseDownload', () => ({
  default: vi.fn(async () => new Response('file')),
}))
vi.mock('../response/responseIcon', () => ({
  default: vi.fn(async () => new Response('icon')),
}))

const context = (params: Record<string, string | string[] | undefined>) => ({
  params: Promise.resolve(params),
})
const request = new Request('http://localhost/x')

describe('getRouteParam', () => {
  it.each([
    [{ id: 'a.csv' }, 'a.csv'],
    [{ name: 'a.csv' }, 'a.csv'],
    [{ path: ['a', 'b'] }, 'a'],
    [{ id: undefined }, ''],
    [{}, ''],
  ])('reads %j as %j', async (params, expected) =>
    expect(await getRouteParam(context(params))).toBe(expected),
  )
})

describe('routes', () => {
  it('pass the dynamic segment to the handler', async () => {
    const response = await download(request, context({ id: 'a.csv' }))

    expect(await response.text()).toBe('file')
    expect(responseDownload).toHaveBeenCalledWith('a.csv', request)
  })

  it('build an icon route from the icons of the app', async () => {
    const icons = { sun: () => null }
    const fallback = () => null

    await createIconRoute(icons, fallback)(request, context({ id: 'sun' }))

    expect(responseIcon).toHaveBeenCalledWith(
      'sun',
      request,
      expect.anything(),
      icons,
      fallback,
    )
  })

  it('expose flush for POST, with GET kept for the transition', () => {
    expect(flush.GET).toBe(flush.POST)
    expect(flush.OPTIONS).toBeTypeOf('function')
  })
})
