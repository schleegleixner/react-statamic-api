# @schleegleixner/react-statamic-api

Bibliothek für **Smart-Data-Dashboard**-Projekte auf Next.js (App Router). Sie holt Seiten, Kacheln, Datenquellen, Bilder, Taxonomien und Globals aus Statamic, legt sie als Datei-Cache ab und stellt Route-Handler, Hooks und Hilfsfunktionen bereit, mit denen das Dashboard diese Inhalte ausliefert.

Das Paket ist kein allgemeiner Statamic-Client. Collections, Taxonomien und der Datenfluss folgen dem Dashboard-Modell (`pages`, `tiles`, `sources`, `images`, SDG-Targets, Icons).

## Schnellstart

Das Paket liegt auf GitHub Packages und braucht im Dashboard-Projekt eine `.npmrc` mit Token, siehe [Installation](docs/installation.md).

```bash
npm install @schleegleixner/react-statamic-api
```

## Dokumentation

| Thema                                      | Inhalt                                       |
| ------------------------------------------ | -------------------------------------------- |
| [Installation](docs/installation.md)       | Registry, Token, Peer-Dependencies           |
| [Konfiguration](docs/configuration.md)     | Umgebungsvariablen                           |
| [Proxy und Route-Handler](docs/routing.md) | `createProxy`, `response*`-Funktionen        |
| [Inhalte und Live-Daten](docs/content.md)  | Cache lesen, `getLiveData`, `useLiveData`    |
| [UI, Hooks und Helfer](docs/ui.md)         | Komponenten, Hooks, Chart-Helfer, Typen      |
| [PWA](docs/pwa.md)                         | Next-Config, Manifest, Service Worker        |
| [Cache neu aufbauen](docs/cache.md)        | Flush-Endpunkt, CLI, inkrementelle Updates   |
| [Entwicklung](docs/development.md)         | Lokales Verdrahten, Scripts, Veröffentlichen |
| [Änderungen](docs/changelog.md)            | Versionen, Hinweise zum Update               |
| [Weiterentwicklung](docs/roadmap.md)       | Sicherheit, Vereinheitlichung, Phasen        |
