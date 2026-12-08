import { hmacSha256Hex } from './hmac'
import { safeEqual } from './secret'

export const auth_cookie = 'site_auth'
export const internal_auth_header = 'x-internal-auth'

const max_age = 60 * 60 * 24 * 7 // seconds

// Signing key. API_SECRET never reaches a browser, PASSWORD makes sure a
// changed password invalidates every cookie.
function getAuthKey(): string | null {
  const password = process.env.PASSWORD

  return password ? `${process.env.API_SECRET ?? ''}:${password}` : null
}

export function checkPassword(password: unknown): boolean {
  return safeEqual(password, process.env.PASSWORD)
}

// Cookie value after a login: expiry plus signature. The password itself is
// never stored in the browser.
export function createAuthToken(now: number = Date.now()): string {
  const key = getAuthKey()
  const expiry = Math.floor(now / 1000) + max_age

  return key ? `${expiry}.${hmacSha256Hex(key, `auth:${expiry}`)}` : ''
}

export function verifyAuthToken(
  token: unknown,
  now: number = Date.now(),
): boolean {
  const key = getAuthKey()

  if (!key || typeof token !== 'string') {
    return false
  }

  const [expiry, signature, ...rest] = token.split('.')

  return (
    rest.length === 0 &&
    /^\d{1,12}$/.test(expiry) &&
    Number(expiry) * 1000 > now &&
    safeEqual(signature, hmacSha256Hex(key, `auth:${expiry}`))
  )
}

export function authCookieOptions(is_secure: boolean) {
  return {
    path: '/',
    httpOnly: true,
    secure: is_secure,
    sameSite: is_secure ? ('none' as const) : ('lax' as const),
    maxAge: max_age,
  }
}

export function isProtected(
  site_id: string = 'default',
  is_protected: boolean = false,
): boolean {
  return (
    site_id === 'preview' ||
    process.env.PASSWORD_PROTECTED === 'true' ||
    is_protected
  )
}

/**
 * Whether a visitor may see a site.
 *
 * @param token Value of the `site_auth` cookie. Since 1.14 this is a signed
 *              token; the plain password is no longer accepted here.
 */
export function isAuthenticated(
  token: string,
  site_id: string = 'default',
  is_protected: boolean = false,
) {
  return !isProtected(site_id, is_protected) || verifyAuthToken(token)
}

// Credential for requests the server sends to its own routes while rendering
// (see readCache): those carry no cookie of the visitor.
export function getInternalAuthHeaders(): Record<string, string> {
  const key = typeof window === 'undefined' ? getAuthKey() : null

  return key ? { [internal_auth_header]: hmacSha256Hex(key, 'internal') } : {}
}

function getCookie(req: Request, name: string): string {
  const match = (req.headers.get('cookie') ?? '')
    .split(';')
    .map(part => part.trim().split('='))
    .find(([key]) => key === name)

  try {
    return decodeURIComponent(match?.slice(1).join('=') ?? '')
  } catch {
    return ''
  }
}

/**
 * Whether a request may read content of a site: always for public sites,
 * otherwise with a valid login cookie or as an internal request of the server.
 * Only enforced in production builds, so local setups without a login keep
 * working.
 */
export function isRequestAuthorized(
  req: Request,
  site_id: string = 'default',
): boolean {
  if (!isProtected(site_id) || process.env.NODE_ENV !== 'production') {
    return true
  }

  const key = getAuthKey()

  return (
    verifyAuthToken(getCookie(req, auth_cookie)) ||
    (!!key &&
      safeEqual(
        req.headers.get(internal_auth_header),
        hmacSha256Hex(key, 'internal'),
      ))
  )
}

export const unauthorized = () => new Response(null, { status: 401 })
