# Entwicklung

## Lokal im Dashboard verdrahten

```json
"dependencies": {
  "@schleegleixner/react-statamic-api": "file:../react-statamic-api"
}
```

## Scripts

```bash
npm run build   # tsc + CLI-Bundle
npm run dev     # tsc im Watch-Modus
npm run lint
npm run typecheck
npm test        # Vitest, einmalig
npm run test:watch
```

## Tests

Tests liegen als `*.test.ts` neben dem Code und laufen mit Vitest. `useTemporaryCache()` aus `src/test/cache.ts` legt pro Test einen leeren Cache-Ordner im Temp-Verzeichnis an und lenkt `process.cwd()` dorthin. Testdateien und `src/test` landen nicht im Build.

Die GitHub Action `.github/workflows/ci.yml` führt bei jedem Push und Pull Request Lint, Typecheck, Tests und Build aus.

## Veröffentlichen

1. Änderungen in [changelog.md](changelog.md) eintragen
2. Version in `package.json` anheben
3. `npm run lint && npm run typecheck && npm test`
4. `npm run build` und `dist` mit einchecken
5. `npm publish`
6. Tag setzen: `git tag v<Version>`

Dafür braucht es eine lokale `.npmrc` im Paket-Repo (wird nicht eingecheckt) mit einem Token, der zusätzlich zu `read:packages` auch `write:packages` hat. Aufbau der Datei: [Installation](installation.md#registry-und-token).
