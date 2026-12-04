import { getAPI } from '../lib/cms'

// CMS route below the API base: path segments of plain names, optionally a
// simple query string. No traversal, no absolute URLs.
const route_pattern = /^[\w-]+(\/[\w-]+)*(\?[\w=&.,-]*)?$/
const max_route_length = 200
const max_lifetime = 7 * 24 * 60 // minutes

export default async function responseLiveData(
  req: Request,
): Promise<Response> {
  const { searchParams } = new URL(req.url)
  const route = searchParams.get('route')
  const requested_lifetime = parseInt(searchParams.get('lifetime') ?? '', 10)
  // without a usable lifetime fall back to the default of getAPI; passing
  // NaN or 0 on would store the entry without an expiry
  const lifetime =
    Number.isFinite(requested_lifetime) && requested_lifetime > 0
      ? Math.min(requested_lifetime, max_lifetime)
      : undefined

  if (!route || route.length > max_route_length || !route_pattern.test(route)) {
    return new Response(null, {
      status: 404,
    })
  }

  try {
    const data = await getAPI(route, true, lifetime)

    if (data === null || data === '') {
      return new Response(null, {
        status: 404,
      })
    }

    return new Response(JSON.stringify(data.payload ?? data), {
      status: 200,
    })
  } catch {
    return new Response(null, {
      status: 404,
    })
  }
}
