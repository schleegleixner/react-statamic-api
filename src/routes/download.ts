import responseDownload from '../response/responseDownload'
import { getRouteParam, RouteContext } from './params'

// app/download/[id]/route.ts
export const GET = async (req: Request, context: RouteContext) =>
  responseDownload(await getRouteParam(context), req)
