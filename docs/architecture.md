# How Lumos works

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
  largest. Then come rows of two, and rows of three, without a hole (`tileSize`).
- Photos of an album: in the order they were taken. Search: most recent first.
- The time left is rounded down, so Lumos never promises more than what remains.
  A blue badge marks less than 24 hours for a quick photo, less than 3 days for an album.

The first photo shows its original over its thumbnail, the others their thumbnail.
An album card shows its first three photos. The object URL of a thumbnail lasts as long
as its photo (`thumbs.ts`): creating them again froze a screen of 60 photos.

## Look

- Everything is blue: a badge turns to the blue of the controls when the photo is about
  to be erased. Colours are defined once, in `src/app.css`, and a unit test checks
  their contrast in both themes.
- `Orb.svelte` is the drawing of the app: an orb of light, the time left around it,
  and the motes it turns into. `orb.ts` lays the motes out like sunflower seeds. On
  the first screen and in the introduction, it dissolves and comes back once per
  page load, within 10 seconds, and never under reduced motion.
- `Illustration.svelte` holds the other drawings: plain shapes, where the one that
  matters is lit. Everything is inline SVG that follows the theme, without any image
  to download.

## Introduction

`#/intro/<step>` shows the concept, privacy and installation in a mobile browser,
the first two on a computer, and one welcome screen in the installed app. It opens
by itself at startup when `introSeen` is absent and the library is empty. Only its
last button sets `introSeen`: leaving to install does not. Browser tests start with
the introduction completed, unless they set `introSeen: false` (`helpers.ts`).

## App icon

`npm run icons` draws `public/logo.svg` and the PNG icons (`scripts/icons.mjs`). The
PNG icons have no rounded corners, because each system applies its own mask, and are
opaque: iOS shows transparent pixels in black. In `icon-maskable-512.png`, the drawing
is smaller, to stay whole in the circle that Android may cut out (80% of the width).
The drawing fills the icon: a photo of a mountain that erases itself, with the track of a skier:
the idea of Lumos came on the slopes. `Mark.svelte` is a one-colour version for small
sizes.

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
- A web page gets one photo per opening of the system camera, and can only open it
  again after a tap. Hence "Encore une photo", which chains them, and the import of
  many photos taken with the camera app. Each photo is stored as soon as it is taken,
  before the series is confirmed. If the system discards the page meanwhile, that
  photo must be taken again.
- An export is prepared in memory, so a very large album can fail. No partial file
  is produced. A ZIP of about 100 photos worked on an iPhone (December 2026).
- Deadlines rely on the device clock.
