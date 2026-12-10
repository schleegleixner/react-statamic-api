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

| Datei im Dashboard           | Inhalt                                                                            | Liefert                                              |
| ---------------------------- | --------------------------------------------------------------------------------- | ---------------------------------------------------- |
| `app/api/cache/route.ts`     | `export { GET } from '@schleegleixner/react-statamic-api/routes/cache'`           | Gecachte CMS-Inhalte                                 |
| `app/api/data/route.ts`      | `export { GET } from '@schleegleixner/react-statamic-api/routes/data'`            | Live-Daten (`route`, `lifetime`)                     |
| `app/api/flush/route.ts`     | `export { POST, OPTIONS } from '@schleegleixner/react-statamic-api/routes/flush'` | Cache-Rebuild ([Cache](cache.md#flush-endpunkt))     |
| `app/api/health/route.ts`    | `export { GET } from '@schleegleixner/react-statamic-api/routes/health'`          | Zustand der App für das CMS, siehe [Health](#health) |
| `app/api/auth/route.ts`      | `export { POST } from '@schleegleixner/react-statamic-api/routes/auth'`           | Passwort-Cookie                                      |
| `app/download/[id]/route.ts` | `export { GET } from '@schleegleixner/react-statamic-api/routes/download'`        | Gecachte Quelldatei                                  |
| `app/images/[id]/route.ts`   | `export { GET } from '@schleegleixner/react-statamic-api/routes/image'`           | Mit `sharp` skalierte Bilder                         |
| `app/api/icon/[id]/route.ts` | siehe unten                                                                       | SVG-Icon als PNG, für die Icon-Vorschau im CMS       |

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

## Health

`GET /api/health` beschreibt den Zustand der App. Die Route verlangt das Flush-Secret (`Authorization: Bearer <API_SECRET>`), sonst antwortet sie mit 401. `sdd-statamic-core` zeigt die Antwort im Status-Widget des CMS.

```json
{
  "status": "ok",
  "version": "2.0.0",
  "api": 2,
  "time": "2026-12-09T11:00:00.000Z",
  "sites": [
    {
      "site_id": "default",
      "cached": true,
      "release": "r42",
      "updated_at": "2026-12-09T10:00:00.000Z",
      "password_protected": false
    }
  ],
  "config": {
    "cms_api_password": true,
    "cms_api_password_proof": "9f2c…",
    "insecure_tls": false
  }
}
```

- `status` ist `degraded`, sobald einer Site aus `SITE_IDS` der Cache fehlt.
- `api` ist die Schnittstellen-Stufe der Bibliothek. Das CMS löst ab `sdd-statamic-core` 2.0.0 nur bei Stufe 2 oder höher einen Flush aus.
- `release` und `updated_at` stammen vom letzten Flush. Ohne Release-Angabe (CLI, älteres CMS) steht in `updated_at` die Änderungszeit des Cache-Ordners.
- `config` nennt nur, ob etwas gesetzt ist, nie die Werte. `cms_api_password_proof` ist ein HMAC-SHA256 des CMS-Passworts mit `API_SECRET` als Schlüssel. Damit prüft das CMS, ob beide Seiten dasselbe Passwort haben.

## Passwortschutz

Geschützt sind die Site `preview` und, mit `PASSWORD_PROTECTED=true`, das ganze Dashboard. Das Passwort steht in `PASSWORD`.

- **Login:** `POST /api/auth` mit `{ "password": "…" }` setzt das Cookie `site_auth`. Es enthält ein signiertes Token mit Ablaufzeit (7 Tage), nicht das Passwort. Ändert sich `PASSWORD` oder `API_SECRET`, sind alle Cookies ungültig.
- **Seiten:** Der Proxy prüft das Cookie und setzt `x-site-auth`; das Layout zeigt bei `false` die `PasswordForm`.
- **Routen:** `/api/cache`, `/images` und `/download` prüfen das Cookie selbst, sobald die angefragte Site geschützt ist, `/api/data` bei geschütztem Dashboard. Ohne gültiges Cookie kommt 401. `responseDownload` prüft nur, wenn es den Request bekommt, die fertige Route `routes/download` übergibt ihn.
- **Server-Rendering:** Anfragen, die der Server beim Rendern an `/api/cache` schickt, tragen einen internen Header statt des Cookies.
- **Fehlversuche:** Nach 10 falschen Passwörtern pro Minute und Adresse antwortet `/api/auth` mit 429. Das Limit gilt pro Prozess und ersetzt kein Limit am Netzwerkrand.
- **`?password=` in der URL:** Der Proxy tauscht ein gültiges Passwort sofort gegen das Cookie und leitet auf die URL ohne Parameter weiter. So meldet das CMS seine Redakteure an (Frontend-Weiterleitung). Der Parameter bleibt, bis das CMS einen signierten Link schickt.
- **Entwicklung:** Die Prüfung in den Routen greift nur im Produktions-Build (`NODE_ENV=production`).

Die Option `password` von `createProxy` wird seit 1.14 ignoriert.

## Handler einzeln

Die `response*`-Funktionen bleiben exportiert, falls eine Route mehr tun soll als der fertige Handler:

| Export             | Signatur                               |
| ------------------ | -------------------------------------- |
| `responseContent`  | `(req)`                                |
| `responseLiveData` | `(req)`                                |
| `responseFlush`    | `(req)`                                |
| `responseAuth`     | `(req)`                                |
| `responseHealth`   | `(req)`                                |
| `responseDownload` | `(file_name)`                          |
| `responseImage`    | `(file_name, req, sharp)`              |
| `responseIcon`     | `(id, req, sharp, iconMap, fallback?)` |
