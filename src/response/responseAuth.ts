import { NextRequest, NextResponse } from 'next/server'
import {
  auth_cookie,
  authCookieOptions,
  checkPassword,
  createAuthToken,
} from '../utils/auth'
import { createRateLimit } from '../utils/rateLimit'

const window_ms = 60 * 1000
// per client address, and overall in case the address is forged
const client_limit = createRateLimit(10, window_ms)
const global_limit = createRateLimit(100, window_ms)

export default async function responseAuth(
  req: Request | NextRequest,
): Promise<Response> {
  const client =
    req.headers.get('x-forwarded-for')?.split(',')[0].trim() || 'unknown'

  if (client_limit.isBlocked(client) || global_limit.isBlocked('all')) {
    return NextResponse.json(
      { error: 'Too many attempts' },
      { status: 429, headers: { 'Retry-After': String(window_ms / 1000) } },
    )
  }

  const body = await req.json().catch(() => null)
  const host = req.headers.get('host') || 'localhost:3000'
  const is_secure = !host.includes('localhost') && !host.includes('127.0.0.1')
  const is_iframe = req.headers.get('Sec-Fetch-Dest') === 'iframe'
  const is_insecure_iframe = is_iframe && !is_secure

  if (!checkPassword(body?.password)) {
    client_limit.fail(client)
    global_limit.fail('all')

    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
  }

  const response = NextResponse.json({
    success: true,
    skipCookie: is_insecure_iframe,
  })

  if (!is_insecure_iframe) {
    response.cookies.set(
      auth_cookie,
      createAuthToken(),
      authCookieOptions(is_secure),
    )
  }

  return response
}
