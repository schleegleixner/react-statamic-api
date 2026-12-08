// Small in-memory limiter for failed attempts, per process. Enough to slow
// down guessing; it is no replacement for a limit at the network edge.
export function createRateLimit(limit, window_ms) {
    const failures = new Map();
    const recent = (key, now) => { var _a; return ((_a = failures.get(key)) !== null && _a !== void 0 ? _a : []).filter(time => now - time < window_ms); };
    return {
        isBlocked: (key, now = Date.now()) => recent(key, now).length >= limit,
        fail: (key, now = Date.now()) => {
            failures.set(key, [...recent(key, now), now]);
            // forget keys without recent failures, the map must not grow forever
            if (failures.size > 1000) {
                failures.forEach((_, other) => {
                    if (recent(other, now).length === 0) {
                        failures.delete(other);
                    }
                });
            }
        },
    };
}
