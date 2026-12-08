export declare function createRateLimit(limit: number, window_ms: number): {
    isBlocked: (key: string, now?: number) => boolean;
    fail: (key: string, now?: number) => void;
};
