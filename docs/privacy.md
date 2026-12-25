# Privacy and browser storage

Lumos keeps photos, thumbnails, album and photo metadata, and preferences in
IndexedDB. The service worker caches static application files. The hosting
provider receives normal HTTP requests when the app is opened or updated.

## Measurement

The counter initializes in top-level, visible, online documents on
`https://hrialan.github.io`. The async GoatCounter script comes from
`https://gc.zgo.at/count.v5.js`. The browser checks its pinned SHA-384
integrity, and the document CSP limits the script and collection endpoints.
An unavailable counter leaves the library usable. Offline interactions are
discarded.

| Request | Allowed query fields |
| --- | --- |
| First eligible view per document | `p=/lumos/`, `t=Lumos`, `b` (bot flag), `rnd` (cache-busting value) |
| Measured action | `p` (one event below), `e=true`, `b`, `rnd` |

| Event | When it is sent |
| --- | --- |
| `camera_open` | Opening a viewfinder or camera picker |
| `photo_saved` | A committed camera capture |
| `photo_import` | A batch with at least one committed import |
| `album_created` | A committed album creation |
| `photo_deleted` | A confirmed individual photo deletion |
| `photo_export` | Starting an individual original download |
| `search` | The first non-empty search input until the query is cleared |
| `retention_changed` | A committed change to the default duration, an individual duration or an album duration |
| `install_guide` | Opening the installation guide |
| `help_open` | Opening help |

The collection endpoint is `https://hrialan-lumos.goatcounter.com/count`.
The measurement payload excludes the page URL and query, referrer, screen
dimensions, record identifiers, photo bytes, filenames and user-entered text.
The no-referrer document policy also suppresses the HTTP Referer header.
The endpoint still receives connection metadata such as an IP address and
user agent.

## Browser storage boundary

Browser storage belongs to an origin and browser profile. A Pages project
under another path on the same origin can have access to the same storage.
Browser tabs and an installed app may have separate profiles, especially on
mobile. Keep using the same installation to access its library.

IndexedDB is accessible from that browser session. Clearing site data, private
browsing, device storage pressure and browser eviction can remove photos.
Retention uses the device clock, with cleanup on startup and while the app
runs. Exported copies remain outside Lumos until removed separately.

## Verification

Run the following from the repository root with Node and Playwright installed.
The acquisition command caches the script by its integrity digest. Browser
tests serve both the site and counter from local fixtures.

```sh
npm run test:fixture
npm run build
npm run test:browser -- analytics.spec.ts analytics-worker.spec.ts
```

The Chromium worker test uses a loopback HTTPS fixture and requires OpenSSL.
It generates temporary TLS credentials in memory and maps the three simulated
hosts to the local server. The remaining privacy checks run on Chromium,
Firefox and WebKit.
