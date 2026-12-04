# Inhalte und Live-Daten

## Inhalte lesen

`getContent`, `getCollection`, `getTileset`, `getGlobal`, `getTaxonomy`, `getNavigation`, `getImageMeta` und `getPageData` lesen aus dem [Datei-Cache](cache.md), im Browser mit kurzem `localStorage`-Fallback.

```ts
import { getPageData, getTileset } from '@schleegleixner/react-statamic-api'

const page = await getPageData('start', 'default')
const tileset = await getTileset('default')
```

## Live-Daten

- `getLiveData` / `useApi` cachen API-Antworten in `localStorage`.
- `getLiveDataWithMeta` / `useLiveData` liefern zusätzlich Ablaufzeit und einen Stale-Fallback, wenn das Netz weg ist.
- `useOnlineStatus` und `useIsPwa` hängen daran.

Die Live-Daten kommen über `responseLiveData` (siehe [Route-Handler](routing.md#route-handler)). Offline-Verhalten im Service Worker: [PWA](pwa.md).
