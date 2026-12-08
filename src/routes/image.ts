import sharp from 'sharp'
import responseImage from '../response/responseImage'
import { getRouteParam, RouteContext } from './params'

// app/images/[id]/route.ts
export const GET = async (req: Request, context: RouteContext) =>
  responseImage(await getRouteParam(context), req, sharp)
