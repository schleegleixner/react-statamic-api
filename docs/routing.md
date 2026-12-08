# Proxy und Route-Handler

## Proxy

`createProxy` schreibt Site-ID, Auth-Status und die volle URL in Request-Header und hängt die Default-Site (`DEFAULT_SITE_ID`) an Pfade ohne Site-Präfix.

```ts
// proxy.ts
import { createProxy } from '@schleegleixner/react-statamic-api'

export const proxy = createProxy()

export const config = {
  matcher: ['/((?!api|images|download|icoset|_next|\\.well-known).*)'],
}
```

Der Matcher nimmt die Routen der Bibliothek, Next-Interna und `.well-known` vom Proxy aus. Er muss wörtlich in der Datei stehen: Next wertet `config.matcher` beim Build statisch aus und ignoriert importierte Werte.

## Fertige Routen

Die Bibliothek liefert die Route-Handler fertig aus. Eine Route-Datei besteht aus einem Re-Export:

| Datei im Dashboard           | Inhalt                                                                            | Liefert                                          |
| ---------------------------- | --------------------------------------------------------------------------------- | ------------------------------------------------ |
| `app/api/cache/route.ts`     | `export { GET } from '@schleegleixner/react-statamic-api/routes/cache'`           | Gecachte CMS-Inhalte                             |
| `app/api/data/route.ts`      | `export { GET } from '@schleegleixner/react-statamic-api/routes/data'`            | Live-Daten (`route`, `lifetime`)                 |
| `app/api/flush/route.ts`     | `export { POST, OPTIONS } from '@schleegleixner/react-statamic-api/routes/flush'` | Cache-Rebuild ([Cache](cache.md#flush-endpunkt)) |
| `app/api/auth/route.ts`      | `export { POST } from '@schleegleixner/react-statamic-api/routes/auth'`           | Passwort-Cookie                                  |
| `app/download/[id]/route.ts` | `export { GET } from '@schleegleixner/react-statamic-api/routes/download'`        | Gecachte Quelldatei                              |
| `app/images/[id]/route.ts`   | `export { GET } from '@schleegleixner/react-statamic-api/routes/image'`           | Mit `sharp` skalierte Bilder                     |
| `app/api/icon/[id]/route.ts` | siehe unten                                                                       | SVG-Icon als PNG, für die Icon-Vorschau im CMS   |

Der Name des dynamischen Segments ist frei (`[id]`, `[name]`); die Routen lesen den ersten Parameter.

`routes/flush` exportiert zusätzlich `GET`. Das ist nur für den Übergang gedacht, funktioniert ausschließlich mit `?secret=` und entfällt in 2.0.

Die Icon-Route braucht die Icons des Dashboards und entsteht deshalb über eine Factory:

```ts
// app/api/icon/[id]/route.ts
import { createIconRoute } from '@schleegleixner/react-statamic-api/routes/icon'
import { iconMap } from '@/utils/factories/IconFactory'
import Placeholder from '@/components/Icons/Placeholder'

export const GET = createIconRoute(iconMap, Placeholder)
```

Bild- und Icon-Route importieren `sharp` selbst; das Paket ist Peer-Dependency.

## Handler einzeln

Die `response*`-Funktionen bleiben exportiert, falls eine Route mehr tun soll als der fertige Handler:

| Export             | Signatur                               |
| ------------------ | -------------------------------------- |
| `responseContent`  | `(req)`                                |
| `responseLiveData` | `(req)`                                |
| `responseFlush`    | `(req)`                                |
| `responseAuth`     | `(req)`                                |
| `responseDownload` | `(file_name)`                          |
| `responseImage`    | `(file_name, req, sharp)`              |
| `responseIcon`     | `(id, req, sharp, iconMap, fallback?)` |
