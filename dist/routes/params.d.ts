export type RouteContext = {
    params: Promise<Record<string, string | string[] | undefined>>;
};
export declare function getRouteParam(context: RouteContext): Promise<string>;
