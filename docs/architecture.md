# Application architecture

Lumos is a browser application built by Vite. Its startup entry point
`src/main.ts` starts the library and connects the optional counter.
The French interface uses browser APIs and native dialogs.

```mermaid
flowchart TD
  Main["Startup"] --> UI["Library views"]
  Main --> Analytics["Optional counter"]
  UI --> Features["Capture, import, export"]
  UI --> Storage["IndexedDB v1"]
  Features --> Storage
  UI --> Domain["Retention, matching, sort"]
  Storage --> Domain
  Features --> Domain
  Worker["Service worker"] --> Cache["Verified static files"]
```

| Module | Responsibility |
| --- | --- |
| `src/domain/` | Record shapes, fixed-clock retention rules, search matching and sorting. These modules operate on data and accept explicit timestamps. |
| `src/storage/` | Opens IndexedDB v1, reads canonical albums in write transactions, commits originals with their thumbnails, and cleans up expired records. |
| `src/features/` | Owns camera streams, encodes preview images, keeps the picker destination, commits imports independently, and exports original bytes. |
| `src/ui/` | Renders and navigates the library, handles dialogs and focus, and preserves drafts across detail, zoom and album creation. |
| `src/analytics/` | Loads the integrity-pinned counter on eligible documents and sends a fixed visit or an allowlisted action. |
| `src/pwa/` and `scripts/release.ts` | Generate a worker and inventory for the static build. The worker verifies each response before activation and serves the shell from Cache Storage. |

## Browser resource ownership

- The capture session owns its stream, tracks, in-progress shot and latest
  preview URL. Closing the camera or backgrounding the page stops the tracks.
  A permission result that arrives after closure also releases its tracks.
- The picker keeps a snapshot of the destination and retention until change
  or cancellation. Each import commits independently and the library reports
  the resulting count.
- The grid revokes thumbnail URLs when it replaces its cards. The dialog
  releases its current image or capture session before replacing its content.
  Single and ZIP exports release their temporary download URLs after use.
- The library owns its IndexedDB refresh timer and cross-tab notification
  channel. Receiving a refresh hint or resuming rereads committed records.
- The worker owns its release cache. Library records live separately in
  IndexedDB and continue to use the published v1 format.

Run `npm run typecheck` for the application and worker TypeScript checks,
`npm run lint` for the domain import rules, and the browser suites for behavior
across the static build. See the [local data model](data-model.md) and
[privacy reference](privacy.md) for the persistence and measurement contracts.
