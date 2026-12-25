// File names, ZIP archives, and sending files out of Lumos.

import { downloadZip } from "client-zip";
import type { Original, Photo } from "./db.ts";

const EXTENSIONS: Record<string, string> = {
  "image/jpeg": "jpg",
  "image/png": "png",
  "image/heic": "heic",
  "image/heif": "heif",
  "image/webp": "webp",
  "image/gif": "gif",
  "image/avif": "avif",
};

type Named = Pick<Original, "type" | "name">;

function extension({ type, name }: Named): string {
  return (
    EXTENSIONS[type] ??
    /\.([a-z0-9]{1,5})$/i.exec(name)?.[1]?.toLowerCase() ??
    "jpg"
  );
}

const pad = (value: number, size = 2) => String(value).padStart(size, "0");

/** "2026-12-25_14h32.jpg", preceded by "01_" when `position` is given. */
export function photoFileName(
  takenAt: number,
  original: Named,
  position?: { index: number; count: number },
): string {
  const date = new Date(takenAt);
  const day = [date.getFullYear(), date.getMonth() + 1, date.getDate()];
  const time = `${pad(date.getHours())}h${pad(date.getMinutes())}`;
  const digits = Math.max(2, String(position?.count ?? 0).length);
  const prefix = position ? `${pad(position.index + 1, digits)}_` : "";
  return `${prefix}${day.map((n) => pad(n)).join("-")}_${time}.${extension(original)}`;
}

/** The album name without the characters that file systems refuse. */
export function zipFileName(albumName: string): string {
  const safe = albumName
    // eslint-disable-next-line no-control-regex
    .replace(/[\\/:*?"<>|\u0000-\u001f]/g, " ")
    .replace(/\s+/g, " ")
    .replace(/^[. ]+|[. ]+$/g, "");
  return `${safe || "Album"}.zip`;
}

export function toFile(photo: Photo, original: Original, name: string): File {
  return new File([original.bytes], name, {
    type: original.type,
    lastModified: photo.takenAt,
  });
}

type ReadOriginal = (photoId: string) => Promise<Original>;

/** Yields the originals one at a time, to hold few of them in memory. */
async function* files(photos: Photo[], read: ReadOriginal) {
  for (const [index, photo] of photos.entries()) {
    const original = await read(photo.id);
    const position = { index, count: photos.length };
    const name = photoFileName(photo.takenAt, original, position);
    yield { photo, file: toFile(photo, original, name) };
  }
}

/** Rejects, without a partial result, when an original cannot be read. */
export async function albumFiles(
  photos: Photo[],
  read: ReadOriginal,
): Promise<File[]> {
  const result: File[] = [];
  for await (const { file } of files(photos, read)) result.push(file);
  return result;
}

/** Rejects, without a partial result, when an original cannot be read. */
export async function albumZip(
  albumName: string,
  photos: Photo[],
  read: ReadOriginal,
): Promise<File> {
  let failure: { error: unknown } | undefined;
  async function* entries() {
    const notes: string[] = [];
    try {
      for await (const { photo, file } of files(photos, read)) {
        if (photo.note) notes.push(`${file.name} : ${photo.note}`);
        yield file;
      }
    } catch (error) {
      failure = { error };
      throw error;
    }
    if (notes.length) {
      yield { name: "notes.txt", input: notes.join("\n\n") + "\n" };
    }
  }
  const blob = await downloadZip(entries()).blob();
  if (failure) throw failure.error;
  return new File([blob], zipFileName(albumName), { type: "application/zip" });
}

export function canShareImages(): boolean {
  const probe = new File(["x"], "photo.jpg", { type: "image/jpeg" });
  return navigator.canShare?.({ files: [probe] }) ?? false;
}

/**
 * Opens the share sheet, or downloads when the system cannot share the files.
 * Call it directly from a tap: browsers refuse to share otherwise.
 * Returns false when the user closed the sheet, rejects on failure.
 */
export async function send(filesToSend: File[]): Promise<boolean> {
  if (navigator.canShare?.({ files: filesToSend })) {
    try {
      await navigator.share({ files: filesToSend });
      return true;
    } catch (error) {
      if (error instanceof DOMException && error.name === "AbortError") {
        return false;
      }
      throw error;
    }
  }
  for (const file of filesToSend) {
    const url = URL.createObjectURL(file);
    const link = document.createElement("a");
    link.href = url;
    link.download = file.name;
    link.click();
    // Revoking at once would cancel the download in some browsers.
    setTimeout(() => URL.revokeObjectURL(url), 60_000);
  }
  return true;
}
