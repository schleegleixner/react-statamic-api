const locks = new Map<string, Promise<unknown>>()

// Run tasks that share a key one after another, in the order they arrive.
// In-process only: it does not guard against a second process.
export function withLock<T>(key: string, task: () => Promise<T>): Promise<T> {
  const previous = locks.get(key) ?? Promise.resolve()
  const current = previous.then(task, task)
  const settled = current.catch(() => undefined)

  locks.set(key, settled)
  settled.then(() => {
    if (locks.get(key) === settled) {
      locks.delete(key)
    }
  })

  return current
}
