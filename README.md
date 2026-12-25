# Lumos

Lumos is an installable French-language web app for temporary photos.
Capture a quick reference, collect a series in an album, add notes and
find it offline. Photos expire on a device-local schedule and can be
downloaded as originals or a ZIP before expiry.

[Open Lumos](https://hrialan.github.io/lumos/) · [Install and use it](docs/using-lumos.md)

## Architecture

```mermaid
flowchart LR
  UI["Browser UI"] --> Domain["Retention and search"]
  UI --> Store["IndexedDB v1"]
  Worker["Service worker"] --> Cache["Static release cache"]
  UI --> Counter["Optional GoatCounter"]
```

```mermaid
erDiagram
  ALBUMS o|--o{ PHOTOS : "album snapshot"
  PHOTOS ||--|| ORIGINALS : "same photo key"
  PREFERENCES {
    number days "default retention"
  }
```

| Decision                                           | Trade-off                                                                                   |
| -------------------------------------------------- | ------------------------------------------------------------------------------------------- |
| IndexedDB v1 on the existing origin                | Existing libraries survive upgrades. Storage is tied to the browser profile.                |
| Static Vite build with strict TypeScript           | Source and browser checks require Node. GitHub Pages serves only static files.              |
| Verify the complete worker cache before activation | Updates use extra temporary space and the app stays on a working shell if a download fails. |
| Promote the tested archive                         | The published files have the same digests as the files verified by the browser suite.       |

## Development

Use Node.js 26 LTS, the version in `.node-version`, and npm 11. Keep Git history
for the baseline upgrade tests. The browser suite uses OpenSSL and Info-ZIP
`unzip`.

```sh
npm ci
npm run dev
```

Open `http://localhost:5173/lumos/`. For a production preview, run
`npm run build` and `npm run preview`, then open `http://localhost:4173/lumos/`.

```sh
npm run format:check
npm run lint
npm run typecheck
npm run test:unit
npm run build
npm exec -- playwright install --with-deps chromium firefox webkit
npm run test:fixture
npm run test:browser
```

Browser tests use synthetic files and intercepted measurement traffic.
Camera permission and native installation behavior also require device checks.

## Limits and references

Libraries are local to the origin and browser profile. Browser cleanup,
eviction or clearing site data can remove photos. Exported copies survive
expiry. Retention uses the device clock and cleanup resumes when Lumos
reopens. The classic ZIP format and available memory can limit album exports.

- [Architecture and resource ownership](docs/architecture.md)
- [Data model and retention](docs/data-model.md)
- [Privacy and measurement](docs/privacy.md)
- [Verification and Pages delivery](docs/delivery.md)
- [Update recovery and device checklist](docs/recovery.md)
- [Baseline migration coverage](docs/baseline.md)
