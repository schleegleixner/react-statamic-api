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
```

## Veröffentlichen

1. Version in `package.json` anheben
2. `npm run build`
3. `npm publish`

Dafür braucht es eine lokale `.npmrc` im Paket-Repo (wird nicht eingecheckt) mit einem Token, der zusätzlich zu `read:packages` auch `write:packages` hat. Aufbau der Datei: [Installation](installation.md#registry-und-token).
