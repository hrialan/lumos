# Lumos

Lumos keeps throwaway photos out of the phone gallery: a parking spot, a locker
number, the inventory of a flat. Photos are taken with the system camera, stay on
the device and delete themselves. The interface is in French.

[Open Lumos](https://hrialan.github.io/lumos/), then add it to the home screen.

## Commands

Requires the Node.js version in `.node-version` and npm 11.

| Command                                  | Purpose                                                                          |
| ---------------------------------------- | -------------------------------------------------------------------------------- |
| `npm ci`                                 | Install the dependencies                                                         |
| `npm run dev`                            | Development server on `http://localhost:5173/lumos/`, without the service worker |
| `npm run check`                          | Formatting, lint and types                                                       |
| `npm run format`                         | Fix the formatting                                                               |
| `npm run test:unit`                      | Rules, storage and export. Needs `unzip`                                         |
| `npm run build`                          | Production files in `dist/`                                                      |
| `npm run preview`                        | Serve `dist/` on `http://localhost:4173/lumos/`                                  |
| `npx playwright install chromium webkit` | Install the test browsers, once                                                  |
| `npm run test:browser`                   | Browser tests. They use `dist/`, so build first, and ports 4173 and 4174         |

## Structure

```text
src/
  App.svelte   route -> screen, messages
  screens/     one component per screen
  components/  shared parts
  lib/
    retention.ts       durations and deadlines (pure)
    search.ts          text matching (pure)
    db.ts              the only access to IndexedDB
    library.svelte.ts  reactive state: screens call it, it calls db.ts
    images.ts          thumbnail and capture date
    export.ts          file names, ZIP, share or download
    router.svelte.ts   hash routes
public/sw.js   offline copy and version number
```

## Data model

IndexedDB database `lumos`, version 2. Times are epoch milliseconds.

| Store       | Key       | Content                                                                       |
| ----------- | --------- | ----------------------------------------------------------------------------- |
| `photos`    | `id`      | `albumId` or null, `addedAt`, `takenAt`, `expiresAt` or null, `note`, `thumb` |
| `originals` | `photoId` | `bytes` as received, `type`, `name`                                           |
| `albums`    | `id`      | `name`, `createdAt`, `expiresAt`                                              |
| `settings`  | name      | `quickDuration`                                                               |

- A photo and its original are written and deleted in one transaction.
- An album photo has no `expiresAt`: its deadline is read from its album.
- Leaving an album resets `addedAt`, so the photo gets a full new duration.
- Expired items are filtered on read, then deleted on launch, on return to the
  foreground and every 30 seconds while visible.
- Opening the database of Lumos 1 erases it.

## Releasing a version

1. Increment the number in `CACHE` in `public/sw.js`. Settings shows it.
2. If the app has a new file, add it to `ASSETS` in the same place. A test checks
   the list.
3. Merge a pull request into `main`. The workflow tests, then deploys.

Phones run the new version on their next online launch. An open app never reloads
by itself. If the number is not incremented, online users still get the new files,
but the displayed version and the offline list lag behind.

To roll back, revert the pull request. Going back to Lumos 1 also requires clearing
the site data, which deletes the photos.

## Limits

- Photos exist only on one device, in one browser. The installed app and Safari
  have separate libraries.
- The system can erase the data if space runs low, unless Settings shows that the
  storage is protected.
- iOS gives one photo per camera opening. If it discards the page meanwhile, that
  photo must be taken again.
- An export is prepared in memory, so a very large album can fail. No partial file
  is produced. A ZIP of about 100 photos worked on an iPhone (December 2026).
- Deadlines rely on the device clock.
