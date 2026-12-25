// Lumos service worker.
//
// Network first: online, every file is revalidated with the server
// ("no-cache" bypasses the GitHub Pages HTTP cache), so a new version runs on
// the next launch. Offline, or after NETWORK_TIMEOUT, the cached copy is used.
//
// To release: increment the number in CACHE. Settings shows it.
// When adding a file to the app, list it in ASSETS (a test checks the list).
const CACHE = "lumos-v2";
const ASSETS = [
  "./",
  "./app.js",
  "./style.css",
  "./manifest.webmanifest",
  "./logo.svg",
  "./icon-180.png",
  "./icon-192.png",
  "./icon-512.png",
  "./empty.svg",
  "./empty-album.svg",
  "./parking.svg",
  "./keys.svg",
  "./hills.jpg",
];
const NETWORK_TIMEOUT = 1000;

self.addEventListener("install", (event) => {
  const requests = ASSETS.map((url) => new Request(url, { cache: "reload" }));
  event.waitUntil(
    caches
      .open(CACHE)
      .then((cache) => cache.addAll(requests))
      .then(() => self.skipWaiting()),
  );
});

self.addEventListener("activate", (event) => {
  // The origin is shared with other projects: only touch Lumos caches.
  const outdated = (key) => key.startsWith("lumos-") && key !== CACHE;
  event.waitUntil(
    caches
      .keys()
      .then((keys) =>
        Promise.all(keys.filter(outdated).map((key) => caches.delete(key))),
      )
      .then(() => self.clients.claim()),
  );
});

self.addEventListener("fetch", (event) => {
  const { request } = event;
  const url = new URL(request.url);
  if (request.method !== "GET" || url.origin !== location.origin) return;
  const key = url.origin + url.pathname;

  const fromNetwork = fetch(request, { cache: "no-cache" }).then(
    async (response) => {
      if (response.ok) {
        const copy = response.clone();
        const cache = await caches.open(CACHE);
        // Not awaited by the page, and a full disk must not break it.
        event.waitUntil(cache.put(key, copy).catch(() => {}));
      }
      return response;
    },
  );
  // Lets a slow download finish, so the next launch has the new version.
  event.waitUntil(fromNetwork.catch(() => {}));

  event.respondWith(
    (async () => {
      const timeout = new Promise((resolve) =>
        setTimeout(resolve, NETWORK_TIMEOUT),
      );
      const response = await Promise.race([
        fromNetwork.catch(() => undefined),
        timeout,
      ]);
      if (response?.ok) return response;
      const cache = await caches.open(CACHE);
      return (await cache.match(key)) ?? fromNetwork;
    })(),
  );
});
