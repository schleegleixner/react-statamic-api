import http from 'http'
import { AddressInfo } from 'net'
import { afterAll, beforeAll, beforeEach } from 'vitest'

export interface RecordedRequest {
  method: string
  url: string
  headers: http.IncomingHttpHeaders
}

type Handler = (req: Request) => Response | Promise<Response>

export interface TestServer {
  url: (path?: string) => string
  // requests received since the current test started
  requests: RecordedRequest[]
}

// A real HTTP server on a random local port for a test file. It answers
// through a fetch-style handler and records what arrived on the wire.
export function useTestServer(handler: Handler): TestServer {
  const requests: RecordedRequest[] = []
  let origin = ''

  const server = http.createServer(async (incoming, outgoing) => {
    const chunks: Buffer[] = []
    for await (const chunk of incoming) {
      chunks.push(chunk)
    }

    const method = incoming.method ?? 'GET'
    requests.push({
      method,
      url: incoming.url ?? '',
      headers: incoming.headers,
    })

    const response = await handler(
      new Request(origin + incoming.url, {
        method,
        headers: incoming.headers as Record<string, string>,
        body: ['GET', 'HEAD'].includes(method)
          ? undefined
          : Buffer.concat(chunks),
      }),
    )

    outgoing.writeHead(response.status, Object.fromEntries(response.headers))
    outgoing.end(Buffer.from(await response.arrayBuffer()))
  })

  beforeAll(async () => {
    await new Promise<void>(resolve => server.listen(0, '127.0.0.1', resolve))
    origin = `http://127.0.0.1:${(server.address() as AddressInfo).port}`
  })

  beforeEach(() => {
    requests.length = 0
  })

  afterAll(() => new Promise<void>(resolve => server.close(() => resolve())))

  return { url: (path = '') => origin + path, requests }
}
