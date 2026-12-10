import { checkSecret } from '../utils/api'
import { getRequestSecret } from '../utils/secret'
import { isProtected } from '../utils/auth'
import { hmacSha256Hex } from '../utils/hmac'
import { readReleaseInfo } from '../lib/incremental'
import { version } from '../version'
import { API_LEVEL } from '../lib/contract'

const json = (body: unknown, status: number) =>
  new Response(JSON.stringify(body), {
    status,
    headers: {
      'Content-Type': 'application/json',
      'Cache-Control': 'no-store',
    },
  })

// State of the app for the CMS: library version, cached release per site and
// which protections are configured. Requires the flush secret, since the
// answer describes the setup.
export default async function responseHealth(req: Request): Promise<Response> {
  if (!checkSecret(getRequestSecret(req))) {
    return json({ message: 'Unauthorized' }, 401)
  }

  const cms_api_password = process.env.CMS_API_PASSWORD

  const sites = (process.env.SITE_IDS?.split(',') ?? ['default']).map(
    site_id => {
      const info = readReleaseInfo(site_id)

      return {
        site_id,
        cached: info !== null,
        release: info?.release ?? null,
        updated_at: info?.updated_at ?? null,
        password_protected: isProtected(site_id),
      }
    },
  )

  return json(
    {
      status: sites.every(site => site.cached) ? 'ok' : 'degraded',
      version,
      // interface level towards the CMS, see lib/contract
      api: API_LEVEL,
      time: new Date().toISOString(),
      sites,
      config: {
        cms_api_password: !!cms_api_password,
        // lets the CMS check that both sides hold the same API password
        // without the password leaving the app
        cms_api_password_proof: cms_api_password
          ? hmacSha256Hex(process.env.API_SECRET ?? '', cms_api_password)
          : null,
        insecure_tls: process.env.CMS_INSECURE_TLS === 'true',
      },
    },
    200,
  )
}
