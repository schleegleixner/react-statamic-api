import fs from 'fs'
import {
  getCachedFilePath,
  isInsideCache,
  isSafeSegment,
  isSafeSiteId,
} from '../utils/filesystem'
import { isRequestAuthorized, unauthorized } from '../utils/auth'

// everything the cache holds as JSON; files (images, source) are not served here
const content_types = [
  'content',
  'collection',
  'taxonomy',
  'global',
  'navigation',
  'api',
  'data',
]

// `folder` and `id` are optional: booleans and '' mean "not set"
const isValidPart = (value: boolean | string): boolean =>
  typeof value === 'boolean' || value === '' || isSafeSegment(value)

const parseBooleanOrString = (value: string | null): boolean | string => {
  if (value === null) {
    return ''
  }
  return value === 'true' ? true : value === 'false' ? false : value
}

export default async function responseContent(req: Request): Promise<Response> {
  const { searchParams } = new URL(req.url)
  const site_id =
    searchParams.get('site_id') || req.headers.get('x-site-id') || 'default'
  const content_type = searchParams.get('content_type') ?? 'content'
  const folder = parseBooleanOrString(searchParams.get('folder'))
  const id = parseBooleanOrString(searchParams.get('id'))
  const ignore_stale = searchParams.get('ignore_stale') === 'true'

  // request parameters end up in a file path: only plain names of known types
  if (
    !isSafeSiteId(site_id) ||
    !content_types.includes(content_type) ||
    !isValidPart(folder) ||
    !isValidPart(id) ||
    !isInsideCache(
      getCachedFilePath(site_id, content_type, folder, id),
      site_id,
      content_type,
    )
  ) {
    return new Response(null, { status: 404 })
  }

  if (!isRequestAuthorized(req, site_id)) {
    return unauthorized()
  }

  try {
    const json_data = getFileContent(site_id, content_type, folder, id)

    if (!json_data) {
      return new Response(null, { status: 404 })
    }

    if (!ignore_stale && json_data.expiry && Date.now() > json_data?.expiry) {
      return new Response(null, { status: 410 })
    }

    return new Response(JSON.stringify(json_data.payload ?? json_data), {
      status: 200,
    })
  } catch {
    return new Response(null, {
      status: 404,
    })
  }
}

export function getFileContent(
  site_id: string,
  content_type: string,
  folder: string | boolean,
  id: string | number | boolean,
) {
  try {
    const cache_path = getCachedFilePath(site_id, content_type, folder, id)

    if (!fs.existsSync(cache_path)) {
      return false
    }

    const cache_data = fs.readFileSync(cache_path, 'utf8')

    return JSON.parse(cache_data)
  } catch {
    return false
  }
}
