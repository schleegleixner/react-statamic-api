import { describe, expect, it } from 'vitest'
import { withLock } from './lock'

const deferred = () => {
  let resolve = () => undefined as void
  const promise = new Promise<void>(r => (resolve = r))
  return { promise, resolve }
}

describe('withLock', () => {
  it('runs tasks of one key in turn and other keys in parallel', async () => {
    const events: string[] = []
    const gate = deferred()

    const first = withLock('a', async () => {
      events.push('first:start')
      await gate.promise
      events.push('first:end')
      return 1
    })
    const second = withLock('a', async () => {
      events.push('second:start')
      return 2
    })
    const other = withLock('b', async () => {
      events.push('other:start')
      return 3
    })

    expect(await other).toBe(3)
    expect(events).toEqual(['first:start', 'other:start'])

    gate.resolve()

    expect(await Promise.all([first, second])).toEqual([1, 2])
    expect(events).toEqual([
      'first:start',
      'other:start',
      'first:end',
      'second:start',
    ])
  })

  it('keeps going after a failed task', async () => {
    const failed = withLock('a', async () => {
      throw new Error('boom')
    })
    const next = withLock('a', async () => 'ok')

    await expect(failed).rejects.toThrow('boom')
    expect(await next).toBe('ok')
  })
})
