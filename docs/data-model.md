# Local data model

Lumos opens IndexedDB database `lumos` at version 1. Its four stores use
external keys with no key paths or auto-increment. All timestamps are epoch
milliseconds. The app creates UUIDs for album and photo keys.

| Store | External key | Value |
| --- | --- | --- |
| `albums` | Album UUID | `id` and `name` strings, `created` number and optional `expires` number |
| `photos` | Photo UUID | `id`, `name`, `title`, `place` and `note` strings, `created` and `expires` numbers, JPEG `thumb` as an ArrayBuffer, and `album` as a copy of the album record or null |
| `originals` | Same photo UUID | `bytes` as an ArrayBuffer and `type` as a MIME string |
| `preferences` | `days` | A number under the key `days`. Three hours is `0.125`. An absent value defaults to three days |

```mermaid
erDiagram
  ALBUMS o|--o{ PHOTOS : "photos.album.id"
  PHOTOS ||--|| ORIGINALS : "same external key"
  ALBUMS {
    string id PK
    string name
    number created
    number expires "optional"
  }
  PHOTOS {
    string id PK
    number created
    number expires
    ArrayBuffer thumb
    Album album "snapshot or null"
  }
  ORIGINALS {
    string photoId PK "external key"
    ArrayBuffer bytes
    string type
  }
  PREFERENCES {
    string key PK "days"
    number days
  }
```

The preference supplies the initial retention for new quick photos. An album
or photo keeps its creation timestamp through edits. Retention uses fixed
24-hour days and the device clock. A deadline equal to the current time
has expired. A dated album supplies a member's deadline, capped at 30 days
from the photo's original addition. Legacy albums without a deadline retain
individual member deadlines. An empty legacy album is removed when its last
member expires or, if unused, 30 days after its creation.

## Writes and cleanup

The storage module converts image blobs to ArrayBuffers before opening a
transaction. It saves the thumbnail in the photo record and uses the same
transaction for the original. Edits resolve only after commit. Photo writes
read the canonical album inside the transaction. Missing or expired records
return a stale edit outcome or abort a new save. A quota error aborts the
transaction and rolls back any writes already issued.

Startup, page show, return to visibility, the active expiry timer and
cross-tab refresh hints run a storage snapshot. The snapshot removes expired
photos, their originals and expired albums in one transaction before rendering.
Confirmed album deletion removes the album and its members atomically. Changes
to a dated album update its live members in the same transaction. An already
expired member is removed during that update.

## Compatibility and verification

Keep the database name, version, external keys, persisted field shapes and
ArrayBuffer encoding for compatibility with the published baseline. Browser
context and origin determine which library opens. The browser test
`tests/browser/storage.spec.ts` seeds the four v1 stores, opens revision
`aceb0dc` and the candidate on the same origin, then reads the candidate's
writes from the baseline again. It checks the keys, array buffer types, legacy
album relationship, creation time, fractional preference and exported bytes.

```sh
npm run build
npm run test:browser -- storage.spec.ts storage-atomicity.spec.ts stale-edit.spec.ts
```

The compatibility test needs the baseline revision in the local Git history.
It uses only repository images and synthetic records. The atomicity and stale
edit tests inspect the object stores directly after the tested operation.

## Refresh timings

On an Apple M5 running macOS 27.2.1, Chromium 161.0.8219.4 loaded the built site
with the service worker disabled. Each fresh profile contained quick photos
with synthetic 24 × 24 JPEGs and no albums. Ten warm samples measured from
dispatching the visible-page refresh event to the grid DOM mutation. The
measurement includes IndexedDB enumeration, thumbnail blob construction and
rendering to the DOM.

| Photos | Median | 95th percentile |
| ---: | ---: | ---: |
| 40 | 5.2 ms | 13.1 ms |
| 2,000 | 270.3 ms | 332.3 ms |
