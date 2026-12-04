# Proxy und Route-Handler

## Proxy

`createProxy` schreibt Site-ID, Auth-Status und die volle URL in Request-Header und hängt die Default-Site (`DEFAULT_SITE_ID`) an Pfade ohne Site-Präfix.

```ts
// proxy.ts
import { createProxy } from '@schleegleixner/react-statamic-api'

export const proxy = createProxy()

export const config = {
  matcher: ['/((?!_next/static|_next/image|favicon.ico).*)'],
}
```

## Route-Handler

Die `response*`-Funktionen gehören in App-Router-Routen des Dashboards. Sie lesen den Datei-Cache bzw. sprechen die Statamic-API an.

| Export             | Typische Route | Liefert                                                                |
| ------------------ | -------------- | ---------------------------------------------------------------------- |
| `responseContent`  | `/api/cache`   | Gecachte CMS-Inhalte                                                   |
| `responseLiveData` | `/api/data`    | Live-Daten (`route`, `lifetime`)                                       |
| `responseFlush`    | `/api/flush`   | Cache-Rebuild, nur mit `API_SECRET` ([Cache](cache.md#flush-endpunkt)) |
| `responseAuth`     | `/api/auth`    | Passwort-Cookie                                                        |
| `responseDownload` | Download-Route | Gecachte Quelldatei                                                    |
| `responseImage`    | Bild-Route     | Mit `sharp` skalierte Bilder                                           |
| `responseIcon`     | Icon-Route     | SVG-Icon als PNG                                                       |

```ts
// app/api/cache/route.ts
import { responseContent } from '@schleegleixner/react-statamic-api'

export const GET = (req: Request) => responseContent(req)
```
