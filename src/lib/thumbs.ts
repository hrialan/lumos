// Object URLs of the thumbnails. Creating one is slow enough to freeze a screen
// of many photos, so each lasts as long as its photo.

const urls = new Map<ArrayBuffer, string>();

export function thumbUrl(bytes: ArrayBuffer): string {
  let url = urls.get(bytes);
  if (!url) {
    url = URL.createObjectURL(new Blob([bytes], { type: "image/jpeg" }));
    urls.set(bytes, url);
  }
  return url;
}

/** Does nothing when `url` has been replaced meanwhile. */
export function forgetThumb(bytes: ArrayBuffer, url: string): void {
  if (urls.get(bytes) !== url) return;
  URL.revokeObjectURL(url);
  urls.delete(bytes);
}

/** Forgets the thumbnails of the photos that are gone. */
export function keepThumbs(kept: Iterable<ArrayBuffer>): void {
  const wanted = new Set(kept);
  for (const [bytes, url] of [...urls]) {
    if (!wanted.has(bytes)) forgetThumb(bytes, url);
  }
}
