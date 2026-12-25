import { matchesPhoto, matchesTerms, searchTerms } from "../domain/library.ts";
import type { Album, Photo } from "../domain/records.ts";
import { button, element, escapeHTML } from "./dom.ts";
import { count, date, days, remaining } from "./format.ts";
import { icon } from "./icons.ts";
import { query } from "./navigation.ts";
import type { Tab } from "./navigation.ts";

interface View {
  photos: Photo<Blob>[];
  albums: Album[];
  current?: Album;
  duration: number;
  tab: Tab;
  byTime(
    a: { created: number; expires?: number },
    b: { created: number; expires?: number },
  ): number;
  openAlbum(id: string): void;
  openPhoto(id: string): void;
  exportAlbum(): void;
  manageAlbum(): void;
}

const grid = element("#grid");
const bar = element("#bar");
let urls: string[] = [];

function card(photo?: Photo<Blob>) {
  const item = document.createElement("button");
  item.className = "card";
  if (photo) {
    const url = URL.createObjectURL(photo.thumb);
    urls.push(url);
    item.innerHTML = `<img loading="lazy" src="${url}" alt="">`;
  } else item.innerHTML = '<div class="cover">' + icon("album") + "</div>";
  return item;
}

export function renderGrid(view: View) {
  for (const url of urls) URL.revokeObjectURL(url);
  urls = [];

  const { current, tab, duration, albums, byTime } = view;
  const inAlbums = tab === "albums" && !current;
  const search = query.value.trim();
  const terms = searchTerms(search);
  const photos = view.photos;
  photos.sort(byTime);

  element(".hero").classList.toggle("in-album", !!current);
  element("#back").hidden = !current;
  element("h1").textContent =
    current?.name || (inAlbums ? "Mes albums" : "Photos éphémères");
  element("#capture").hidden =
    element("#import").hidden =
    element("#duration").hidden =
      inAlbums;
  element("#capture span").textContent = current
    ? "Prise en série"
    : "Prendre une photo";
  element("#new").hidden = element("#series-tip").hidden = !inAlbums;
  element("#duration").innerHTML =
    icon("timer") +
    (current?.expires
      ? "Jusqu’au " + date(current.expires)
      : "Conserver " + days(duration)) +
    icon("down");

  for (const id of ["photos", "albums"])
    element("#" + id).setAttribute("aria-pressed", String(tab === id));
  const members = current
    ? photos.filter((photo) => photo.album?.id === current.id)
    : [];
  bar.replaceChildren();
  if (current) {
    bar.innerHTML =
      "<h2>" +
      count(members.length) +
      "</h2>" +
      button("export", "download", "Exporter les originaux") +
      button("manage", "more", "Gérer cet album");
    element<HTMLButtonElement>("#export").disabled = members.length === 0;
    element("#export").onclick = view.exportAlbum;
    element("#manage").onclick = view.manageAlbum;
  }

  grid.replaceChildren();
  if (inAlbums) {
    const summaries = albums
      .map((album) => {
        const list = photos.filter((photo) => photo.album?.id === album.id);
        const expires =
          album.expires ??
          list.reduce((next, photo) => Math.min(next, photo.expires), Infinity);
        return { ...album, cover: list[0], count: list.length, expires };
      })
      .sort(byTime);
    element("#sort").hidden = summaries.length < 2;
    for (const album of summaries) {
      if (!matchesTerms(album.name, terms)) continue;
      const item = card(album.cover);
      item.innerHTML +=
        "<b>" +
        escapeHTML(album.name) +
        "</b><small>" +
        count(album.count) +
        (album.expires < Infinity ? " · " + date(album.expires) : "") +
        "</small>";
      item.onclick = () => view.openAlbum(album.id);
      grid.append(item);
    }
  } else {
    const items = current
      ? members
      : search
        ? photos
        : photos.filter((photo) => !photo.album);
    element("#sort").hidden = items.length < 2;
    for (const photo of items) {
      if (!matchesPhoto(photo, date(photo.created), terms)) continue;
      const item = card(photo);
      item.innerHTML +=
        "<b>" +
        escapeHTML(photo.title || date(photo.created)) +
        "</b>" +
        (!current && photo.album
          ? "<span>" + escapeHTML(photo.album.name) + "</span>"
          : "") +
        (photo.place ? "<span>" + escapeHTML(photo.place) + "</span>" : "") +
        "<small>" +
        icon("timer") +
        `<span data-remaining="${photo.expires}">Encore ${remaining(photo.expires)}</span></small>`;
      item.onclick = () => view.openPhoto(photo.id);
      grid.append(item);
    }
  }

  if (!grid.children.length) {
    const [title, info] = search
      ? ["Aucun résultat", "Essaie un autre mot-clé."]
      : inAlbums
        ? [
            "Aucun album",
            "Un album permet de regrouper les photos d’un état des lieux et de les exporter ensemble.",
          ]
        : current
          ? [
              "Cet album est vide",
              "La prise en série permet d’enchaîner les photos sans quitter le viseur.",
            ]
          : [
              "Aucune photo",
              "Les photos prises ou importées hors album apparaîtront ici.",
            ];
    const illustration = tab === "albums" ? "empty-album.svg" : "empty.svg";
    grid.innerHTML = `<section class="empty"><img src="${illustration}" alt=""><h2>${title}</h2><p>${info}</p></section>`;
  }
}
