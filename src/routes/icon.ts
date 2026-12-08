import sharp from 'sharp'
import responseIcon from '../response/responseIcon'
import { getRouteParam, RouteContext } from './params'

// SVG components of the app; their prop types differ, so stay permissive
type IconComponent = (props: any) => unknown
type IconMap = Parameters<typeof responseIcon>[3]

/**
 * Handler for app/api/icon/[id]/route.ts. The icons are the app's own:
 *
 *   export const GET = createIconRoute(iconMap, Placeholder)
 */
export function createIconRoute(
  icons: Record<string, IconComponent>,
  fallback?: IconComponent,
) {
  return async (req: Request, context: RouteContext) =>
    responseIcon(
      await getRouteParam(context),
      req,
      sharp,
      icons as IconMap,
      fallback as IconMap[string],
    )
}
