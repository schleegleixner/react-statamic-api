export declare function withLock<T>(key: string, task: () => Promise<T>): Promise<T>;
