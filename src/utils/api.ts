// eslint-disable-next-line @typescript-eslint/no-unused-vars
import { NextApiRequest } from 'next'
import axios from 'axios'
import https from 'https'
import { redactSecrets, safeEqual } from './secret'

export function checkSecret(secret: string): boolean {
  const api_secret = process.env.API_SECRET

  if (!api_secret) {
    return false
  }

  return safeEqual(secret, api_secret)
}

export function getCMSEndpoint(url = ''): string {
  const endpoint = process.env.SSD_API + url
  return endpoint.replace(/([^:]\/)\/+/g, '$1') // remove double slashes
}

export function getCacheEndpoint(url = ''): string {
  const endpoint = process.env.NEXT_PUBLIC_URL + '/api/' + url
  return endpoint.replace(/([^:]\/)\/+/g, '$1') // remove double slashes
}

// Whether a URL points at the configured CMS. Credentials are only ever
// attached to these requests, never to third-party URLs.
// A CMS configured with http that redirects to https hands out https URLs
// in its lists (file and data URLs): same host, so they count as well. The
// other direction (https configured, http URL) would leak the password.
function isCMSUrl(endpoint: string): boolean {
  try {
    if (!process.env.SSD_API) {
      return false
    }

    const url = new URL(endpoint)
    const cms = new URL(process.env.SSD_API)

    return (
      url.origin === cms.origin ||
      (cms.protocol === 'http:' &&
        url.protocol === 'https:' &&
        url.hostname === cms.hostname &&
        !url.port &&
        !cms.port)
    )
  } catch {
    return false
  }
}

// Headers for a request to the given URL: the API password of the CMS
// (`API_PASSWORD` there), if one is configured.
export function getCMSHeaders(endpoint: string): Record<string, string> {
  const password = process.env.CMS_API_PASSWORD

  return password && isCMSUrl(endpoint) ? { 'X-API-Password': password } : {}
}

let insecure_tls_warned = false

// Certificates are verified unless CMS_INSECURE_TLS=true, which is meant for
// local setups with self-signed certificates only.
function getHttpsAgent(): https.Agent | undefined {
  if (process.env.CMS_INSECURE_TLS !== 'true') {
    return undefined
  }

  if (!insecure_tls_warned) {
    insecure_tls_warned = true
    // eslint-disable-next-line no-console
    console.warn(
      '⚠️ CMS_INSECURE_TLS=true: TLS certificates of the CMS are not verified.',
    )
  }

  return new https.Agent({ rejectUnauthorized: false })
}

export async function fetchJSON(
  endpoint: string,
  options?: { silentNotFound?: boolean },
): Promise<any> {
  const timeout = Number(process.env.NEXT_PUBLIC_API_TIMEOUT) || 5000

  const url = endpoint.replace(/([^:]\/)\/+/g, '$1')

  try {
    const response = await axios.get(url, {
      timeout,
      httpsAgent: getHttpsAgent(),
      headers: getCMSHeaders(url),
    })

    if (response?.data?.result === 'success' || response?.status === 200) {
      return response?.data?.payload ?? response?.data
    }

    return null
  } catch (error) {
    if (
      options?.silentNotFound &&
      axios.isAxiosError(error) &&
      error.response?.status === 404
    ) {
      return null
    }
    // message only: the full error object carries the request headers
    // eslint-disable-next-line no-console
    console.error(
      'fetchJSON error:',
      redactSecrets(url),
      redactSecrets(error instanceof Error ? error.message : String(error)),
    )
    return null
  }
}

export async function fetchFile(endpoint: string): Promise<Buffer | null> {
  try {
    const response = await fetch(endpoint, {
      headers: getCMSHeaders(endpoint),
      next: { tags: ['cached_files'] },
    })

    if (response.status !== 200) {
      return null
    }

    const array_buffer = await response.arrayBuffer()
    return Buffer.from(array_buffer)
  } catch (error) {
    // eslint-disable-next-line no-console
    console.error('fetchFile error:', error)
    return null
  }
}
