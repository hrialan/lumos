declare const shellAssets: Readonly<Record<string, string>>;
declare const shellRelease: string;

const worker = self as unknown as ServiceWorkerGlobalScope;
const prefix = "lumos-shell-";
const scope = worker.registration.scope;
const refresh = new URL(worker.location.href).searchParams.get("refresh");
const cacheName =
  prefix +
  shellRelease +
  (refresh && /^[\w-]{1,80}$/.test(refresh) ? "-" + refresh : "");

async function installShell() {
  const cache = await caches.open(cacheName);
  try {
    const results = await Promise.allSettled(
      Object.entries(shellAssets).map(async ([path, expectedDigest]) => {
        const url = new URL(path, scope);
        const download = new URL(url);
        download.searchParams.set("v", cacheName);
        const response = await fetch(download, {
          cache: "reload",
          redirect: "error",
        });
        if (response.status !== 200)
          throw new Error("Missing shell asset: " + path);

        const digest = await crypto.subtle.digest(
          "SHA-256",
          await response.clone().arrayBuffer(),
        );
        const hex = Array.from(new Uint8Array(digest), (byte) =>
          byte.toString(16).padStart(2, "0"),
        ).join("");
        if (hex !== expectedDigest)
          throw new Error("Inconsistent shell asset: " + path);
        await cache.put(url, response);
      }),
    );
    // All writes have settled before a failed staging cache is removed.
    const failure = results.find((result) => result.status === "rejected");
    if (failure) throw failure.reason;
  } catch (error) {
    await caches.delete(cacheName);
    throw error;
  }
  await worker.skipWaiting();
}

async function activateShell() {
  const windows = await worker.clients.matchAll({
    type: "window",
    includeUncontrolled: true,
  });
  // An open document may still be using assets from its previous release.
  if (!windows.some((client) => client.url.startsWith(scope))) {
    for (const name of await caches.keys()) {
      if (name.startsWith(prefix) && name !== cacheName)
        await caches.delete(name);
    }
  }
  await worker.clients.claim();
}

async function serveShell(request: Request) {
  // The byte-verified shell has one representation per URL. Module requests
  // can send Origin even though the same-origin install request did not.
  const matchOptions = { ignoreSearch: true, ignoreVary: true };
  const cached = await caches.match(request, { cacheName, ...matchOptions });
  if (cached) return cached;

  // Hashed assets can be read by documents opened before activation.
  if (request.url.startsWith(scope + "assets/")) {
    for (const name of (await caches.keys()).reverse()) {
      if (name === cacheName || !name.startsWith(prefix)) continue;
      const previous = await caches.match(request, {
        cacheName: name,
        ...matchOptions,
      });
      if (previous) return previous;
    }
  }
  return fetch(request);
}

worker.addEventListener("install", (event) => {
  event.waitUntil(installShell());
});
worker.addEventListener("activate", (event) => {
  event.waitUntil(activateShell());
});
worker.addEventListener("fetch", (event) => {
  if (event.request.method === "GET" && event.request.url.startsWith(scope)) {
    event.respondWith(serveShell(event.request));
  }
});
