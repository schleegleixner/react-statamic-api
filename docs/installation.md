# Installation

## Registry und Token

Das Paket wird nur auf GitHub Packages veröffentlicht (`publishConfig.registry`), nicht auf npmjs.org. Ohne `.npmrc` sucht npm `@schleegleixner/*` auf der öffentlichen Registry und findet nichts. GitHub verlangt außerdem ein Token, sonst bleibt der Download bei 401 hängen.

Die `.npmrc` gehört ins Dashboard-Projekt, nicht in dieses Repo. Hier steht `.npmrc` in der `.gitignore`, damit kein Token im Git landet.

```
@schleegleixner:registry=https://npm.pkg.github.com
//npm.pkg.github.com/:_authToken=${NPM_TOKEN}
```

- Die erste Zeile lenkt nur diesen Scope auf GitHub Packages, alles andere bleibt auf npmjs.org.
- `${NPM_TOKEN}` liest npm aus der Umgebung.
- Der Token ist ein GitHub-PAT (classic) mit `read:packages` auf die Organisation `schleegleixner`.

Zum Veröffentlichen braucht derselbe Token zusätzlich `write:packages`, siehe [Entwicklung](development.md#veröffentlichen).

## Paket installieren

```bash
npm install @schleegleixner/react-statamic-api
```

## Peer-Dependencies

| Paket                                 | Pflicht                      |
| ------------------------------------- | ---------------------------- |
| `next` ^16, `react` / `react-dom` ^19 | ja                           |
| `echarts` ^6                          | ja, für die Chart-Helfer     |
| `sharp` ^0.35                         | ja, für die Bildverarbeitung |
| `@serwist/next`, `serwist` ^9.5       | nur für die [PWA](pwa.md)    |

Weiter mit der [Konfiguration](configuration.md).
