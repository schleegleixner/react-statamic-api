import getProcessedImageData from '../server/getProcessedImageData'
import { isSafeSegment, isSafeSiteId } from '../utils/filesystem'
import { isRequestAuthorized, unauthorized } from '../utils/auth'

const max_dimension = 4096

// parse a numeric query parameter and keep it within sane bounds
function clampParam(
  value: string | null,
  min: number,
  max: number,
): number | undefined {
  const parsed = Math.round(Number(value))

  if (value === null || value === '' || !Number.isFinite(parsed)) {
    return undefined
  }

  return Math.min(Math.max(parsed, min), max)
}

export default async function responseImage(
  name: string,
  req: Request,
  sharp: any,
): Promise<Response> {
  const { searchParams } = new URL(req.url)
  const site_id = searchParams.get('site_id') || 'default'
  const width = clampParam(searchParams.get('w'), 1, max_dimension) ?? 1200
  const height = clampParam(searchParams.get('h'), 1, max_dimension)
  const quality = clampParam(searchParams.get('q'), 1, 100) ?? 75

  const file_name: string | null = Array.isArray(name)
    ? (name[0] ?? null)
    : name // ensure name is string

  if (!isSafeSegment(file_name) || !isSafeSiteId(site_id)) {
    return new Response(null, {
      status: 404,
    })
  }

  if (!isRequestAuthorized(req, site_id)) {
    return unauthorized()
  }

  const result = await getProcessedImageData(
    site_id,
    sharp,
    file_name,
    width,
    height,
    quality,
  )

  if (!result) {
    return new Response(null, {
      status: 404,
    })
  }

  const mime_type = await sharp(result)
    .metadata()
    .then((m: { format?: string }) => m.format ?? 'jpeg')

  return new Response(new Uint8Array(result), {
    status: 200,
    headers: {
      'X-Cache': 'MISS',
      'Content-Type': 'image/' + mime_type,
      'Cache-Control': 'public, max-age=31536000, immutable',
    },
  })
}
