<div align="center">
  <img src="public/logo.svg" alt="" width="96" />
  <h1>Lumos</h1>
  <p>Photos that erase themselves, out of your gallery.</p>
  <p><a href="https://hrialan.github.io/lumos/"><strong>hrialan.github.io/lumos</strong></a></p>
  <p><a href="https://github.com/hrialan/lumos/actions/workflows/pages.yml"><img src="https://github.com/hrialan/lumos/actions/workflows/pages.yml/badge.svg?branch=main" alt="Test and publish" /></a></p>
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset=".github/images/home-dark.png" />
    <img src=".github/images/home-light.png" alt="The first screen: an orb of light that dissolves, and the button to take a photo" width="30%" />
  </picture>
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset=".github/images/photos-dark.png" />
    <img src=".github/images/photos-light.png" alt="The photos, the next one to be erased first and largest" width="30%" />
  </picture>
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset=".github/images/photo-dark.png" />
    <img src=".github/images/photo-light.png" alt="A photo, the time it has left and its duration" width="30%" />
  </picture>
</div>

A parking spot, a locker number, a door code: these photos are useful for a few days,
then clutter the phone gallery for years. Lumos keeps them apart, and erases them on
time. It is an installable web app, in French.

## What it does

- **Quick photos** erase themselves after 1 hour to 30 days. The next one to go is
  always first, and the largest.
- **Albums** group the photos of a flat inventory or a rental, for up to a year. A
  reminder shows three days before the end, and an album can be exported as a ZIP.
- **Private**: photos stay on the device. There is no account, no server and no
  tracking, and a content security policy blocks requests to other origins.
- **Series**: chain photos from the system camera, or import many at once.
- **Offline**: once installed, it works without a network.
- **Accessible**: keyboard, screen readers, text enlarged to 200%, reduced motion,
  light and dark themes.

## How it is made

[Svelte 5](https://svelte.dev), TypeScript and Vite, with two small runtime
dependencies: `idb` for IndexedDB and `client-zip` for the export. The drawings are
inline SVG. Every change is checked by unit tests and by browser tests on Chromium and
WebKit before it is deployed to GitHub Pages.

```mermaid
flowchart LR
  Camera[System camera] --> Library[library.svelte.ts<br>reactive state]
  Library <--> DB[(IndexedDB<br>on the device)]
  Library --> Screens
  Rules[retention.ts<br>deadlines] --> Library
  Worker[Service worker] -.->|offline copy| Screens
```

[How Lumos works](docs/architecture.md) covers the data model, the look, releases and
known limits.

## Development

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
| `npm run icons`                          | Draw the app icons again                                                         |
| `npm run screenshots`                    | Take the screenshots of this page. Needs `npm run preview`                       |

## Structure

```text
src/
  App.svelte   route -> screen, introduction on first opening, messages
  app.css      colours, type and shapes of both themes
  screens/     one component per screen
  components/  shared parts. Orb, Illustration and Icon hold the drawings
  lib/
    retention.ts       durations, deadlines and their order (pure)
    wall.ts            size of a photo by its rank on the wall (pure)
    format.ts          dates and remaining time in French (pure)
    orb.ts             the motes of the orb (pure)
    erase.ts           a picture breaks into squares and disappears
    search.ts          text matching (pure)
    db.ts              the only access to IndexedDB
    library.svelte.ts  reactive state: screens call it, it calls db.ts
    images.ts          thumbnail and capture date
    thumbs.ts          object URLs of the thumbnails
    export.ts          file names, ZIP, share or download
    router.svelte.ts   hash routes
    platform.ts        device name, installed or not, introduction steps
scripts/       app icons and screenshots
public/sw.js   offline copy and version number
tests/         unit/, browser/ and their fixtures/
```

## Licence

The code is released under the [MIT licence](LICENSE).
