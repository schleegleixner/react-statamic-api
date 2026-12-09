# Weiterentwicklung

Stand 09.12.2026. Planung für `@schleegleixner/react-statamic-api`, das CMS-Addon `sdd-statamic-core` und die Dashboards Aschaffenburg, Marburg, Remscheid und Frankfurt. Was sich in einer Version geändert hat, steht im [Changelog](changelog.md).

## Stand

| Baustein                      | Veröffentlicht | Lokal fertig                                 | Offen                                 |
| ----------------------------- | -------------- | -------------------------------------------- | ------------------------------------- |
| Bibliothek                    | 1.13.1         | 1.14.0 auf `feat/v1.14`                      | mergen, veröffentlichen, taggen       |
| Addon `sdd-statamic-core`     | 1.6.5          | 1.7.0 auf `feat/flush-secret-header`         | mergen, taggen                        |
| Remscheid, Marburg, Frankfurt | –              | `develop`: Bibliothek 1.13.1, neue Toolchain | pushen, auf 1.14 umstellen, ausrollen |
| Aschaffenburg (Arbeitsstand)  | –              | `feat/unified-topics`: wie oben              | folgt mit eigenem Zeitplan            |

Nichts davon ist gepusht. Live läuft überall noch der Stand vor 1.13.1; vor den Systemen steht kein Reverse-Proxy.

**Die Apps sind gleich in:** Bibliothek `^1.13.1`, Next 16.4.6, Tailwind 4, TypeScript 6, ESLint 10 (Flat Config, 0 Fehler, 0 Warnungen), Git-Hooks (lint-staged, commitlint), `Dockerfile` (Node 22), `tsconfig.json`, `.nvmrc`. Die Konfigurationsdateien sind bytegleich.

**Die Apps unterscheiden sich noch in:**

| Stelle            | Aschaffenburg     | Marburg            | Remscheid                      | Frankfurt          |
| ----------------- | ----------------- | ------------------ | ------------------------------ | ------------------ |
| `proxy.ts`        | `createProxy()`   | `createProxy()`    | eigene ältere Kopie, Debug-Log | `createProxy()`    |
| `/api/revalidate` | vorhanden (offen) | –                  | vorhanden (offen)              | –                  |
| Skript `flush`    | holt vom CMS      | löscht Ordner      | löscht Ordner                  | fehlt              |
| Icon-Route        | `IconFactory`     | eigene Icon-Quelle | eigene Icon-Quelle             | eigene Icon-Quelle |
| `ContentImage`    | Paket             | eigene Kopie       | Paket                          | Paket              |

Alle vier haben noch eigene Route-Dateien und eine Kopie der Flush-CLI. Beides entfällt mit der Umstellung auf 1.14.

## Bis zum Jahreswechsel

Ziel: Remscheid, Marburg und Frankfurt laufen auf 1.14 und 1.7.0, keine API ist mehr offen. Die Reihenfolge ist wichtig: 1.14 nimmt beide Formen des Flush-Secrets an, ältere Frontends nur die alte.

1. **Bibliothek 1.14.0 veröffentlichen:** `feat/v1.14` mergen, `npm publish`, Tag `v1.14.0`.
2. **Apps auf 1.14 umstellen**, zuerst Remscheid als Vorlage, dann Frankfurt und Marburg:
   - Route-Dateien durch die [fertigen Routen](routing.md#fertige-routen) ersetzen, `app/api/health/route.ts` ergänzen.
   - `cli/flush.ts` und `/api/revalidate` entfernen, Skript `flush` vereinheitlichen.
   - Remscheid: `proxy.ts` auf `createProxy()` umstellen. Marburg: eigene `ContentImage` durch die des Pakets ersetzen.
   - `.env.example` angleichen (`CMS_API_PASSWORD`, `SET_*`).
3. **Sichtprüfung im Browser** mit Blick in die Konsole, siehe [Prüfliste](#prüfliste-browser). Danach pushen und ausrollen.
4. **Addon 1.7.0 veröffentlichen** und in den CMS-Projekten aktualisieren. Erst jetzt, sonst scheitert der Flush an Frontends vor 1.14 (Ausweg: `SMART_DATA_DASHBOARD_FLUSH_SECRET_IN_QUERY=true`).
5. **APIs schließen**, je Installation: erst `CMS_API_PASSWORD` in der App setzen, dann `API_PASSWORD` im CMS. Vorher prüfen, dass das Zertifikat des CMS gültig ist (1.14 prüft TLS).
6. **Secrets tauschen:** alle Werte aus den `.env`-Dateien, nicht nur `API_SECRET` und `PASSWORD`. Die Lücke S1 war direkt erreichbar, und es gibt keine Access-Logs, die eine Ausnutzung ausschließen.
7. **Kontrolle:** Das Status-Widget im CMS zeigt „Verbunden", den Stand je Site und keine Warnung mehr.

## Schutz der Schnittstellen

Nach Schritt 5 gilt:

| Schnittstelle                                     | Schutz                                                                               |
| ------------------------------------------------- | ------------------------------------------------------------------------------------ |
| CMS-API: Inhalte, Dateien, Live-Daten (DWD u. a.) | `API_PASSWORD` im CMS, die App sendet es als Header `X-API-Password`                 |
| Flush und [Health](routing.md#health) der App     | `API_SECRET` als `Authorization: Bearer`                                             |
| `/api/cache`, `/api/data`, `/images`, `/download` | öffentlich, weil der Browser sie braucht; bei geschützten Sites nur mit Login-Cookie |
| Login                                             | signiertes Cookie mit Ablaufzeit, Limit für Fehlversuche                             |

Die Verbindung in beide Richtungen ist durch Tests über echtes HTTP abgedeckt (`src/connection.test.ts`, im Addon `FrontendHealthTest`).

Bewusst noch offen bis 2.0:

- Das CMS lässt die API ohne gesetztes `API_PASSWORD` zu und nimmt das Passwort auch als `?api_password=` an. Beides sperrt das Addon erst in 2.0.
- Der Flush nimmt übergangsweise `GET` mit `?secret=` an.
- `/api/data` reicht jeden einfachen CMS-Pfad durch. Die Inhalte sind ohnehin öffentlich, aber jede Variante erzeugt eine Cache-Datei. Lösung: Live-Routen serverseitig registrieren.
- `?password=` in der URL bleibt, bis das CMS seine Redakteure über einen signierten Link anmeldet.

## Sicherheitsbefunde

Aus dem Review vom 04.12.2026 (Bibliothek 1.13.0). „Behoben" heißt: im Code, wirksam erst nach dem Ausrollen.

| #   | Befund                                                                | Stand                                                       |
| --- | --------------------------------------------------------------------- | ----------------------------------------------------------- |
| S1  | Download las beliebige Dateien, auch die `.env`                       | behoben in 1.13.1                                           |
| S2  | Cache-Route las beliebige JSON-Dateien, kein Schutz geschützter Sites | behoben in 1.13.1 (Pfade) und 1.14 (Login)                  |
| S3  | TLS-Prüfung abgeschaltet                                              | behoben in 1.14, Schalter `CMS_INSECURE_TLS` für lokal      |
| S4  | Secret in URLs und Logs, ein Secret für beide Richtungen              | behoben in 1.14 und Addon 1.7.0; CORS `*` am Flush bleibt   |
| S5  | Live-Daten reichten beliebige CMS-Pfade durch                         | eingegrenzt in 1.13.1; Registrierung der Routen offen (2.0) |
| S6  | Bildgrößen unbegrenzt                                                 | behoben in 1.13.1; Rate-Limit offen                         |
| S7  | Passwort im Klartext im Cookie, kein Limit                            | behoben in 1.14                                             |
| S8  | `/api/revalidate` ohne Secret (Aschaffenburg, Remscheid)              | Ersatz in 1.14; Route in den Apps noch entfernen            |
| S9  | Icon-Farben unmaskiert im SVG                                         | behoben in 1.13.1                                           |
| S10 | Proxy: Einbettung überall erlaubt, interne Header an den Browser      | offen                                                       |
| S11 | CMS-Markdown mit `rehype-raw` in den Apps                             | offen, unkritisch solange das CMS vertrauenswürdig ist      |
| S12 | Source-Maps im Produktions-Build                                      | offen, bewusste Entscheidung nötig                          |

## Prüfliste Browser

Der Lint-Refactor vom 09.12.2026 ändert in einigen Kacheln das Verhalten beim ersten Rendern. Automatisch geprüft sind Lint, Typecheck, Build und HTTP 200 der Hauptseiten; im Browser noch nichts.

- Filter für SDG-Ziele und Dimensionen (Marburg, Frankfurt): Links erscheinen sofort; Auswahl, Aktiv-Zustand, Hydration-Warnungen.
- Zahl- und Jahresanimationen: Fahrgäste, Hitzebelastung, Klimaentwicklung, Stadtradeln-Vergleich.
- Diagramm-Legenden beim Wechsel der Datenquelle.
- Marburg: Bilder mit und ohne Maße, `ToggleGroup` auf schmalen Bildschirmen, Sonnenzeiten, Antriebsarten („Alle Jahre"), Fokus-Stile.
- Remscheid: Menü im Header (Startseite offen, Unterseiten zu).
- Luftqualität: Bei leerer Messreihe steht „unbekannt" statt des letzten Werts.
- Tailwind 4 in Marburg und Frankfurt: Schatten, Rundungen, Fokus-Rahmen.
- CMS: Abschnitt „Frontend" im Status-Widget (neu in Addon 1.7.0, bisher nur über Tests geprüft).

Ungetestet ist außerdem das `Dockerfile`: Lokal ist kein Docker installiert, live wird per systemd mit `npm ci && npm run build` ausgerollt.

## Danach

**2.0: Aufräumen** (mit Migrationsleitfaden)

- Getrennte Einstiegspunkte `/server`, `/client`, `/pwa`. Server-Komponenten lesen den Cache direkt von der Platte statt über `fetch` gegen `/api/cache`; damit entfällt der interne Auth-Header.
- Typisiertes `getConfig()` mit Prüfung beim Start, aufgeräumte Variablennamen (`SSD_API`, `SET_GLOBAL`), alte Namen eine Version lang als Alias.
- Zod-Schemas für CMS-Antworten und Flush-Body, versionierter Vertrag mit dem Addon.
- Live-Routen und ihre Lebensdauer serverseitig registrieren, der Client nennt nur den Schlüssel.
- Bilder: WebP/AVIF nach `Accept`, Version in der URL, abgeleitete Größen außerhalb des Versionsordners.
- Übersetzungen als echter Context, feste Texte und Klassen aus `PasswordForm` lösen.
- Veraltete Exporte, `GET`-Flush und `?secret=` entfernen. S10 angehen.
- Tests für `sources` und `responseIcon`, Veröffentlichen per Tag in der CI.

**Dashboard-Baukasten** (ohne Termindruck; weitere Städte kommen, Zeitraum offen)

- Gemeinsames UI-Paket (Arbeitstitel `@schleegleixner/sdd-ui`): Die Apps teilen sich rund 220 Dateipfade, knapp die Hälfte war beim Review bytegleich.
- Projektvorlage auf Basis von Remscheid, mit Proxy, Routen, PWA und Toolchain.
- Voraussetzung: Monorepo oder gemeinsame Konfigurationspakete. Die Toolchain-Dateien sind heute nur kopiert.

**Ideen, nicht priorisiert:** Vorschau über Draft Mode statt eigener Site `preview`; statisches Rendering mit Invalidierung beim Flush; Adapter für Live-Datenquellen; strukturierte Logs; Kacheldaten als offene CSV/JSON-Schnittstelle.

## Entscheidungen

| Datum      | Entscheidung                                                                     |
| ---------- | -------------------------------------------------------------------------------- |
| 08.12.2026 | Der Passwortschutz soll Inhalte wirklich schützen, nicht nur vor Versehen.       |
| 08.12.2026 | 1.14 kommt als ein Release, nicht geteilt.                                       |
| 08.12.2026 | Remscheid ist die Vorlage für neue Dashboards und für Umstellungen.              |
| 08.12.2026 | Dieses Repository ist privat, die Sicherheitsbefunde dürfen hier stehen.         |
| 09.12.2026 | Alle Apps nutzen dieselbe Toolchain; Git-Hooks sind überall aktiv.               |
| 09.12.2026 | Keine offenen APIs mehr: Auch die Live-Daten des CMS liegen hinter dem Passwort. |

## Offene Fragen

1. Wer tauscht die Secrets auf den Live-Systemen, und wann?
2. Sollen Access-Logs auf den Servern eingeschaltet werden, und wie lange werden sie aufbewahrt?
3. Soll künftig per Docker ausgerollt werden? Dann das Image vorher auf einem Testsystem bauen und starten.
4. Neben den vier Apps liegt `sdd-nuernberg-app` (Bibliothek `^1.12.0`, letzter Commit 02.09.2026). Ist sie live, und gehört sie in diese Planung?
