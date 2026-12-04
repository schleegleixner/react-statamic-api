# Konfiguration

Alle Einstellungen kommen aus Umgebungsvariablen des Dashboard-Projekts. Die [Flush-CLI](cache.md#cli) liest zusätzlich `.env` im Arbeitsverzeichnis.

| Variable                          | Rolle                                                                          |
| --------------------------------- | ------------------------------------------------------------------------------ |
| `SSD_API`                         | Basis-URL der Statamic-API                                                     |
| `API_SECRET`                      | Secret für API-Aufrufe und den Flush-Endpunkt                                  |
| `SITE_IDS`                        | Kommagetrennte Site-IDs                                                        |
| `DEFAULT_SITE_ID`                 | Site ohne Präfix in der URL                                                    |
| `NEXT_PUBLIC_URL`                 | Öffentliche Basis-URL des Dashboards (Cache-Endpunkt)                          |
| `SET_COLLECTIONS`                 | Collections beim Rebuild. Default: `pages,sources,images,tiles`                |
| `SET_TAXONOMIES`                  | Taxonomien beim Rebuild. Default: `icons,action_fields,sdg_targets`            |
| `SET_GLOBAL`                      | Global-Handles. Fehlt die Variable, werden die Handles über `/globals` geladen |
| `PASSWORD` / `PASSWORD_PROTECTED` | Passwortschutz (`preview` ist immer geschützt)                                 |
| `NEXT_PUBLIC_API_TIMEOUT`         | Timeout für CMS-Requests in ms (Default 5000)                                  |
| `NEXT_PUBLIC_FATHOM_ID`           | Fathom-Site-ID, falls `FathomAnalytics` genutzt wird                           |
