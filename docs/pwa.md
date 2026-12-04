# PWA

Optional, über Subpath-Exports, damit Projekte ohne Service Worker Serwist nicht laden. Voraussetzung sind die Peer-Dependencies `@serwist/next` und `serwist` (siehe [Installation](installation.md#peer-dependencies)).

## Next-Config

```ts
// next.config.ts
import withPWA from '@schleegleixner/react-statamic-api/pwa/next'

export default withPWA({
  // bestehende Next-Config
})
```

## Manifest

```ts
// app/manifest.ts
import { createManifest } from '@schleegleixner/react-statamic-api'

export default function manifest() {
  return createManifest({ name: 'Smart Data Dashboard' })
}
```

## Service Worker

```ts
// app/sw.ts
import { setupServiceWorker } from '@schleegleixner/react-statamic-api/pwa/sw'

setupServiceWorker()
```

`setupServiceWorker` cached

- Live-Daten (`/api/data`, `/api/cache`) und Wetter per Network-First,
- Bilder per Cache-First

und fällt bei Navigationen ohne Netz auf `/offline.html` zurück.
