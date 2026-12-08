/** @deprecated Use `useLiveData`, which also reports stale data. Removed in 2.0. */
export default function useApi<T>(route: string, lifetime?: number, auto_update?: boolean): {
    data: T | null;
    status: "success" | "error" | "loading" | "idle";
};
