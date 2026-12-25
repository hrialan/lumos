import type { Album } from "../domain/records.ts";
import { addedDeadline } from "../domain/retention.ts";
import { savePhoto } from "../storage/library.ts";
import { thumbnail } from "./images.ts";

export interface Destination {
  target: Album | null;
  retention: number;
}

export async function saveImage(
  file: File,
  { target, retention }: Destination,
  thumb?: Blob,
) {
  if (file.type === "image/svg+xml")
    throw new Error("Unsupported photo format");
  const preview = thumb ?? (await thumbnail(file));
  const created = Date.now();
  const id = crypto.randomUUID();
  await savePhoto(
    {
      id,
      name: file.name,
      title: "",
      place: "",
      note: "",
      created,
      expires: addedDeadline(created, retention),
      thumb: preview,
      album: target,
    },
    file,
  );
  return id;
}

export async function importImages(
  files: readonly File[],
  destination: Destination,
) {
  const saved: string[] = [];
  for (const file of files) {
    try {
      saved.push(await saveImage(file, destination));
    } catch (error) {
      if (
        error instanceof DOMException &&
        error.name === "QuotaExceededError"
      ) {
        return { saved, full: true };
      }
    }
  }
  return { saved, full: false };
}

export function createPickerSession() {
  let destination: Destination | undefined;

  return {
    get isOpen() {
      return destination !== undefined;
    },
    open(target: Destination) {
      destination = target;
    },
    cancel() {
      destination = undefined;
    },
    finish(fallback: Destination) {
      const current = destination ?? fallback;
      destination = undefined;
      return current;
    },
  };
}
