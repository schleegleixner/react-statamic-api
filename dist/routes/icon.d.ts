import { RouteContext } from './params';
type IconComponent = (props: any) => unknown;
/**
 * Handler for app/api/icon/[id]/route.ts. The icons are the app's own:
 *
 *   export const GET = createIconRoute(iconMap, Placeholder)
 */
export declare function createIconRoute(icons: Record<string, IconComponent>, fallback?: IconComponent): (req: Request, context: RouteContext) => Promise<Response>;
export {};
