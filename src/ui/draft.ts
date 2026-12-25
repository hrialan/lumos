import type { Album, Photo } from "../domain/records.ts";
import {
  addedDeadline,
  isExpired,
  photoDeadline,
} from "../domain/retention.ts";
import { element } from "./dom.ts";
import { date } from "./format.ts";

export type Draft = Pick<
  Photo,
  "title" | "place" | "note" | "album" | "expires"
>;

export function editDraft(
  photo: Photo<Blob>,
  initial: Draft,
  albums: readonly Album[],
  createAlbum: (draft: Draft) => void,
) {
  const group = element<HTMLSelectElement>("#group");
  const duration = element<HTMLSelectElement>("#days");
  const title = element<HTMLInputElement>("#title");
  const place = element<HTMLInputElement>("#place");
  const note = element<HTMLTextAreaElement>("#note");
  const save = element<HTMLButtonElement>("#save");
  const durationField = element("#duration-field");
  const expiryLabel = element("#expires");

  title.value = initial.title;
  place.value = initial.place;
  note.value = initial.note;
  group.value = initial.album?.id ?? "";

  function read(): Draft {
    return {
      title: title.value.trim(),
      place: place.value.trim(),
      note: note.value.trim(),
      album: albums.find(({ id }) => id === group.value) ?? null,
      expires: addedDeadline(photo.created, Number(duration.value)),
    };
  }

  function render() {
    const draft = read();
    const albumExpiry = draft.album?.expires;
    const expiry = photoDeadline(
      { created: photo.created, expires: draft.expires },
      draft.album,
    );
    const expired = isExpired(expiry, Date.now());
    durationField.hidden = albumExpiry !== undefined;
    save.disabled = expired;
    if (expired) expiryLabel.textContent = "Choisis une durée plus longue.";
    else {
      const prefix =
        albumExpiry === undefined
          ? "Suppression le "
          : expiry < albumExpiry
            ? "Limite de 30 jours le "
            : "Suppression avec l’album le ";
      expiryLabel.textContent = prefix + date(expiry);
    }
  }

  group.onchange = () =>
    group.value === "new" ? createAlbum(read()) : render();
  duration.onchange = render;
  render();
  return { read, render };
}
