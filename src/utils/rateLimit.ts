// Small in-memory limiter for failed attempts, per process. Enough to slow
// down guessing; it is no replacement for a limit at the network edge.
export function createRateLimit(limit: number, window_ms: number) {
  const failures = new Map<string, number[]>()

  const recent = (key: string, now: number) =>
    (failures.get(key) ?? []).filter(time => now - time < window_ms)

  return {
    isBlocked: (key: string, now: number = Date.now()) =>
      recent(key, now).length >= limit,
    fail: (key: string, now: number = Date.now()) => {
      failures.set(key, [...recent(key, now), now])

      // forget keys without recent failures, the map must not grow forever
      if (failures.size > 1000) {
        failures.forEach((_, other) => {
          if (recent(other, now).length === 0) {
            failures.delete(other)
          }
        })
      }
    },
  }
}
