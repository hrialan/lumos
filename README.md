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
  App.svelte   route -> screen, introduction on first opening, messages
  app.css      colours, type and shapes of both themes
  screens/     one component per screen
  components/  shared parts. Icon and Illustration hold the drawings
  lib/
    retention.ts       durations, deadlines and their order (pure)
    wall.ts            size of a photo by its rank on the wall (pure)
    format.ts          dates and remaining time in French (pure)
    erase.ts           a picture breaks into squares and disappears
    search.ts          text matching (pure)
    db.ts              the only access to IndexedDB
    library.svelte.ts  reactive state: screens call it, it calls db.ts
    images.ts          thumbnail and capture date
    export.ts          file names, ZIP, share or download
    router.svelte.ts   hash routes
    platform.ts        device name, installed or not, introduction steps
public/sw.js   offline copy and version number
tests/         unit/, browser/ and their fixtures/
```

## Data model

IndexedDB database `lumos`, version 2. Times are epoch milliseconds.

| Store       | Key       | Content                                                                       |
| ----------- | --------- | ----------------------------------------------------------------------------- |
| `photos`    | `id`      | `albumId` or null, `addedAt`, `takenAt`, `expiresAt` or null, `note`, `thumb` |
| `originals` | `photoId` | `bytes` as received, `type`, `name`                                           |
| `albums`    | `id`      | `name`, `createdAt`, `expiresAt`                                              |
| `settings`  | name      | `quickDuration`, `introSeen`                                                  |

- A photo and its original are written and deleted in one transaction.
- An album photo has no `expiresAt`: its deadline is read from its album.
- Leaving an album resets `addedAt`, so the photo gets a full new duration.
- Expired items are filtered on read, then deleted on launch, on return to the
  foreground and every 30 seconds while visible.
- Opening the database of Lumos 1 erases it.

## Order of the photos

- Quick photos and albums: the next to expire first. The first photo is the
  largest, the next two are larger than the others (`tileSize`).
- "Dernière photo" opens the most recent quick photo when it is not among those
  three.
- Photos of an album: in the order they were taken. Search: most recent first.
- The time left is rounded down, so Lumos never promises more than what remains.
  Blue marks less than 24 hours for a quick photo, less than 3 days for an album.

The first photo shows its original over its thumbnail, the others their thumbnail.
An album card shows its first three photos.

## Introduction

`#/intro/<step>` shows the concept, privacy and installation in a mobile browser,
the first two on a computer, and one welcome screen in the installed app. It opens
by itself at startup when `introSeen` is absent and the library is empty. Only its
last button sets `introSeen`: leaving to install does not. Browser tests start with
the introduction completed, unless they set `introSeen: false` (`helpers.ts`).

## App icon

`public/logo.svg` is the source. The PNG icons are exports of it at 180, 192 and
512 px without the rounded corners (`rx`), because each system applies its own mask.
They are opaque: iOS shows transparent pixels in black. In `icon-maskable-512.png`,
the drawing is smaller, to stay whole in the circle that Android may cut out (80% of
the width). `Mark.svelte` is a one-colour version for small sizes.

A phone can keep the previous icon after an update. Removing Lumos from the home
screen to refresh it can delete its photos: export them first.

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
- The system can erase the data if space runs low. Lumos asks the browser for
  persistent storage but does not show the answer, since the user cannot act on it.
  Help states the risk and recommends exporting what matters.
- In a browser on iOS, 7 days of use without opening Lumos can also erase the data.
  The installed app is exempt. Help and the installation step say so.
- Nothing is sent outside the app before a deadline: reminders only show in Lumos.
- The erasure on screen is visual. The photo is deleted from storage before it plays.
- iOS gives one photo per camera opening. If it discards the page meanwhile, that
  photo must be taken again.
- An export is prepared in memory, so a very large album can fail. No partial file
  is produced. A ZIP of about 100 photos worked on an iPhone (December 2026).
- Deadlines rely on the device clock.
