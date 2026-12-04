# UI, Hooks und Helfer

## Komponenten

- `TranslationContext` setzt Site-ID und UI-Strings (`getGlobalString`)
- `PasswordForm` postet an `/api/auth`
- `ContentImage` baut `srcset` aus den Bild-Metadaten
- `EyeAble` und `FathomAnalytics` binden die jeweiligen Skripte ein (`NEXT_PUBLIC_FATHOM_ID`)

## Hooks

| Hook                                                   | Zweck                               |
| ------------------------------------------------------ | ----------------------------------- |
| `useNavigation`                                        | Navigation                          |
| `useBreadcrumbs`                                       | Breadcrumbs                         |
| `useSearch`                                            | Suche (`?suche=`)                   |
| `useContentWidth`                                      | Content-Breite                      |
| `useTileset`                                           | `getTileset` als Client-Hook        |
| `useApi`, `useLiveData`, `useOnlineStatus`, `useIsPwa` | [Live-Daten](content.md#live-daten) |

## Chart- und Payload-Helfer

`getRows`, `getDataPoint`, `axisFormatter`, `calculateTrendline` u. a. sind für die Kachel-Diagramme da und setzen `echarts` voraus.

## Typen

Typen für Tiles, Seiten, Navigation und Tooltips kommen aus dem Haupt-Export.
