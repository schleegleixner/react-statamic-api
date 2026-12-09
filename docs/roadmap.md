# Weiterentwicklung

Konzept für die nächsten Versionen von `@schleegleixner/react-statamic-api`. Grundlage ist ein Review der Bibliothek (Stand 1.13.0) und ihrer Einbindung in `sdd-aschaffenburg-app` und `sdd-marburg-app` vom 04.12.2026. Am 08.12.2026 um `sdd-remscheid-app` und `sdd-frankfurt-app` ergänzt; Zahlen zu gemeinsamen Dateien beziehen sich weiter nur auf Aschaffenburg und Marburg.

## Kurzfassung

1. **Erst härten.** Zwei Route-Handler geben Dateien außerhalb des Caches heraus, darunter die `.env` der App. Das gehört als Patch-Release vor alles andere ([Phase 0](#phase-0-härten-patch-release-sofort)).
2. **Dann die Einbindung verkleinern.** Alle vier Apps enthalten dieselben Einzeiler-Routen und dieselbe Flush-CLI, drei davon denselben Proxy. Das kann die Bibliothek fertig mitliefern, inklusive Validierung und Auth an einer Stelle.
3. **Server und Client trennen.** Ein einziger Einstiegspunkt mischt `fs`, `sharp`, Hooks und Komponenten. Getrennte Einstiegspunkte machen den HTTP-Umweg über `/api/cache` auf dem Server überflüssig.
4. **Mittelfristig: Dashboard-Baukasten.** Die Apps teilen sich 220 Dateipfade, 94 davon sind bytegleich. Der größere Hebel liegt nicht in der API-Schicht, sondern in einem gemeinsamen Kachel- und Layout-Paket samt Projektvorlage.

## Ausgangslage

Die Apps binden die Bibliothek an vier Stellen ein:

| Stelle                                    | Aschaffenburg                        | Marburg                  | Remscheid                       | Frankfurt                |
| ----------------------------------------- | ------------------------------------ | ------------------------ | ------------------------------- | ------------------------ |
| `proxy.ts`                                | `createProxy()`                      | identisch                | eigene Kopie ohne `createProxy` | identisch                |
| Routen (`/api/*`, `/images`, `/download`) | 7 Dateien, je ein `response*`-Aufruf | 6 identisch, Icon anders | 6 identisch, Icon anders        | 6 identisch, Icon anders |
| `/api/revalidate`                         | vorhanden (S8)                       | fehlt                    | vorhanden (S8)                  | fehlt                    |
| `cli/flush.ts`                            | Kopie der Paket-CLI                  | identische Kopie         | identische Kopie                | identische Kopie         |
| `sw.ts`                                   | `setupServiceWorker`                 | identisch                | identisch                       | weicht leicht ab         |
| Paketversion (Lockfile)                   | `^1.13.1` (1.13.1)                   | identisch                | identisch                       | identisch                |
| Toolchain                                 | Tailwind 4, TS 6, Flat Config        | identisch                | identisch                       | identisch                |
| Dockerfile                                | Node 22, BuildKit-Secret             | bytegleich               | bytegleich                      | bytegleich               |

Die Icon-Route gibt es in drei Varianten: Aschaffenburg nutzt die eigene `IconFactory`, Remscheid und Frankfurt mischen `IconMapping` mit `react-adobe-icons-package`, Marburg mit `react-icons-package`. Der Proxy-Matcher ist in allen vier Apps derselbe.

Die Härtung aus 1.13.1 ist seit dem 09.12.2026 in allen vier App-Repos committet, aber weder gepusht noch ausgerollt. Toolchain, Lint-Regeln, Git-Hooks und Dockerfile sind seit dem 09.12.2026 in allen vier Apps gleich, siehe [Toolchain der Apps](#toolchain-der-apps).

Aschaffenburg (Frontend und CMS) ist ein Arbeitsstand in Entwicklung (Branch `feat/unified-topics`). Marburg, Remscheid und Frankfurt sollen auf einem vergleichbaren, sauberen Stand sein. Umstellungen wie 1.14 starten deshalb in Remscheid, nicht in Aschaffenburg.

Dazu kommen rund 120 (Aschaffenburg) bzw. 110 (Marburg) Dateien, die Typen, Hooks und Helfer importieren, vor allem `TileProps`, `TilePayloadType`, `useLiveData`, `getRows`, `getString`.

## Sicherheit

Schweregrad nach Auswirkung auf eine öffentlich erreichbare Installation. „Bestätigt" heißt: gegen einen lokalen Produktions-Build der Aschaffenburg-App (Paket 1.13.0) nachgestellt. Die Live-Systeme wurden nicht getestet. Vor ihnen steht kein Reverse-Proxy (geklärt am 08.12.2026), die Befunde gelten dort also ungefiltert.

| #   | Schwere  | Befund                                                                                                                                                                                                                                                                                                                                                                                                             | Stelle                                                   | Status          |
| --- | -------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | -------------------------------------------------------- | --------------- |
| S1  | kritisch | `responseDownload` setzt den Dateinamen ungeprüft in den Pfad. Mit kodierten Pfadtrennern lässt sich jede Datei lesen, die der Node-Prozess lesen darf, auch die `.env` mit `API_SECRET` und `PASSWORD`. Ohne Anmeldung.                                                                                                                                                                                           | `src/response/responseDownload.ts`                       | bestätigt       |
| S2  | hoch     | `responseContent` prüft `site_id`, `content_type`, `folder` und `id` nicht. Jede `.json`-Datei auf dem Server ist lesbar. Außerdem liefert der Endpunkt Inhalte geschützter Sites (`preview`, `PASSWORD_PROTECTED=true`) ohne Passwort aus: Der Schutz greift nur im Layout, nicht in den Routen.                                                                                                                  | `src/response/responseContent.ts`, `utils/filesystem.ts` | bestätigt       |
| S3  | hoch     | TLS-Prüfung ist abgeschaltet (`rejectUnauthorized: false`), auch für die CMS-Anfragen, die das Secret tragen. Wer im Netzpfad sitzt, kann Secret mitlesen und Inhalte einschleusen. In der lokalen `.env` von Marburg ist zusätzlich `NODE_TLS_REJECT_UNAUTHORIZED` gesetzt (Wert nicht geprüft).                                                                                                                  | `src/utils/api.ts`, `src/lib/cache.ts`                   | Code            |
| S4  | hoch     | `API_SECRET` reist als Query-Parameter, in beide Richtungen: beim Flush-Aufruf und bei jeder CMS-Anfrage. Damit steht es in Access-Logs, im Browserverlauf (die Deploy-Anleitung ruft den Flush im Browser auf) und im eigenen Fehlerlog, weil `fetchJSON` den Endpunkt samt Secret loggt. Dasselbe Secret gilt für beide Richtungen, `GET` ist erlaubt, der Vergleich ist nicht zeitkonstant, CORS steht auf `*`. | `responseFlush.ts`, `lib/cms.ts`, `utils/api.ts`         | Code            |
| S5  | mittel   | `responseLiveData` reicht `route` ungeprüft an das CMS durch. Über `..` und beliebige Query-Strings sind andere CMS-Pfade erreichbar; jede neue Variante erzeugt eine Upstream-Anfrage und eine Cache-Datei. `lifetime` bestimmt der Client. Fehlt der Parameter oder ist er `0`, wird der Eintrag ohne Ablaufdatum geschrieben und nie wieder aktualisiert.                                                       | `responseLiveData.ts`, `lib/cms.ts` (`getAPI`)           | Code            |
| S6  | mittel   | `responseImage` begrenzt `w`, `h` und `q` nicht. Große Werte kosten CPU und RAM, jede Kombination legt eine neue Datei auf der Platte ab. `site_id` geht ungeprüft in den Pfad.                                                                                                                                                                                                                                    | `responseImage.ts`, `getProcessedImageData.ts`           | Code            |
| S7  | mittel   | Passwortschutz: Das Cookie enthält das Klartext-Passwort, `?password=` wird in der URL akzeptiert (Logs, Referrer, Verlauf), es gibt kein Rate-Limit und keinen zeitkonstanten Vergleich.                                                                                                                                                                                                                          | `responseAuth.ts`, `createProxy.ts`, `utils/auth.ts`     | Code            |
| S8  | mittel   | Aschaffenburg und Remscheid: `/api/revalidate` leert den Next-Cache per `GET` ohne Secret. Bestätigt für Aschaffenburg; die Route in Remscheid ist bytegleich.                                                                                                                                                                                                                                                     | Apps: `app/api/revalidate/route.ts`                      | bestätigt       |
| S9  | niedrig  | `responseIcon` schreibt `bg` und `color` unmaskiert ins SVG, das an `sharp` geht.                                                                                                                                                                                                                                                                                                                                  | `responseIcon.ts`                                        | Code            |
| S10 | niedrig  | Der Proxy erlaubt Einbettung überall (`frame-ancestors *`, auch für das Passwortformular), gibt interne Header (`x-site-auth`, `x-site-id`, `x-full-url`) an den Browser zurück und baut `x-full-url` aus dem `Host`-Header. Der CORS-Zweig für `/api` ist toter Code, weil der Matcher der Apps `/api` ausschließt.                                                                                               | `createProxy.ts`                                         | teils bestätigt |
| S11 | niedrig  | Beide Apps rendern CMS-Markdown mit `rehype-raw` und setzen an zwei Stellen `dangerouslySetInnerHTML`. Solange das CMS vertrauenswürdig ist, unkritisch; zusammen mit S3 wird daraus XSS.                                                                                                                                                                                                                          | Apps: `components/Elements/Markdown.tsx` u. a.           | Code            |
| S12 | niedrig  | `productionBrowserSourceMaps: true` in beiden Apps legt den Quelltext offen. Bei der öffentlichen Aschaffenburg-App vertretbar, sollte aber eine bewusste Entscheidung sein.                                                                                                                                                                                                                                       | Apps: `next.config.js`                                   | Code            |

Geprüft und ohne Befund: Der Header `x-site-auth` lässt sich nicht von außen fälschen, das Passwortformular bleibt stehen.

### Gegenmaßnahmen

Eine gemeinsame Ursache trägt S1, S2 und S6: Pfade entstehen durch `join('/')` aus Request-Parametern. Die Lösung gehört deshalb in `utils/filesystem.ts`, nicht in jeden Handler einzeln.

- **Pfad-Wächter:** eine Funktion `resolveCachePath(...)`, die jeden Bestandteil gegen ein Muster prüft (`^[\w.-]+$`, kein `..`), den Pfad auflöst und sicherstellt, dass er im Cache-Verzeichnis liegt. Alle Lesezugriffe laufen darüber.
- **Allowlists:** `site_id` nur aus `SITE_IDS` plus `preview`; `content_type` aus einer festen Liste; Downloads nur für Dateien, die in der `sources`-Collection stehen; Bildbreiten nur aus den Stufen von `ContentImage`.
- **Auth in den Routen:** Die Handler prüfen das Cookie selbst, sobald die angefragte Site geschützt ist. Der Proxy bleibt für die Seiten zuständig. **Abhängigkeit:** Server-Komponenten lesen den Cache heute per `fetch` gegen `/api/cache`, ohne Cookie. Mit Auth in der Route bricht das Server-Rendering geschützter Sites. Voraussetzung ist deshalb der direkte Dateizugriff auf dem Server (Phase 2) oder übergangsweise ein interner Header, den nur der Server setzen kann.
- **Secrets:** `Authorization: Bearer` statt Query-Parameter, Flush nur per `POST`, Vergleich mit `crypto.timingSafeEqual`, getrennte Secrets für „CMS ruft App" und „App ruft CMS", Secrets aus Logs entfernen. Für eine Übergangszeit akzeptiert die App beide Formen. Stand in `sdd-statamic-core` (1.6.5):
  - **App ruft CMS:** Das Addon wertet `?secret=` gar nicht aus. Die Bibliothek schickt `API_SECRET` also bei jeder CMS-Anfrage ohne Nutzen mit. Das Addon schützt seine API über ein eigenes, optionales `API_PASSWORD` (Header `X-API-Password`, zeitkonstanter Vergleich). Die Bibliothek sendet dieses Passwort bisher nicht; ist es im CMS gesetzt, scheitert der Flush. Lösung ohne Addon-Änderung: `?secret=` streichen, `X-API-Password` aus einer neuen Variable `CMS_API_PASSWORD` senden. Damit sind die Secrets getrennt.
  - **CMS ruft App:** Das Addon ruft den Flush bereits per `POST` auf, hängt das Secret aber als `?secret=` an (`FrontendApi::getEndpoint`). Hier braucht es eine kleine Addon-Änderung auf `Authorization: Bearer`.
- **TLS:** Prüfung standardmäßig an. Für lokale Entwicklung ein ausdrücklicher Schalter (`CMS_INSECURE_TLS=true`), der beim Start warnt. Vor der Umstellung die Zertifikate aller vier CMS-Installationen prüfen, sonst scheitert dort der Flush.
- **Live-Daten:** Routen und Lebensdauer serverseitig registrieren (`liveData: { weather: { route, lifetime } }`). Der Client nennt nur noch den Schlüssel.
- **Passwortschutz:** signiertes Token (HMAC über Ablaufzeit) statt Passwort im Cookie, Login nur per `POST`, einfaches Rate-Limit pro IP.
- **Icons:** `bg` und `color` nur als Hex-Wert zulassen.
- **Nach dem Patch:** `API_SECRET` und `PASSWORD` beider Installationen neu vergeben. Ob S1 ausgenutzt wurde, lässt sich nur in den Access-Logs der Server nachsehen (Anfragen an `/download/` mit `%2F` oder `..`).

## Vereinheitlichen und optimieren

### Bibliothek

**Fehler, die beim Review aufgefallen sind**

- `downloadFile` gibt bei Erfolg `undefined`, bei Fehler `false` zurück; der Aufrufer prüft `r !== null`. Fehlgeschlagene Downloads zählen damit als Erfolg, der Flush meldet „success" und schreibt das Release (`lib/cms.ts`).
- `ContentImage` hängt `site_id` an `src`, aber nicht an die `srcSet`-Einträge. Bei mehreren Sites laden die responsiven Varianten aus `default`.
- `responseDownload` liest immer aus der Default-Site.
- `readApiCache` wartet nicht auf `readCache`; der Fallback auf `data` wird nie erreicht. Die Funktion ist seit `readApiCacheFile` vermutlich überflüssig. Entfernt: Sie war nie exportiert und wurde nirgends aufgerufen.
- Zwei gleichzeitige Flushes derselben Site teilen sich `temp-<site>`. Es fehlt eine Sperre.
- `moveTemporaryFolder` kopiert, löscht den alten Link und legt ihn neu an. Dazwischen existiert die Site kurz nicht. Besser: neuen Link daneben anlegen und per `rename` atomar tauschen.

**Architektur**

- **Fertige Routen statt Einzeiler.** Re-Exporte je Route (`export { GET } from '…/routes/cache'`), für Bilder und Icons eine kleine Factory, die `sharp` und die Icon-Map der App entgegennimmt. Validierung, Auth und Header sitzen dann an einer Stelle, und ein Sicherheits-Fix erreicht jede App per Update. Eine einzelne Catch-all-Route (`createStatamicRoutes`) passt nicht: Die Routen liegen unter `/api`, `/images` und `/download`, ein gemeinsamer Einstieg würde die URLs ändern. Die `response*`-Funktionen bleiben bestehen.
- **Einstiegspunkte trennen:** `/server` (Cache, CMS, Routen, mit `server-only`), `/client` (Hooks, Komponenten), `/pwa`, dazu Typen und reine Helfer im Hauptpfad. Der Eintrag `"browser": { "fs": false }` in der `package.json` entfällt.
- **Kein HTTP-Umweg auf dem Server.** Server-Komponenten lesen den Cache heute über `fetch(NEXT_PUBLIC_URL/api/cache)`, obwohl derselbe Prozess die Dateien hat. In Aschaffenburg sind das pro Seitenaufruf mehrere Anfragen, `tiles.populated` allein wiegt 202 KB. `getAPI` liest bereits direkt von der Platte, die Begründung steht im Kommentar zu `readApiCacheFile`. Dasselbe für Inhalte, plus React `cache()`, damit Layout und Seite dieselbe Collection nur einmal laden.
- **Flush invalidiert selbst.** Die Bibliothek setzt die Tags `cached_data` und `cached_files`, räumt sie aber nie ab. Aschaffenburg und Remscheid behelfen sich mit einer eigenen Route (S8), Marburg und Frankfurt haben keine. `responseFlush` sollte `revalidateTag` nach erfolgreichem Rebuild selbst aufrufen. Der Aufruf gehört in den Handler, nicht in `fetchFromStatamic`: Die CLI läuft außerhalb von Next.
- **Bilder:** WebP/AVIF nach `Accept` statt immer JPEG (Transparenz geht heute verloren), Metadaten nicht bei jedem Treffer neu parsen, `X-Cache` korrekt setzen. Die URL braucht einen Versionsanteil: Heute gilt `immutable` für ein Jahr auf einen Namen, ein ersetztes Bild gleichen Namens bleibt im Browser und im Service Worker (30 Tage, `CacheFirst`) alt. Abgeleitete Bilder liegen im Versionsordner und gehen bei jedem vollen Flush verloren; besser ein eigener Ordner, nach Inhalts-Hash benannt.
- **Übersetzungen:** `TranslationContext` ist kein Context, sondern setzt in `useEffect` eine Modulvariable. Beim Server-Rendering und beim ersten Client-Render fehlen die Texte. Ein echter Context plus Server-Getter löst das.
- **Konfiguration:** ein typisiertes `getConfig()`, das beim Start prüft, statt `process.env` an zwanzig Stellen. Dabei Namen aufräumen: `SSD_API` (vermutlich Dreher aus „SDD"), `SET_GLOBAL` neben `SET_COLLECTIONS`. Alte Namen bleiben eine Version lang als Alias.
- **Typen und Vertrag:** CMS-Antworten sind durchgehend `any`. Zod-Schemas für Collections, Kacheln und den Flush-Body geben Typen und Laufzeitprüfung zugleich. Der API-Vertrag mit `sdd-statamic-core` bekommt eine Versionsnummer, die der Flush mitschickt.
- **Fest verdrahtetes lösen:** deutsche Texte und Tailwind-Klassen der App (`bg-primary`, `bg-secondary`) in `PasswordForm`, BrightSky-Host im Service Worker, Präfix `sdd_api_cache_`.
- **API-Fläche:** `useApi` nutzt keine der vier Apps mehr (`useLiveData` ersetzt es). Ebenfalls ungenutzt: `getValue(s)`, `getDataPoint(s)`, `getSetting(s)`, `castValue`, `axisMinimum`, `getFullTimeline`, `calculateTrendline`, `getTileTitle`. Als `@deprecated` markieren, in 2.0 entfernen.

**Qualität**

- Es gibt keine Tests und keine CI. Einstieg mit Vitest für die reinen Funktionen (`sanitizeNumber`, CSV-Import, `sources`, `incremental`, der neue Pfad-Wächter), danach Handler-Tests gegen einen Cache-Ordner im Temp-Verzeichnis.
- **Stand 08.12.2026:** Vitest ist eingerichtet. Abgedeckt sind die Pfad-Wächter, `sanitize`, der CSV-Import, `incremental` sowie die Validierung in `responseDownload`, `responseContent`, `responseLiveData` und `responseImage`. Offen: `sources`, `responseIcon`, `responseFlush`, der Flush-Ablauf in `lib/cms.ts`.
- GitHub Actions: Lint, Typecheck, Tests und Build bei jedem Push (eingerichtet, noch nicht auf GitHub gelaufen); offen ist das Veröffentlichen per Tag statt von Hand. Ein `CHANGELOG.md` ersetzt die Einmal-Abschnitte in den Deploy-Anleitungen der Apps.

### Apps

- **Lokale Kopien entfernen:** `cli/flush.ts` gibt es als `react-statamic-flush` im Paket; die Kopie ist in allen vier Apps identisch. Marburg hält eine eigene `ContentImage`, die der Paket-Version bis auf einen Parameter gleicht.
- **Remscheid-Proxy:** `proxy.ts` ist eine ältere Kopie der Proxy-Logik statt `createProxy()`. Sie setzt `x-site-auth` nicht (das Layout prüft das Cookie selbst) und enthält einen vergessenen Debug-Log, der bei jeder Anfrage schreibt. Auf `createProxy()` umstellen, Layout angleichen.
- **Versionen angleichen:** erledigt am 09.12.2026, siehe [Toolchain der Apps](#toolchain-der-apps).
- **Skripte und `.env.example` vereinheitlichen:** `flush` heißt in Aschaffenburg „CMS holen", in Marburg und Remscheid „Ordner löschen", Frankfurt hat kein Flush-Skript. Die `SET_*`-Variablen stehen nur in der Vorlage von Aschaffenburg vollständig, Remscheid kennt `SET_GLOBAL`, Marburg und Frankfurt keine davon.
- **Proxy-Matcher:** Alle vier Apps nutzen denselben Matcher, aber einen anderen als `docs/routing.md` zeigt. Exportieren lässt er sich nicht: Next wertet `config.matcher` statisch aus und ignoriert importierte Werte. Stattdessen die Dokumentation auf den tatsächlichen Matcher bringen.
- **Gemeinsame UI:** 220 gemeinsame Pfade in `components`, `hooks`, `utils`, `types`, `mapping`; 94 identisch, 126 auseinandergelaufen. Das ist der eigentliche Pflegeaufwand, siehe [Phase 3](#phase-3-dashboard-baukasten).

### Toolchain der Apps

Stand 09.12.2026, in allen vier Apps committet (Aschaffenburg auf `feat/unified-topics`, die anderen auf `develop`), nicht gepusht.

- **Gleiche Dateien:** `eslint.config.mjs`, `.lintstagedrc.js`, `commitlint.config.js`, `tsconfig.json`, `.nvmrc` (Node 22), `Dockerfile`, `.dockerignore`, `.husky/pre-commit` und `.husky/commit-msg` sind bytegleich.
- **Gleiche Versionen:** Next 16.4.6, ESLint 10 mit `eslint-config-next` 16.4.6, TypeScript 6.0.3, Tailwind 4.3.5. Skripte `lint`, `typecheck` und `build` (Webpack) sowie `engines` (Node ≥ 20.9) sind gleich.
- **Lint:** In allen vier Apps 0 Fehler und 0 Warnungen, ohne `eslint-disable`. Die Funde der React-Compiler-Regeln (`react-hooks` v7) sind nach dem Muster aus Aschaffenburg behoben: abgeleiteter State statt Effekt, Komponenten auf Modulebene, `useIsClient` statt Mounted-Flag. Typecheck und Build laufen durch, die Hauptseiten liefern im Produktions-Build 200 ohne Serverfehler.
- **Git-Hooks:** `pre-commit` führt lint-staged aus (`eslint --fix` auf geänderte Dateien), `commit-msg` prüft Conventional Commits. Vorher waren sie in Remscheid, Marburg und Frankfurt nicht vorhanden und in Aschaffenburg auskommentiert.
- **Dockerfile:** dreistufig auf `node:22-alpine`, Standalone-Ausgabe, eigener Nutzer, Cache als Volume. Die `.npmrc` für das private Paket kommt als BuildKit-Secret (`docker build --secret id=npmrc,src=.npmrc …`) und landet nicht im Image. **Ungetestet:** Lokal ist kein Docker installiert. Live wird weiter per systemd mit `npm ci && npm run build` ausgerollt.

**Offen: Sichtprüfung im Browser.** Der Refactor ändert in einigen Kacheln das Verhalten beim ersten Rendern. Zu prüfen, jeweils mit Blick in die Browser-Konsole:

- SDG-Ziel- und Dimensionsfilter (Marburg, Frankfurt): Links erscheinen sofort ohne Spinner; Auswahl, Aktiv-Zustand, Hydration-Warnungen.
- Kacheln mit Zahl- oder Jahresanimation: Fahrgäste, Hitzebelastung (Startwert der Zählanimation), Klimaentwicklung (Jahresschleife), Stadtradeln-Vergleich (Wechsel, Fortschrittskreis).
- Diagramm-Legenden: Sichtbarkeit beim Wechsel der Datenquelle.
- Marburg: `ContentImage` mit und ohne Maße, `ToggleGroup` auf schmalen Bildschirmen, Sonnenzeiten, Antriebsarten („Alle Jahre“).
- Remscheid: Menü im Header (Startseite offen, Unterseiten zu).
- Luftqualität: Bei leerer Messreihe steht jetzt „unbekannt“ statt des letzten Werts.

## Richtung

Die Bibliothek ist laut README „kein allgemeiner Statamic-Client", sondern die Datenschicht der Smart-Data-Dashboards. Diese Linie lohnt sich zu schärfen statt aufzuweichen: Ziel ist, dass ein neues Stadt-Dashboard aus Vorlage, Konfiguration und stadtspezifischen Kacheln besteht und Sicherheits- wie Funktionsupdates per `npm update` bekommt.

### Phase 0: Härten (Patch-Release, sofort)

S1, S2, S5 (Validierung), S6, S9 und der `downloadFile`-Fehler. Keine API-Änderung, die Apps aktualisieren nur die Version. Danach Secrets tauschen, `/api/revalidate` in Aschaffenburg und Remscheid absichern oder entfernen.

**Stand 09.12.2026: 1.13.1 ist veröffentlicht und in allen vier Apps committet (`^1.13.1`), aber noch nicht gepusht und nicht ausgerollt.** Weil kein Reverse-Proxy vor den Live-Systemen steht, war S1 dort direkt erreichbar. Deshalb: zeitnah ausrollen, danach `API_SECRET` und `PASSWORD` tauschen und die Access-Logs auf Anfragen an `/download/` mit `%2F` oder `..` prüfen.

| Befund | Umsetzung                                                                                                                                                                                                                                                                                                                |
| ------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| S1     | `responseDownload` nimmt nur einfache Dateinamen an und prüft, dass der Pfad im Ordner `source` bleibt.                                                                                                                                                                                                                  |
| S2     | `responseContent` lässt nur bekannte Inhaltstypen, einfache Namen und keine internen Ordner (`versions`, `logs`, `temp-*`) zu. **Offen:** Auth für geschützte Sites (Phase 1).                                                                                                                                           |
| S5     | `responseLiveData` akzeptiert nur Pfade aus einfachen Segmenten mit optionalem Query-String (max. 200 Zeichen). Die Lebensdauer ist auf 7 Tage begrenzt; ohne gültigen Wert gilt der Standard von 6 Stunden. **Offen:** Query-Varianten erzeugen weiter je eine Cache-Datei, das löst erst die Registrierung in Phase 1. |
| S6     | `responseImage` begrenzt Breite und Höhe auf 4096 px und die Qualität auf 1–100. Pro Bild werden höchstens 64 Größen gespeichert. **Offen:** Rate-Limit gegen Rechenlast.                                                                                                                                                |
| S9     | `responseIcon` nimmt nur Hex-Werte und Farbnamen an.                                                                                                                                                                                                                                                                     |
| Flush  | Fehlgeschlagene Datei-Downloads lassen den Rebuild jetzt scheitern; der Live-Cache bleibt dann unverändert.                                                                                                                                                                                                              |

Die Prüfungen liegen in `utils/filesystem.ts` (`isSafeSegment`, `isSafeSiteId`, `isInsideCache`).

### Phase 1: Einbindung verkleinern (1.14)

Ohne API-Bruch, Aufwand geschätzt (S = Stunden, M = ein bis zwei Tage). ✅ = umgesetzt, getestet und auf dem Branch `feat/v1.14` als Version 1.14.0 committet, noch nicht gemergt und nicht veröffentlicht (Stand 09.12.2026):

| Punkt                                                                                                                              | Aufwand |
| ---------------------------------------------------------------------------------------------------------------------------------- | ------- |
| ✅ Fertige Routen als Re-Exporte und Factory                                                                                       | S–M     |
| ✅ Flush invalidiert selbst (`revalidateTag` in `responseFlush`), erledigt S8                                                      | S       |
| ✅ Flush-Sperre pro Site, Symlink atomar tauschen                                                                                  | S       |
| ✅ `ContentImage`: `site_id` im `srcSet`                                                                                           | S       |
| ✅ `readApiCache` entfernen oder reparieren                                                                                        | S       |
| ✅ Ungenutzte Exporte als `@deprecated` markieren                                                                                  | S       |
| ✅ Secret eingehend: `Authorization: Bearer` zusätzlich annehmen, zeitkonstanter Vergleich, Secret aus Logs                        | S       |
| ✅ Secret ausgehend: `?secret=` streichen, `X-API-Password` aus `CMS_API_PASSWORD` senden                                          | S       |
| ✅ Signiertes Cookie (HMAC, Ablaufzeit), Login nur per `POST`, `?password=` entfällt                                               | M       |
| ✅ Auth in `responseContent`, `responseImage`, `responseDownload` für geschützte Sites, mit internem Header für Server-Komponenten | M       |
| ✅ TLS-Schalter `CMS_INSECURE_TLS`, Prüfung als Standard                                                                           | S       |
| ✅ Vitest für Pfad-Wächter und reine Funktionen, Action für Lint, Typecheck, Tests                                                 | M       |
| ✅ `docs/routing.md`: Matcher und neue Routen                                                                                      | S       |

Apps (Reihenfolge: Remscheid, dann Frankfurt und Marburg, Aschaffenburg mit seinem Arbeitsstand): Route-Dateien auf die Re-Exporte umstellen ([Routing](routing.md#fertige-routen)), `cli/flush.ts` und `/api/revalidate` entfernen, Marburg-`ContentImage` durch die Paket-Version ersetzen, Remscheid auf `createProxy()` umstellen. Die Dockerfiles stehen bereits auf Node 22.

Parallel in `sdd-statamic-core` (eigenes Release): Flush-Secret als `Authorization: Bearer` senden. Umgesetzt im Branch `feat/flush-secret-header` des Addons, noch nicht veröffentlicht. Für Frontends vor 1.14 gibt es dort den Schalter `SMART_DATA_DASHBOARD_FLUSH_SECRET_IN_QUERY=true`. Reihenfolge beim Ausrollen: erst die Apps auf 1.14 (nehmen beide Formen an), dann das Addon. `API_PASSWORD` im CMS erst setzen, wenn die jeweilige App 1.14 hat und `CMS_API_PASSWORD` kennt.

Hinweise zu den drei Sicherheitspunkten:

- **Passwortschutz:** Er soll Inhalte tatsächlich vor Zugriff schützen (geklärt am 08.12.2026). Deshalb gehören signiertes Cookie und Auth in den Routen in 1.14, nicht erst in 2.0. Der interne Header ist eine Brücke bis zum direkten Dateizugriff in Phase 2, siehe [Gegenmaßnahmen](#gegenmaßnahmen). Die Umstellung meldet alle angemeldeten Personen einmal ab. Das Login hat ein einfaches Limit für Fehlversuche (pro Prozess).
- **`?password=` bleibt vorerst:** `sdd-statamic-core` meldet Redakteure über die Frontend-Weiterleitung mit `?password=` an (`RedirectController`). Der Proxy tauscht den Parameter weiter sofort gegen das Cookie. Entfernen lässt er sich erst, wenn das Addon stattdessen einen kurzlebigen signierten Link schickt; das gehört zum Addon-Release.
- **Download-Auth braucht die fertige Route:** `responseDownload` bekam bisher keinen Request. Apps mit eigener Route-Datei bleiben dort offen, bis sie auf `routes/download` umstellen.
- **TLS:** Die Zertifikate gelten als in Ordnung, sind aber nicht nachgeprüft. Vor dem Release je Installation einmal gegen den CMS-Host testen. Das Addon prüft in der Gegenrichtung bereits standardmäßig (`SMART_DATA_DASHBOARD_HTTP_VERIFY`).
- **Umfang:** 1.14 enthält alle Punkte in einem Release (entschieden am 08.12.2026). Es wird nicht in 1.14 und 1.15 geteilt.
- **Verhaltensänderungen in 1.14:** CMS-Anfragen prüfen Zertifikate. Die Dateidownloads beim Flush und der Zugriff auf `/api/cache` taten das schon vorher, der Schalter betrifft nur die JSON-Anfragen an das CMS. Der Rückgabewert von `moveTemporaryFolder` wird ausgewertet: Scheitert das Veröffentlichen, meldet der Flush einen Fehler statt Erfolg.

Nicht Teil von 1.14, aber unabhängig davon erledigt: Tailwind 4, ESLint Flat Config und TypeScript 6 in Marburg und Frankfurt sowie die einheitliche Toolchain aller vier Apps (Stand 09.12.2026, siehe [Toolchain der Apps](#toolchain-der-apps)). Marburg hat dabei die Fokus-Stile von Remscheid bekommen. Offen ist die Sichtprüfung im Browser.

### Phase 2: Aufräumen (2.0)

Getrennte Einstiegspunkte, direkter Dateizugriff auf dem Server, `getConfig()` mit neuen Variablennamen, Zod-Vertrag, veraltete Exporte entfernen, Query-Secret abschalten. Ein Migrationsleitfaden in `docs/` gehört dazu.

### Phase 3: Dashboard-Baukasten

- Paket für gemeinsame UI (Arbeitstitel `@schleegleixner/sdd-ui`): Standard-Kacheln, Basis-Kachel, Chart-Hülle, Layout-Teile, Theming über CSS-Variablen. Start mit den 94 identischen Dateien, dann die auseinandergelaufenen Kacheln einzeln zusammenführen.
- Projektvorlage mit Proxy, Routen, PWA, Dockerfile, ESLint- und TypeScript-Konfiguration. Vorlage ist `sdd-remscheid-app` (entschieden am 08.12.2026). Vorher dort aufräumen: `proxy.ts` auf `createProxy()` umstellen und den Debug-Log entfernen, `/api/revalidate` entfernen. Dockerfile (Node 22), Versionsbereich der Bibliothek und Toolchain sind erledigt (09.12.2026).
- Voraussetzung: Monorepo oder zumindest gemeinsame Konfigurationspakete, sonst laufen die Stände wieder auseinander. Die Toolchain-Dateien sind heute bytegleich kopiert; ein gemeinsames Konfigurationspaket wäre der erste Schritt dorthin.

### Ideen für danach

Nicht priorisiert, zur Diskussion:

- **Vorschau über Draft Mode:** signierter Link aus dem CMS statt eigener Site `preview` mit Sammelpasswort.
- **Statisches Rendering:** Heute ist jede Seite dynamisch, weil das Layout `headers()` liest. Mit Site-ID aus dem Pfad und Invalidierung beim Flush könnten Seiten vorgerendert werden.
- **Adapter für Live-Daten:** BrightSky, DWD und Zählstellen als registrierte Quellen mit einheitlichem Caching, statt je App eigener Hooks.
- **Betrieb:** `/api/health` mit Release-ID und Zeitpunkt des letzten Flushs, strukturierte Logs, Flush-Ergebnis als Rückmeldung im CMS.
- **Offene Daten:** Kacheldaten als CSV/JSON-Schnittstelle, falls Kommunen das nachfragen.

## Geklärt am 08.12.2026

| Frage                                                | Antwort                      | Folge                                                                                                                                                                                                       |
| ---------------------------------------------------- | ---------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Reverse-Proxy vor den Live-Systemen?                 | Nein                         | S1 war direkt erreichbar; 1.13.1 zeitnah ausrollen, Secrets tauschen, Logs prüfen                                                                                                                           |
| Passwortschutz: vertraulich oder nur gegen Versehen? | Soll vor Zugriff schützen    | Signiertes Cookie und Auth in den Routen kommen in 1.14                                                                                                                                                     |
| Kann das CMS-Addon auf Header-Auth umstellen?        | Ja, Release parallel möglich | Bearer für den Flush im Addon; die Gegenrichtung braucht keine Addon-Änderung                                                                                                                               |
| Vorlage für Phase 3?                                 | Remscheid                    | Remscheid zuerst aufräumen                                                                                                                                                                                  |
| Ist dieses Repository privat?                        | Ja                           | Die Sicherheitstabelle kann eingecheckt werden                                                                                                                                                              |
| Gültige Zertifikate auf allen CMS?                   | Vermutlich ja                | Vor dem TLS-Standard je Installation nachprüfen                                                                                                                                                             |
| Access-Logs der Live-Systeme?                        | Nein                         | Ob S1 ausgenutzt wurde, lässt sich nicht feststellen. Alle Werte aus den `.env`-Dateien gelten als offengelegt und werden getauscht, nicht nur `API_SECRET` und `PASSWORD`. Künftig Access-Logs aufbewahren |
| `API_PASSWORD` im CMS gesetzt?                       | Nein, nirgends               | Die CMS-APIs sind offen lesbar. Nach dem Ausrollen von 1.14 je Installation `API_PASSWORD` (CMS) und `CMS_API_PASSWORD` (App) setzen                                                                        |
| 1.14 teilen?                                         | Nein, ein Release            | Cookie, Auth in den Routen und fertige Routen kommen in 1.14                                                                                                                                                |
| Weitere Städte?                                      | Ja, Zeitraum offen           | Phase 3 hat keinen Termindruck und folgt nach 2.0                                                                                                                                                           |

## Offene Fragen

1. Wer tauscht die Secrets auf den vier Live-Systemen, und wann? Das hängt am Ausrollen von 1.13.1.
2. Sollen Access-Logs auf den Servern eingeschaltet werden, und wie lange werden sie aufbewahrt?
3. Soll künftig per Docker ausgerollt werden? Dann das Image einmal bauen und auf einem Testsystem starten, bevor es live geht.
4. Neben den vier Apps liegt `sdd-nuernberg-app` (Bibliothek `^1.12.0`, letzter Commit 02.09.2026). Ist sie live, und gehört sie in diese Planung? Falls ja, braucht auch sie 1.13.1.
