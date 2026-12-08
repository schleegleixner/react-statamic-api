const locks = new Map();
// Run tasks that share a key one after another, in the order they arrive.
// In-process only: it does not guard against a second process.
export function withLock(key, task) {
    var _a;
    const previous = (_a = locks.get(key)) !== null && _a !== void 0 ? _a : Promise.resolve();
    const current = previous.then(task, task);
    const settled = current.catch(() => undefined);
    locks.set(key, settled);
    settled.then(() => {
        if (locks.get(key) === settled) {
            locks.delete(key);
        }
    });
    return current;
}
