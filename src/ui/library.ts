import { createReloadCoordinator } from "../pwa/reload.ts";
import type { Album, Photo } from "../domain/records.ts";
import type { Draft } from "./draft.ts";
import type { Tab } from "./navigation.ts";
import { track } from "../analytics/counter.ts";
import * as db from "../storage/library.ts";
import { compareLibraryTimes } from "../domain/library.ts";
import {
  addedDeadline,
  DAY,
  DEFAULT_DAYS,
  isExpired,
  MAX_DAYS,
  photoDeadline,
} from "../domain/retention.ts";
import { createCaptureSession } from "../features/capture.ts";
import { download, exportOriginals, original } from "../features/export.ts";
import {
  createPickerSession,
  importImages,
  saveImage,
} from "../features/import.ts";
import {
  activePhoto,
  bindDialog,
  close,
  dialog,
  onDialogClose,
  sheet,
} from "./dialog.ts";
import { button, element, escapeHTML } from "./dom.ts";
import { count, date, durationOptions, remaining } from "./format.ts";
import { renderGrid } from "./grid.ts";
import { icon } from "./icons.ts";
import { query, resetSearch, toggleSearch } from "./navigation.ts";
import { editDraft } from "./draft.ts";

const grid = element("#grid");
const uid = () => crypto.randomUUID();

let searchStarted = false;
let photos: Photo<Blob>[] = [];
let albums: Album[] = [];
let group: string | null = null;
let tab: Tab = "photos";
let duration = DEFAULT_DAYS;
let order = 0;
let timer: ReturnType<typeof setTimeout> | undefined;
let toastTimer: ReturnType<typeof setTimeout> | undefined;
let toastId: string | null | undefined;
const album = () => albums.find((a) => a.id === group);
const members = (id: string | null) => photos.filter((p) => p.album?.id === id);
const channel =
  "BroadcastChannel" in window ? new BroadcastChannel("lumos") : null;
function render() {
  renderGrid({
    photos,
    albums,
    current: album(),
    duration,
    tab,
    byTime: (a, b) => compareLibraryTimes(order, a, b),
    openAlbum: (id) => navigate("albums", id),
    openPhoto: detail,
    exportAlbum: () => protect(exportAlbum),
    manageAlbum: manage,
  });
}
function navigate(view: Tab, id: string | null = null) {
  tab = view;
  group = id;
  searchStarted = false;
  resetSearch();
  render();
}
async function refresh(broadcast = false) {
  const { live, groups } = await db.snapshot();
  photos = live;
  albums = groups;
  if (group && !album()) {
    group = null;
    if (document.querySelector("video, #system")) {
      close();
      toast("Cet album a expiré ou a été supprimé.");
    }
  }
  if (activePhoto && !photos.some((p) => p.id === activePhoto)) close();
  if (toastId && !photos.some((p) => p.id === toastId))
    element("#toast").hidden = true;
  render();
  if (broadcast) channel?.postMessage("refresh");
  clearTimeout(timer);
  scheduleCleanup();
}
function scheduleCleanup() {
  const next = [...photos, ...albums].reduce(
    (time, p) => Math.min(time, p.expires ?? Infinity),
    Infinity,
  );
  timer = setTimeout(
    () => {
      const now = Date.now();
      if (
        isExpired(next, now) ||
        albums.some(
          (a) =>
            a.expires === undefined &&
            isExpired(addedDeadline(a.created, MAX_DAYS), now) &&
            !members(a.id).length,
        )
      ) {
        refresh().catch(failure);
      } else {
        // Update countdowns in place to preserve keyboard focus.
        grid.querySelectorAll<HTMLElement>("[data-remaining]").forEach((el) => {
          el.textContent = "Encore " + remaining(Number(el.dataset.remaining));
        });
        scheduleCleanup();
      }
    },
    Math.max(1, Math.min(60000, next - Date.now())),
  );
}
function toast(message: string, id?: string | null) {
  clearTimeout(toastTimer);
  toastId = id;
  const el = element("#toast");
  el.hidden = false;
  el.textContent = message;
  if (id) {
    const edit = document.createElement("button");
    edit.textContent = "Préciser";
    edit.onclick = () => detail(id);
    el.append(edit);
  }
  toastTimer = setTimeout(() => (el.hidden = true), 5500);
}
function failure(err: unknown) {
  const name = err instanceof Error ? err.name : undefined;
  console.error(name);
  const message =
    name === "QuotaExceededError"
      ? "Stockage plein. Libère de la place puis réessaie."
      : "Opération impossible. Vérifie le stockage local et réessaie.";
  if (dialog.open) {
    element("#error").hidden = false;
    element("#error").textContent = message;
  } else toast(message);
}
const version = element<HTMLMetaElement>('meta[name="lumos-version"]').content;
const privacyText =
  "Tes photos et tes notes sont stockées localement dans ce navigateur, sur cet appareil. Lumos ne les envoie à aucun serveur et ne les synchronise pas. Elles ne sont donc pas disponibles sur tes autres appareils.";
function help() {
  track("help_open");
  sheet(
    "À quoi sert Lumos ?",
    `<p>Tu prends parfois une photo juste pour retenir une information ? Lumos la garde quelques heures ou quelques jours, puis l’efface automatiquement.</p>
    <ul class="uses">
      <li><img src="parking.svg" alt="">Retrouver ta voiture au parking</li>
      <li><img src="keys.svg" alt="">Retenir ton numéro de casier</li>
      <li><img src="hills.jpg" alt="">Faire l’état des lieux d’un logement ou d’une voiture de location</li>
    </ul>
    <p>Dans Photos, garde un cliché de 1 heure à 30 jours. Par défaut, il s’efface après 3 jours. La recherche inclut aussi les photos des albums.</p>
    <p>Dans Albums, crée un album puis touche « Prise en série » pour enchaîner les photos. Elles s’effacent avec l’album.</p>
    <div class="local"><h3>${icon("lock")} Sur cet appareil uniquement</h3><p>${privacyText}</p></div>
    <button class="dark" id="ok">Compris</button>`,
  );
  element("#ok").onclick = close;
}
const android = /Android/i.test(navigator.userAgent);
function installationGuide() {
  track("install_guide");
  const steps = android
    ? `<li>Dans Chrome, ouvre le menu <strong>⋮</strong>.</li>
       <li>Choisis <strong>Ajouter à l’écran d’accueil</strong>.</li>
       <li>Confirme avec <strong>Installer</strong> ou <strong>Ajouter</strong>.</li>`
    : `<li>Dans Safari, touche <strong>Partager</strong>. Selon la disposition, ouvre d’abord le menu <strong>…</strong>.</li>
       <li>Choisis <strong>Sur l’écran d’accueil</strong>.</li>
       <li>Active <strong>Ouvrir comme app web</strong> si proposé, puis touche <strong>Ajouter</strong>.</li>`;
  sheet(
    "Lumos sur ton écran d’accueil",
    `
    <ol class="steps">${steps}</ol>
    <div class="local"><h3>${icon("lock")} Avant ta première photo</h3>
    <p>Ouvre Lumos depuis sa nouvelle icône avec une connexion internet. L’app peut avoir son propre stockage. Les photos prises dans le navigateur peuvent rester uniquement dans celui-ci.</p></div>
    <button class="dark" id="ok">Compris</button>`,
  );
  element("#ok").onclick = close;
}
function offerInstallation() {
  if (
    window.top !== window ||
    (navigator as Navigator & { standalone?: boolean }).standalone ||
    !matchMedia("(display-mode: browser)").matches
  )
    return;
  if (
    !/iPhone|iPad|iPod|Android/i.test(navigator.userAgent) &&
    !matchMedia("(pointer: coarse) and (max-width: 740px)").matches
  )
    return;
  const card = element("#install");
  card.hidden = false;
  function dismiss(event: Event) {
    if (
      event.type === "click" &&
      (!(event.target instanceof Element) ||
        !event.target.closest("button,input"))
    )
      return;
    card.hidden = true;
    document.removeEventListener("click", dismiss, true);
    window.removeEventListener("appinstalled", dismiss);
  }
  element("#install-guide").onclick = installationGuide;
  document.addEventListener("click", dismiss, true);
  window.addEventListener("appinstalled", dismiss);
}
function privacy() {
  sheet(
    "Stockage et confidentialité",
    `<h3>Stockage local</h3>
  <p>${privacyText}</p>
  <p>Effacer les données du site, quitter la navigation privée ou manquer d’espace peut entraîner leur perte.</p>
  <p>Exporte les originaux importants. Les copies exportées et les photos de ta galerie restent intactes.</p>
  <h3>Mesure d’audience</h3>
  <p>En ligne, GoatCounter compte les visites et les actions liées aux photos, aux albums, à la recherche, aux durées et aux guides. Seul le type d’action est transmis, sans photo, nom d’album, mot recherché ni autre saisie. La connexion communique aussi ton adresse IP et des informations techniques sur ton navigateur.</p>
  <button class="dark" id="ok">Fermer</button>`,
  );
  element("#ok").onclick = close;
}
function settings(brief = false) {
  sheet(
    brief ? "Durée par défaut" : "Réglages",
    `<label>Conservation des photos hors album<select id="default">${durationOptions(duration)}</select></label>
  <small>La durée s’applique aux prochains ajouts. Les photos expirées sont supprimées à la prochaine ouverture si Lumos est fermé.</small>
  ${
    brief
      ? '<button class="dark" id="ok">Terminé</button>'
      : `<div class="options">
    <button id="storage-info">${icon("lock")}Stockage et confidentialité${icon("next")}</button>
    <button id="install-info">${icon("download")}Installer Lumos${icon("next")}</button>
  </div>
  <div class="version-row"><strong>Version ${escapeHTML(version)}</strong>
  <button id="force-update">Forcer la mise à jour</button></div>
  <small id="update-status" role="status" hidden></small>
  <small id="offline"></small>`
  }`,
  );
  if (!brief) {
    function openOption(view: () => void, id: string) {
      view();
      element("#ok").textContent = "Retour aux réglages";
      element("#ok").onclick = () => {
        settings();
        element(id).focus();
      };
    }
    element("#storage-info").onclick = () =>
      openOption(privacy, "#storage-info");
    element("#install-info").onclick = () =>
      openOption(installationGuide, "#install-info");
    element<HTMLButtonElement>("#force-update").onclick = forceUpdate;
    element("#offline").textContent = navigator.serviceWorker?.controller
      ? "Application disponible hors connexion."
      : "Connexion nécessaire pour finaliser l’installation hors ligne.";
  } else element("#ok").onclick = close;
  const select = element<HTMLSelectElement>("#default");
  select.onchange = async () => {
    const n = Number(select.value);
    await db.put("preferences", "days", n);
    if (duration !== n) track("retention_changed");
    duration = n;
    channel?.postMessage("refresh");
    render();
  };
}
function createAlbum(callback?: (album: Album) => void, cancel?: () => void) {
  sheet(
    "Créer un album",
    `<label>Nom de l’album<input id="name" maxlength="80" placeholder="Ex. Départ du gîte"></label>
  <label>Conserver l’album pendant<select id="albumDays">${durationOptions(duration)}</select></label>
  <small>Les photos expireront avec l’album, même si tu les ajoutes plus tard.</small>
  <button id="create" class="dark" disabled>Créer</button>`,
  );
  if (cancel) element("#close").onclick = cancel;
  const field = element<HTMLInputElement>("#name");
  field.focus();
  field.oninput = () =>
    (element<HTMLButtonElement>("#create").disabled = !field.value.trim());
  field.onkeydown = (e) => {
    if (e.key === "Enter") element<HTMLButtonElement>("#create").click();
  };
  const create = element<HTMLButtonElement>("#create");
  create.onclick = async () => {
    create.disabled = true;
    const created = Date.now();
    const a = {
      id: uid(),
      name: field.value.trim(),
      created,
      expires: addedDeadline(
        created,
        Number(element<HTMLSelectElement>("#albumDays").value),
      ),
    };
    await db.put("albums", a.id, a);
    track("album_created");
    await refresh(true);
    close();
    if (callback) callback(a);
    else navigate("albums", a.id);
  };
}
function confirmDelete(item: Album | Photo<Blob>, isAlbum = false) {
  sheet(
    isAlbum ? "Supprimer l’album ?" : "Supprimer cette photo ?",
    `<p>${isAlbum ? "L’album et toutes ses photos seront supprimés." : "La photo et ses informations seront supprimées."} Cette action est définitive.</p>
  <button class="pill danger" id="yes">Supprimer définitivement</button><button class="dark" id="no">Annuler</button>`,
    false,
    isAlbum ? null : item.id,
  );
  element("#no").onclick = () => (isAlbum ? close() : detail(item.id));
  element("#yes").onclick = async () => {
    await db.deleteItem(item.id, isAlbum);
    if (!isAlbum) track("photo_deleted");
    close();
    await refresh(true);
  };
}
function manage() {
  const a = album();
  if (!a) return;
  sheet(
    a.name,
    `<label>Durée depuis la création de l’album<select id="albumDays">${durationOptions(a.expires ? (a.expires - a.created) / DAY : duration)}</select></label>
  <p id="deadline"></p>
  <button class="dark" id="apply">Enregistrer</button>
  ${button("remove", "trash", "Supprimer l’album", "pill danger")}`,
  );
  const select = element<HTMLSelectElement>("#albumDays");
  const expiry = () => addedDeadline(a.created, Number(select.value));
  for (const opt of select.options)
    opt.disabled = isExpired(
      addedDeadline(a.created, Number(opt.value)),
      Date.now(),
    );
  if (select.selectedOptions[0].disabled) select.value = "30";
  const update = () => {
    element("#deadline").textContent =
      expiry() <= Date.now()
        ? "La limite de 30 jours est atteinte."
        : "L’album et ses photos seront supprimés le " +
          date(expiry()) +
          ". Chaque photo reste limitée à 30 jours depuis son ajout.";
    element<HTMLButtonElement>("#apply").disabled = expiry() <= Date.now();
  };
  select.onchange = update;
  update();
  element<HTMLButtonElement>("#apply").onclick = async () => {
    const next = expiry();
    await db.changeAlbumExpiry(a.id, next);
    if (next !== a.expires) track("retention_changed");
    close();
    await refresh(true);
  };
  element("#remove").onclick = () => confirmDelete(a, true);
}
async function exportAlbum() {
  const a = album();
  if (!a) return;
  const list = members(a.id);
  toast("Préparation des originaux…");
  try {
    const zip = await exportOriginals(list);
    download(zip, a.name + ".zip");
    toast("Archive ZIP prête");
  } catch {
    toast("Export impossible. Télécharge les photos séparément.");
  }
}
async function zoom(p: Photo<Blob>, draft: Draft) {
  const file = await original(p);
  sheet(
    p.title || date(p.created),
    '<img alt="Photo en grand"><button class="circle" id="return" aria-label="Retour">' +
      icon("back") +
      "</button>",
    true,
    p.id,
  );
  const url = URL.createObjectURL(file);
  onDialogClose(() => URL.revokeObjectURL(url));
  element<HTMLImageElement>("#panel img").src = url;
  element("#return").onclick = element("#close").onclick = () =>
    detail(p.id, draft);
}
function detail(id: string, draft?: Draft) {
  const p = photos.find((item) => item.id === id);
  if (!p || p.expires <= Date.now()) return refresh();
  const data = draft || p;
  sheet(
    "Photo",
    `<button id="zoom" aria-label="Agrandir la photo"><img class="preview" alt=""></button>
  <div class="row"><small class="grow">Ajouté le ${date(p.created)}</small>${button("download", "download", "Exporter l’original")}${button("delete", "trash", "Supprimer")}</div>
  <label>Objet ou titre<input id="title" maxlength="120" placeholder="Ex. Clés de secours"></label>
  <label>Emplacement<input id="place" maxlength="200" placeholder="Ex. Tiroir du bureau"></label>
  <label>Note<textarea rows="2" id="note" maxlength="4000"></textarea></label>
  <label>Album<select id="group"><option value="">Sans album</option>${albums.map((a) => `<option value="${a.id}">${escapeHTML(a.name)}</option>`).join("")}<option value="new">+ Créer un album</option></select></label>
  <label id="duration-field">Durée depuis l’ajout<select id="days">${durationOptions(data.album?.expires ? duration : (data.expires - p.created) / DAY)}</select></label>
  <small id="expires"></small><button class="dark" id="save">Enregistrer</button>`,
    false,
    id,
  );
  const url = URL.createObjectURL(p.thumb);
  onDialogClose(() => URL.revokeObjectURL(url));
  element<HTMLImageElement>(".preview").src = url;
  const { read: edits, render: update } = editDraft(
    p,
    data,
    albums,
    (draft) => {
      createAlbum(
        (a) => detail(id, { ...draft, album: a }),
        () => detail(id, { ...draft, album: data.album }),
      );
    },
  );
  element("#zoom").onclick = () => zoom(p, edits());
  element("#delete").onclick = () => confirmDelete(p);
  element("#download").onclick = async () => {
    download(await original(p), p.name);
    track("photo_export");
  };
  element("#save").onclick = async () => {
    const changes = edits();
    if (
      isExpired(photoDeadline({ ...p, ...changes }, changes.album), Date.now())
    )
      return update();
    if ((await db.patchPhoto(id, changes)) === "stale") {
      close();
      await refresh();
      toast("Cette photo ou l’album choisi n’est plus disponible.");
      return;
    }
    if (!changes.album?.expires && changes.expires !== p.expires)
      track("retention_changed");
    close();
    await refresh(true);
    if (changes.album && changes.album.id !== p.album?.id)
      toast("Photo déplacée dans « " + changes.album.name + " »");
  };
}

async function add(
  files: File[],
  target: Album | null,
  retention: number,
  source: "import" | "camera" = "camera",
) {
  if (!files.length) return;
  if (files.length > 1) toast("Import de " + count(files.length) + "…");
  const { saved, full } = await importImages(files, { target, retention });
  await refresh(true);
  if (saved.length) {
    track(source === "import" ? "photo_import" : "photo_saved");
    if (!target || albums.some((a) => a.id === target.id))
      navigate(target ? "albums" : "photos", target?.id);
  }
  if (full)
    toast(
      saved.length +
        " sur " +
        files.length +
        " enregistrée(s). Stockage plein.",
    );
  else if (saved.length !== files.length)
    toast(
      saved.length +
        " sur " +
        files.length +
        " enregistrée(s). Vérifie le format et l’espace disponible.",
    );
  else
    toast(
      saved.length === 1
        ? "Photo enregistrée"
        : count(saved.length) + " enregistrées",
      saved.length === 1 ? saved[0] : null,
    );
}
function fallback() {
  sheet(
    "Appareil photo indisponible",
    `<p>Autorise la caméra dans les réglages du navigateur ou utilise le sélecteur système. Celui-ci peut aussi conserver une copie dans ta galerie.</p>${button("system", "camera", "Ouvrir le sélecteur", "dark")}`,
  );
  element("#system").onclick = () => {
    close();
    element<HTMLInputElement>("#native").click();
  };
}
async function camera(
  facing: "environment" | "user" = "environment",
  series: { saved: number; thumb?: Blob } = { saved: 0 },
) {
  if (!navigator.mediaDevices?.getUserMedia) return fallback();
  const target = album(),
    retention = duration;
  sheet(
    target?.name || "Prendre une photo",
    `<video autoplay muted playsinline></video>
    ${target ? '<div id="series-status" role="status"></div>' : ""}
    <div class="controls">${target ? '<img id="latest" alt="Dernière photo enregistrée">' : button("pick", "image", "Importer")}<button class="shutter" aria-label="Déclencher" disabled></button>${button("flip", "flip", "Changer de caméra")}</div>`,
    true,
  );
  const video = element<HTMLVideoElement>("video"),
    shutter = element<HTMLButtonElement>(".shutter"),
    flip = element<HTMLButtonElement>("#flip");
  const session = createCaptureSession(video);
  function showSeries() {
    element("#series-status").textContent = series.saved
      ? count(series.saved) + " enregistrée" + (series.saved > 1 ? "s" : "")
      : "Chaque photo sera enregistrée dans cet album.";
    if (series.thumb)
      session.showPreview(element<HTMLImageElement>("#latest"), series.thumb);
  }
  onDialogClose(() => {
    session.stop();
    // Rebuild the grid once when leaving the viewfinder, not after every shot.
    if (series.saved) refresh().catch(failure);
  });
  if (target) {
    dialog.classList.add("series");
    element("#close").textContent = "Terminé";
    element("#close").setAttribute("aria-label", "Terminé");
    element("#close").title = "Terminé";
    showSeries();
  } else
    element("#pick").onclick = () => {
      close();
      element<HTMLInputElement>("#files").click();
    };
  flip.onclick = () =>
    camera(facing === "environment" ? "user" : "environment", series);
  try {
    if (await session.start(facing)) shutter.disabled = false;
  } catch {
    if (video.isConnected) fallback();
    return;
  }
  shutter.onclick = () =>
    protect(async () => {
      shutter.disabled = flip.disabled = true;
      element("#error").hidden = true;
      if (target) element("#series-status").textContent = "Enregistrement…";
      try {
        await session.take(!!target, async (file, thumb) => {
          if (!target) {
            if (video.isConnected) close();
            await add([file], null, retention);
            return;
          }
          await saveImage(file, { target, retention }, thumb);
          track("photo_saved");
          channel?.postMessage("refresh");
          series.saved++;
          series.thumb = thumb;
          if (video.isConnected) showSeries();
          else await refresh();
        });
      } catch (error) {
        if (target && video.isConnected)
          element("#series-status").textContent = "Photo non enregistrée.";
        failure(error);
      } finally {
        shutter.disabled = flip.disabled = false;
      }
    });
}

// An update must wait for the system picker and pending writes.
const picker = createPickerSession();
let operations = 0;
const updates = createReloadCoordinator(
  () => ({
    hidden: document.hidden,
    picker: picker.isOpen,
    operation: operations > 0,
    dialog: dialog.open,
    album: group !== null,
    search: Boolean(query.value) || document.activeElement === query,
    notification: !element("#toast").hidden,
  }),
  () => location.reload(),
);
async function protect<T>(task: () => Promise<T>) {
  operations++;
  try {
    return await task();
  } finally {
    operations--;
    updates.schedule();
  }
}
function bind() {
  const nativeCamera =
    android ||
    /iPhone|iPad|iPod/.test(navigator.userAgent) ||
    (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1);
  element("#capture").onclick = () => {
    track("camera_open");
    if (group) {
      if (query.value) navigate("albums", group);
      camera();
    } else if (nativeCamera) element<HTMLInputElement>("#native").click();
    else camera();
  };
  element("#import").onclick = () =>
    element<HTMLInputElement>("#files").click();
  for (const input of [
    element<HTMLInputElement>("#files"),
    element<HTMLInputElement>("#native"),
  ]) {
    input.onclick = () =>
      picker.open({ target: album() || null, retention: duration });
    input.oncancel = () => {
      picker.cancel();
      updates.schedule();
    };
    input.onchange = () => {
      const files = [...(input.files ?? [])];
      const { target, retention } = picker.finish({
        target: album() || null,
        retention: duration,
      });
      input.value = "";
      protect(() =>
        add(
          files,
          target,
          retention,
          input.id === "files" ? "import" : "camera",
        ),
      );
    };
  }
  element("#photos").onclick = () => navigate("photos");
  element("#albums").onclick = () => navigate("albums");
  element("#back").onclick = () => navigate("albums");
  element("#new").onclick = () => createAlbum();
  element("#help").onclick = help;
  element("#privacy").onclick = privacy;
  element("#settings").onclick = () => settings();
  element("#duration").onclick = () => (album() ? manage() : settings(true));
  element("#find").onclick = () => {
    if (!toggleSearch()) {
      searchStarted = false;
      render();
    }
  };
  query.oninput = () => {
    if (query.value.trim() && !searchStarted) track("search");
    searchStarted = !!query.value.trim();
    render();
  };
  element("#sort").onclick = () => {
    const names = ["Plus récents", "Plus anciens", "Expiration proche"];
    sheet(
      "Trier par",
      names
        .map(
          (name, i) =>
            `<button class="pill" data-order="${i}">${i === order ? icon("check") : ""}${name}</button>`,
        )
        .join(""),
    );
    document.querySelectorAll<HTMLElement>("[data-order]").forEach(
      (b) =>
        (b.onclick = () => {
          order = Number(b.dataset.order);
          close();
          render();
        }),
    );
  };
  const resume = async () => {
    duration = (await db.read("preferences", "days")) || DEFAULT_DAYS;
    await refresh();
  };
  if (channel) channel.onmessage = resume;
  window.onpageshow = resume;
  document.onvisibilitychange = () => {
    if (document.hidden) {
      if (document.querySelector("video")) close();
    } else resume();
  };
}
window.onunhandledrejection = (e) => failure(e.reason);
function waitForActivation(worker: ServiceWorker) {
  return new Promise<void>((resolve, reject) => {
    const timeout = setTimeout(() => finish(false), 30000);
    function finish(success: boolean) {
      clearTimeout(timeout);
      worker.removeEventListener("statechange", check);
      if (success) resolve();
      else reject(new Error("Mise à jour non activée"));
    }
    function check() {
      if (worker.state === "activated") finish(true);
      else if (worker.state === "redundant") finish(false);
    }
    worker.addEventListener("statechange", check);
    check();
  });
}
async function forceUpdate() {
  const button = element<HTMLButtonElement>("#force-update"),
    status = element("#update-status");
  status.hidden = false;
  if (import.meta.env.DEV || !navigator.onLine || !navigator.serviceWorker) {
    status.textContent =
      "Mise à jour indisponible. Vérifie ta connexion internet.";
    return;
  }
  if (picker.isOpen || operations) {
    status.textContent =
      "Termine l’opération en cours avant de relancer la mise à jour.";
    return;
  }
  button.disabled = true;
  status.textContent =
    "Téléchargement de Lumos… Tes photos restent sur cet appareil.";
  try {
    // A unique worker URL requests a fresh cache at the current version.
    const registration = await navigator.serviceWorker.register(
      "./sw.js?refresh=" + uid(),
      { updateViaCache: "none" },
    );
    const worker =
      registration.installing || registration.waiting || registration.active;
    if (!worker) throw new Error("No update worker available");
    await waitForActivation(worker);
    // If settings closed while downloading, defer to the idle reload.
    updates.request(button);
  } catch {
    status.textContent =
      "Mise à jour impossible. La version actuelle reste disponible. Réessaie plus tard.";
    button.disabled = false;
  }
}
function enableUpdates() {
  const workers = navigator.serviceWorker;
  let controller = workers.controller;
  function checkController() {
    if (!workers.controller) return;
    // First installation claims the page without reloading it.
    if (controller && controller !== workers.controller) updates.request();
    controller = workers.controller;
    updates.schedule();
  }
  workers.addEventListener("controllerchange", checkController);
  // Reuse the active worker URL after manual refresh to avoid reinstalling it.
  const workerURL = new URL("./sw.js", location.href);
  const activeURL = controller && new URL(controller.scriptURL);
  if (activeURL?.pathname === workerURL.pathname)
    workerURL.search = activeURL.search;
  workers
    .register(workerURL.href, { updateViaCache: "none" })
    .then((registration) => {
      function check() {
        if (document.hidden) return;
        checkController();
        if (navigator.onLine && !registration.installing) {
          registration.update().catch(() => {}); // Retry the next time the connection becomes available.
        }
      }
      document.addEventListener("visibilitychange", check);
      window.addEventListener("online", check);
      window.addEventListener("pageshow", (event) => {
        if (event.persisted) check();
      });
      for (const event of ["pointerdown", "keydown", "scroll"]) {
        document.addEventListener(event, updates.schedule, { passive: true });
      }
      setInterval(check, 15 * 60 * 1000);
      if (controller) check();
    })
    .catch(() => toast("Installation hors connexion impossible."));
}
export async function startLibrary() {
  bindDialog();
  document
    .querySelectorAll<HTMLElement>("[data-icon]")
    .forEach((el) =>
      el.insertAdjacentHTML("afterbegin", icon(el.dataset.icon)),
    );
  if (import.meta.env.PROD && "serviceWorker" in navigator) enableUpdates();
  try {
    const firstVisit = await db.openDB();
    duration = (await db.read("preferences", "days")) || DEFAULT_DAYS;
    await refresh();
    bind();
    if (firstVisit) offerInstallation();
  } catch {
    element("main").innerHTML =
      "<h2>Stockage local indisponible</h2><p>Autorise les données du site puis recharge Lumos. Aucune photo ne peut être enregistrée pour le moment.</p>";
  }
}
