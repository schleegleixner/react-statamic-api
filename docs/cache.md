# Cache neu aufbauen

Der Rebuild läuft über `fetchFromStatamic`, den Flush-Endpunkt oder die CLI. Pro Site wird in einen temporären Ordner geladen; erst wenn alle Schritte erfolgreich waren, ersetzt er den Live-Cache.

## Flush-Endpunkt

`responseFlush` (typisch unter `/api/flush`, siehe [Route-Handler](routing.md#route-handler)) prüft das Secret gegen `API_SECRET`. Es kommt als Header `Authorization: Bearer <secret>`; `?secret=` wird übergangsweise noch angenommen und entfällt in 2.0, weil Secrets in URLs in Logs und Verläufen landen.

```bash
curl -X POST https://dashboard.example/api/flush -H "Authorization: Bearer $API_SECRET"
```

Nach einem erfolgreichen Rebuild leert der Endpunkt den Next-Cache selbst (Tags `cached_data` und `cached_files`, dazu alle Seiten). Eine eigene Revalidate-Route braucht es nicht. Die CLI läuft außerhalb von Next und invalidiert nichts.

Rebuilds derselben Site laufen nacheinander, nie gleichzeitig. Die Sperre gilt innerhalb des Server-Prozesses; ein CLI-Lauf parallel zum Server ist nicht abgedeckt. Der fertige Cache wird über einen atomaren Link-Tausch veröffentlicht, die Site ist dabei durchgehend lesbar.

Der JSON-Body ist optional:

| Feld      | Bedeutung                                                          |
| --------- | ------------------------------------------------------------------ |
| `sites`   | Site-IDs, sonst `SITE_IDS`                                         |
| `base`    | Release, gegen das `changes` erstellt wurde                        |
| `release` | Release, das nach dem Rebuild im Cache steht                       |
| `changes` | Geänderte IDs je Typ: `tiles`, `sources`, `images` (jeweils Liste) |

## CLI

Die CLI liest `.env` im Arbeitsverzeichnis und nimmt Site-IDs als Argumente, sonst `SITE_IDS`. Sie baut immer komplett neu.

```bash
npx react-statamic-flush
npx react-statamic-flush default en
```

## Inkrementelle Updates

Jeder Site-Cache merkt sich sein Release in `release.json`.

**Inkrementell**, wenn `changes` und `base` mitkommen und `release.json` genau `base` enthält. Dann wird der Cache kopiert und nur das Nötige neu geladen:

- Listen, Seiten, Taxonomien, Globals und Navigation: immer
- Kacheln und Dateien: nur wenn geändert oder fehlend
- Was aus den Listen verschwunden ist, wird entfernt.

**Komplett** in allen anderen Fällen: kein `changes`, anderes oder unbekanntes Release, CLI.

Danach wird `release` gespeichert. Kommt kein `release` mit, wird `release.json` entfernt, damit der nächste Flush den Cache nicht für eine bekannte Basis hält.
