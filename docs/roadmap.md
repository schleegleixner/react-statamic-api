# Weiterentwicklung

Stand 09.12.2026. Planung für `@schleegleixner/react-statamic-api`, das CMS-Addon `sdd-statamic-core` und die Dashboards Aschaffenburg, Marburg, Remscheid und Frankfurt. Was sich in einer Version geändert hat, steht im [Changelog](changelog.md).

## Stand

| Baustein                      | Veröffentlicht | Live                                 | Offen                          |
| ----------------------------- | -------------- | ------------------------------------ | ------------------------------ |
| Bibliothek                    | 1.14.0         | –                                    | –                              |
| Addon `sdd-statamic-core`     | 1.7.1          | –                                    | –                              |
| Remscheid, Marburg, Frankfurt | `main`         | seit 09.12.2026: 1.14.0, Addon 1.7.1 | Sichtprüfung, Secrets tauschen |
| Aschaffenburg (Arbeitsstand)  | –              | –                                    | folgt mit eigenem Zeitplan     |

**Veröffentlicht am 10.12.2026, in keinem Projekt ausgerollt:** Bibliothek 2.0.0 und Addon 2.0.0 (Quelldaten als JSON, API nur mit Passwort, Versionsabgleich). Beide gehören zusammen, ältere Dashboards lehnt das CMS ab. Lokal getestet mit Marburg. Die Umstellung je App beschreibt `docs/migration-quelldaten-json.md` im Addon.

Bei Remscheid, Marburg und Frankfurt ist die CMS-API seit dem 09.12.2026 geschlossen (`API_PASSWORD` im CMS, `CMS_API_PASSWORD` in der App, je Projekt ein eigener Wert). Das Status-Widget meldet überall „online" und „gesichert". Vor den Systemen steht kein Reverse-Proxy.

**Die Apps sind gleich in:** Bibliothek `^1.14.0` (Aschaffenburg lokal, noch nicht committet), fertige Routen und Flush-CLI aus dem Paket, `createProxy()`, Next 16.4.6, Tailwind 4, TypeScript 6, ESLint 10 (Flat Config, 0 Fehler, 0 Warnungen), Git-Hooks (lint-staged, commitlint), `Dockerfile` (Node 22), `tsconfig.json`, `.nvmrc`.

**Die Apps unterscheiden sich noch in:**

| Stelle            | Aschaffenburg     | Marburg            | Remscheid          | Frankfurt          |
| ----------------- | ----------------- | ------------------ | ------------------ | ------------------ |
| `/api/revalidate` | vorhanden (offen) | –                  | –                  | –                  |
| Icon-Route        | `IconFactory`     | eigene Icon-Quelle | eigene Icon-Quelle | eigene Icon-Quelle |
| `ContentImage`    | Paket             | eigene Kopie       | Paket              | Paket              |

**Betrieb (Server `forge`):**

- Remscheid läuft mit zwei pm2-Instanzen. Login-Limit, Flush-Sperre und das Leeren des Next-Caches gelten je Prozess. Zeigt eine Instanz nach „Dashboard aktualisieren" alten Stand, auf eine Instanz umstellen.
- Bei Remscheid und Frankfurt kopiert der Deploy die `.env` aus dem Site-Ordner ins Release. Änderungen gehören in die Datei im Site-Ordner.
- Marburg und Frankfurt starten mit `next start`, obwohl `output: standalone` gesetzt ist. Next warnt beim Start davor.
- Die nginx-Access-Logs der Sites sind abgeschaltet. Fremde Abnehmer der CMS-API ließen sich vor dem Schließen deshalb nicht ausschließen.

## Bis zum Jahreswechsel

Erledigt am 09.12.2026: Bibliothek 1.14.0 und Addon 1.7.1 veröffentlicht, die drei Apps umgestellt und ausgerollt, die CMS aktualisiert, die APIs geschlossen, Kontrolle über das Status-Widget.

Offen:

1. **Sichtprüfung im Browser** mit Blick in die Konsole, siehe [Prüfliste](#prüfliste-browser).
2. **„Dashboard aktualisieren" testen**, je Projekt einmal aus dem CMS. Seit dem Ausrollen lief noch kein Flush.
3. **Secrets tauschen:** alle Werte aus den `.env`-Dateien, nicht nur `API_SECRET` und `PASSWORD`. Die Lücke S1 war direkt erreichbar, und es gibt keine Access-Logs, die eine Ausnutzung ausschließen.

## Schutz der Schnittstellen

Es gilt:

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

**3.0: Aufräumen** (mit Migrationsleitfaden; ursprünglich als 2.0 geplant, 2.0.0 brachte stattdessen die Quelldaten als JSON)

- Getrennte Einstiegspunkte `/server`, `/client`, `/pwa`. Server-Komponenten lesen den Cache direkt von der Platte statt über `fetch` gegen `/api/cache`; damit entfällt der interne Auth-Header.
- Typisiertes `getConfig()` mit Prüfung beim Start, aufgeräumte Variablennamen (`SSD_API`, `SET_GLOBAL`), alte Namen eine Version lang als Alias.
- Zod-Schemas für CMS-Antworten und Flush-Body. Den versionierten Vertrag mit dem Addon gibt es seit 2.0.0 als Schnittstellen-Stufe (`/api/version`, `api` in der Health-Antwort).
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
