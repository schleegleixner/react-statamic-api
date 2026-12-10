# Änderungen

## 2.0.0

Das CMS wertet die Quelldateien aus, die Bibliothek übernimmt die Zeilen als JSON. Verlangt `sdd-statamic-core` ab 2.0.0. Die Umstellung eines Dashboards beschreibt die Migrationsanleitung im Addon (`docs/migration-quelldaten-json.md`).

### Neu

- **Zeilen vom CMS:** Der Flush lädt je Quelle die Zeilen von `data_url` (`/api/source-data/{file_name}`) und setzt sie unverändert als `content`. Neu geladen wird, wenn die Quelle als geändert gemeldet ist oder ihr `data_hash` vom Cache abweicht.
- **`downloadable`:** Jede Quelle und jede Datenquelle einer Kachel trägt die Markierung des CMS, ob die Datei heruntergeladen werden darf.
- **Dateien nur bei Freigabe:** Der Flush legt eine Quelldatei nur in den Cache, wenn sie `downloadable` ist, und entfernt Dateien, deren Freigabe entfallen ist. `/download` liefert damit nur noch freigegebene Dateien.
- **Versionsabgleich:** Vor jedem Flush fragt die Bibliothek `/api/version` ab. Passt die Schnittstellen-Stufe des CMS nicht, bricht der Flush mit einer Meldung ab, der bestehende Cache bleibt. Die Health-Route meldet die eigene Stufe als `api`.
- Typ `SourceRowType` für eine Zeile, wie das CMS sie liefert.

### Geändert

- Schlüssel in `content`, `columns` und `table_rows[].key` entsprechen den Spaltennamen der Datei. Umlaute und Sonderzeichen werden nicht mehr durch `?` ersetzt.
- Zahlen, Index und leere Zellen kommen so an, wie das CMS sie auswertet. Die Regeln stehen im Addon unter `docs/datenquellen.md`.
- `content`, `timeline` und `entry_count` setzt der Flush nur noch an Einträgen der Collection `sources`.

### Entfernt

- `readCSV`, `readJSON`, `normalizeHeaders`, `filterValidEntries`, `getDataFile`, `findDataFile` und `sanitizeString`.
- Abhängigkeit `papaparse`.
- Lokale Datendateien im Cache-Ordner `data` als Ersatz für eine Quelle.

### Beim Update beachten

1. **Zusammen mit dem CMS:** `sdd-statamic-core` 2.0.0 muss laufen, sonst scheitert der Flush. Umgekehrt löst das CMS ab 2.0.0 für Dashboards mit Bibliothek 1.x keinen Flush mehr aus und gibt Quelldateien nur noch mit Download-Freigabe heraus. Beide Seiten direkt nacheinander aktualisieren.
2. **Kacheln prüfen:** `php artisan sdd:sources-compare` im CMS listet je Quelle, welche Schlüssel und Werte sich ändern. Schlüssel mit `?` im Code der App ersetzen.
3. **Aufräumen:** `papaparse` und `csv-loader` aus der App entfernen.

## 1.14.0

Sicherheits- und Aufräum-Release. Die Schnittstelle bleibt kompatibel; was sich im Verhalten ändert, steht unter [Beim Update beachten](#beim-update-beachten).

### Neu

- **Fertige Routen:** Route-Dateien bestehen aus einem Re-Export (`routes/cache`, `data`, `flush`, `auth`, `download`, `image`) bzw. `createIconRoute` für Icons. Siehe [Routing](routing.md#fertige-routen).
- **Flush invalidiert selbst:** Nach einem erfolgreichen Rebuild leert `responseFlush` den Next-Cache. Eine eigene Revalidate-Route ist überflüssig.
- **Flush-Secret als Header:** `Authorization: Bearer <API_SECRET>`. `?secret=` wird übergangsweise noch angenommen.
- **`CMS_API_PASSWORD`:** geht als `X-API-Password` an das CMS, passend zu `API_PASSWORD` in `sdd-statamic-core`.
- **`CMS_INSECURE_TLS`:** schaltet die Zertifikatsprüfung für lokale Setups ab.
- **Passwortschutz in den Routen:** `/api/cache`, `/images`, `/download` und `/api/data` verlangen bei geschützten Sites das Login-Cookie. Siehe [Passwortschutz](routing.md#passwortschutz).
- **Login-Limit:** `/api/auth` antwortet nach 10 Fehlversuchen pro Minute und Adresse mit 429.
- **Health-Route:** `routes/health` liefert Version, Release und Flush-Zeit je Site sowie den Stand der Schutzmechanismen, nur mit dem Flush-Secret. Siehe [Routing](routing.md#health).
- **Tests und CI:** Vitest, GitHub Action für Lint, Typecheck, Tests und Build.

### Geändert

- Das Cookie `site_auth` enthält ein signiertes Token mit Ablaufzeit statt des Passworts.
- `API_SECRET` wird nicht mehr an das CMS gesendet.
- CMS-Anfragen prüfen TLS-Zertifikate.
- Rebuilds derselben Site laufen nacheinander. Der neue Cache wird über einen atomaren Link-Tausch veröffentlicht.
- `fetchJSON` loggt nur noch die Fehlermeldung, Secrets werden maskiert.

### Behoben

- `ContentImage` lädt die responsiven Varianten aus der aktiven Site statt aus `default`.
- Scheitert das Veröffentlichen des neuen Caches, meldet der Flush einen Fehler statt Erfolg.

### Veraltet, entfällt in 2.0

- `useApi` (Ersatz: `useLiveData`)
- `getValue`, `getValues`, `getDataPoint`, `getDatapoints`, `getSetting`, `getSettings`, `castValue`, `axisMinimum`, `getFullTimeline`, `calculateTrendline`, `getTileTitle`
- `GET` auf der Flush-Route und `?secret=`
- Option `password` von `createProxy` (wird bereits ignoriert)

### Beim Update beachten

1. **Bestehende Logins enden einmal.** Das alte Cookie mit dem Klartext-Passwort gilt nicht mehr.
2. **TLS:** Hat das CMS kein gültiges Zertifikat, scheitert der Flush. Lokal hilft `CMS_INSECURE_TLS=true`.
3. **Download-Route umstellen:** Der Passwortschutz für Downloads greift nur mit `routes/download` oder wenn die eigene Route den Request an `responseDownload` übergibt.
4. **`/api/revalidate` entfernen**, falls vorhanden. Die Route leert den Cache ohne Secret.
5. **`cli/flush.ts` entfernen**, stattdessen `npx react-statamic-flush`.
6. **Flush im Browser aufrufen** (`/api/flush?secret=…`) funktioniert noch, legt das Secret aber in Logs und Verlauf ab. Besser: `curl -X POST … -H "Authorization: Bearer …"` oder „Aktualisieren" im CMS.
7. **Reihenfolge mit dem CMS:** erst die Dashboards auf 1.14, dann `sdd-statamic-core` mit Bearer-Header. `API_PASSWORD` im CMS erst setzen, wenn das Dashboard `CMS_API_PASSWORD` kennt.
8. **Lokal eingebundenes Paket:** Nach einem Wechsel der Paketdateien bei gleicher Versionsnummer `.next` löschen, sonst baut Next mit dem alten Stand.

## 1.13.1

- Route-Handler prüfen Request-Parameter: `responseDownload`, `responseContent`, `responseLiveData`, `responseImage` und `responseIcon` nehmen keine Pfade mehr an, die den Cache verlassen.
- Fehlgeschlagene Datei-Downloads lassen den Flush scheitern.
