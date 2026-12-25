import type { Photo } from "../domain/records.ts";
import { isExpired } from "../domain/retention.ts";
import { read } from "../storage/library.ts";
import { archive } from "./zip.ts";

type ExportPhoto = Pick<Photo, "id" | "name" | "created" | "expires">;

export async function original(photo: ExportPhoto) {
  const file = await read("originals", photo.id);
  if (!file || isExpired(photo.expires, Date.now()))
    throw new Error("Original unavailable");
  return new Blob([file.bytes], { type: file.type });
}

export async function exportOriginals(
  photos: readonly ExportPhoto[],
  getOriginal = original,
  now: () => number = Date.now,
) {
  const zip = await archive(photos, (photo) => {
    if (isExpired(photo.expires, now())) throw new Error("Photo expired");
    return getOriginal(photo);
  });
  if (photos.some((photo) => isExpired(photo.expires, now())))
    throw new Error("Photo expired");
  return zip;
}

export function download(file: Blob, name: string) {
  const link = document.createElement("a");
  const url = URL.createObjectURL(file);
  link.href = url;
  link.download = name;
  document.body.append(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(url), 30_000);
}
