<script lang="ts">
  import { onMount, tick } from "svelte";
  import type { Attachment } from "svelte/attachments";
  import { prefersReducedMotion } from "svelte/motion";
  import AlbumForm from "../components/AlbumForm.svelte";
  import BackLink from "../components/BackLink.svelte";
  import ConfirmDelete from "../components/ConfirmDelete.svelte";
  import DurationSwitch from "../components/DurationSwitch.svelte";
  import Empty from "../components/Empty.svelte";
  import Icon from "../components/Icon.svelte";
  import Sheet from "../components/Sheet.svelte";
  import Thumbnail from "../components/Thumbnail.svelte";
  import type { Photo } from "../lib/db.ts";
  import { eraseImage } from "../lib/erase.ts";
  import { photoFileName, send, toFile } from "../lib/export.ts";
  import {
    describePhoto,
    formatCountdown,
    formatDateTime,
    formatMoment,
  } from "../lib/format.ts";
  import { library } from "../lib/library.svelte.ts";
  import { isSoon } from "../lib/retention.ts";
  import {
    listHref,
    photoHref,
    router,
    type PhotoList,
  } from "../lib/router.svelte.ts";
  import { toast } from "../lib/toast.svelte.ts";

  let { id, list }: { id: string; list: PhotoList } = $props();

  /** The photo being erased on screen, already deleted from storage. */
  let leaving = $state.raw<{ photo: Photo; photos: Photo[] } | null>(null);
  const kept = $derived(leaving?.photo.id === id ? leaving : null);
  const photo = $derived(library.photo(id) ?? kept?.photo);
  const album = $derived(library.album(photo?.albumId ?? null));
  const deadline = $derived(photo ? library.deadline(photo) : 0);
  const photos = $derived(kept?.photos ?? library.list(list));
  const index = $derived(photos.findIndex((item) => item.id === id));
  const previous = $derived(photos[index - 1]);
  const next = $derived(index >= 0 ? photos[index + 1] : undefined);
  /** The strip under the photo: at most this many on each side. */
  const REACH = 10;
  const strip = $derived(
    photos.length > 1 && index >= 0
      ? photos.slice(Math.max(0, index - REACH), index + REACH + 1)
      : [],
  );

  let file = $state.raw<File | null>(null);
  let url = $state("");
  let unreadable = $state(false);
  /** The original is on screen: until then, its thumbnail is. */
  let shown = $state(false);
  let zoomed = $state(false);
  let frame = $state<HTMLElement>();
  let image = $state<HTMLImageElement>();
  let erasing = $state(false);
  let sheet = $state<"note" | "move" | "album" | "delete" | null>(null);
  let note = $state("");
  let touchStart: { x: number; y: number } | null = null;
  const close = () => (sheet = null);

  // An earlier message is not about this photo, and would hide its note.
  onMount(() => toast.clear());

  // Loads the original. Depends on the id only: editing the note must not
  // reload the image.
  $effect(() => {
    const wanted = id;
    let current = true;
    let created = "";
    file = null;
    url = "";
    unreadable = false;
    shown = false;
    zoomed = false;
    library.original(wanted).then(
      (original) => {
        const source = library.photo(wanted);
        if (!current || !source) return;
        file = toFile(
          source,
          original,
          photoFileName(source.takenAt, original),
        );
        created = URL.createObjectURL(file);
        url = created;
      },
      () => {
        if (current) unreadable = true;
      },
    );
    return () => {
      current = false;
      if (created) URL.revokeObjectURL(created);
    };
  });

  async function toggleZoom() {
    zoomed = !zoomed;
    await tick();
    // From the corner, a photo with empty margins would be out of view.
    frame?.scrollTo(
      (frame.scrollWidth - frame.clientWidth) / 2,
      (frame.scrollHeight - frame.clientHeight) / 2,
    );
  }

  function go(target: Photo | undefined) {
    if (!target) return;
    const from = target === previous ? -1 : 1;
    router.replace(photoHref(list, target.id));
    if (prefersReducedMotion.current) return;
    frame?.animate(
      [{ transform: `translateX(${from * 3}rem)`, opacity: 0.4 }, {}],
      { duration: 220, easing: "cubic-bezier(0.2, 0.8, 0.2, 1)" },
    );
  }

  function describe(item: Photo): string {
    const label = describePhoto(item, library.deadline(item), library.now);
    if (item === previous) return `Photo précédente, ${label}`;
    return item === next ? `Photo suivante, ${label}` : label;
  }

  /** Brings the current photo to the middle of the strip. */
  const centre: Attachment<HTMLElement> = (item) => {
    const bar = item.closest("nav");
    if (!bar) return;
    bar.scrollLeft = item.offsetLeft - (bar.clientWidth - item.offsetWidth) / 2;
  };

  function backToList() {
    router.replace(listHref(list));
  }

  function openNote(current: Photo) {
    note = current.note;
    sheet = "note";
  }

  async function saveNote(event: SubmitEvent) {
    event.preventDefault();
    if (await library.setNote(id, note)) close();
  }

  async function move(albumId: string | null) {
    close();
    if (await library.movePhoto(id, albumId)) {
      const name = library.album(albumId)?.name ?? "Photos rapides";
      toast.show(`Photo déplacée dans «\u00a0${name}\u00a0».`);
      backToList();
    }
  }

  /** Breaks the photo into squares. Returns how to show it again. */
  async function eraseOnScreen(): Promise<() => void> {
    if (!image || !frame || prefersReducedMotion.current) return () => {};
    zoomed = false;
    await tick();
    return image && frame ? eraseImage(image, frame) : () => {};
  }

  /**
   * The deletion does not wait for the animation, during which the app can be
   * closed. The photo comes back if it was not deleted.
   */
  async function remove() {
    if (!photo) return;
    close();
    const removed = photo.id;
    leaving = { photo, photos };
    erasing = true;
    const [deleted, restore] = await Promise.all([
      library.deletePhoto(removed),
      eraseOnScreen(),
    ]);
    const { route } = router;
    const here = route.screen === "photo" && route.id === removed;
    if (deleted && here) return backToList();
    // Not deleted, or the user has left meanwhile.
    restore();
    leaving = null;
    erasing = false;
  }

  async function share() {
    if (!file) return;
    try {
      await send([file]);
    } catch {
      toast.show("Le partage a échoué. La photo est toujours dans Lumos.");
    }
  }

  function onkeydown(event: KeyboardEvent) {
    if (sheet || zoomed || erasing) return;
    // The arrows also choose a duration.
    if (event.target instanceof HTMLInputElement) return;
    if (event.key === "ArrowLeft") go(previous);
    if (event.key === "ArrowRight") go(next);
  }

  function ontouchstart(event: TouchEvent) {
    const [touch] = event.touches;
    const pinched = (visualViewport?.scale ?? 1) > 1;
    touchStart =
      touch && event.touches.length === 1 && !zoomed && !pinched
        ? { x: touch.clientX, y: touch.clientY }
        : null;
  }

  function ontouchend(event: TouchEvent) {
    const [touch] = event.changedTouches;
    if (!touch || !touchStart) return;
    const x = touch.clientX - touchStart.x;
    const y = touch.clientY - touchStart.y;
    touchStart = null;
    if (Math.abs(x) > 60 && Math.abs(x) > 2 * Math.abs(y)) {
      go(x > 0 ? previous : next);
    }
  }
</script>

<svelte:window {onkeydown} />

{#if photo}
  <main inert={erasing}>
    <h1 class="visually-hidden">Photo du {formatDateTime(photo.takenAt)}</h1>
    <div class="top">
      <BackLink href={listHref(list)} label="Fermer la photo" />
      <div class="title">
        <button
          class={{ missing: !photo.note }}
          onclick={() => openNote(photo)}
        >
          <span>{photo.note || "Ajouter une note"}</span>
          <Icon name="edit" />
        </button>
        <p class="muted">Prise {formatMoment(photo.takenAt, library.now)}</p>
      </div>
      <button
        class="icon-button"
        aria-label="Zoom"
        aria-pressed={zoomed}
        disabled={!url}
        onclick={toggleZoom}
      >
        <Icon name="zoom" />
      </button>
    </div>
    <!-- svelte-ignore a11y_no_static_element_interactions -->
    <!-- Touch shortcuts for the links of the strip and the zoom button. -->
    <div
      class={["image", { zoomed }]}
      bind:this={frame}
      ondblclick={toggleZoom}
      {ontouchstart}
      {ontouchend}
    >
      {#if !shown && !unreadable}<Thumbnail bytes={photo.thumb} />{/if}
      {#if unreadable}
        <p role="alert">Impossible d’afficher cette photo.</p>
      {:else if url}
        <img
          bind:this={image}
          src={url}
          alt={photo.note || "Photo sans note"}
          class={{ loading: !shown }}
          onload={() => (shown = true)}
          onerror={() => (unreadable = true)}
        />
      {/if}
    </div>
    <div class="details">
      {#if strip.length}
        <nav aria-label="Photos voisines">
          {#each strip as item (item.id)}
            {const current = $derived(item.id === id)}
            <a
              href={photoHref(list, item.id)}
              aria-label={describe(item)}
              aria-current={current ? "true" : undefined}
              {@attach current && centre}
              onclick={(event) => {
                event.preventDefault();
                go(item);
              }}
            >
              <Thumbnail bytes={item.thumb} />
            </a>
          {/each}
        </nav>
      {/if}
      <p class="remaining">
        <span>
          S’efface dans
          <span class="muted date">{formatMoment(deadline, library.now)}</span>
        </span>
        <b class={{ soon: isSoon(deadline, library.now, !!album) }}>
          {formatCountdown(deadline, library.now)}
        </b>
      </p>
      {#if album}
        <p class="album">
          <Icon name="albums" />
          <span>
            <strong>{album.name}</strong>
            <span class="muted">Elle s’efface avec l’album.</span>
          </span>
        </p>
      {:else}
        <div class="duration">
          <span>Durée</span>
          <DurationSwitch
            label="Durée"
            value={deadline - photo.addedAt}
            start={photo.addedAt}
            now={library.now}
            onselect={(duration) => library.setPhotoDuration(id, duration)}
          />
        </div>
      {/if}
      <div class="tools">
        <button disabled={!file} onclick={share}>
          <Icon name="share" /> Partager
        </button>
        <button onclick={() => (sheet = "move")}>
          <Icon name="folder" /> Déplacer
        </button>
        <button onclick={() => (sheet = "delete")}>
          <Icon name="trash" /> Supprimer
        </button>
      </div>
    </div>
  </main>

  {#if sheet === "note"}
    <Sheet title="Note" onclose={close}>
      <form class="stack" onsubmit={saveNote}>
        <textarea
          class="field"
          aria-label="Note"
          rows="4"
          maxlength="1000"
          bind:value={note}></textarea>
        <button class="button primary">Enregistrer</button>
      </form>
    </Sheet>
  {:else if sheet === "move"}
    <Sheet title="Déplacer la photo" onclose={close}>
      {#if photo.albumId}
        <button class="button" onclick={() => move(null)}>
          Photos rapides
        </button>
      {/if}
      {#each library.albums.filter((a) => a.id !== photo.albumId) as target (target.id)}
        <button class="button" onclick={() => move(target.id)}>
          {target.name}
        </button>
      {/each}
      <button class="button" onclick={() => (sheet = "album")}>
        <Icon name="plus" /> Nouvel album
      </button>
    </Sheet>
  {:else if sheet === "album"}
    <AlbumForm onclose={close} oncreated={move} />
  {:else if sheet === "delete"}
    <ConfirmDelete
      title="Supprimer la photo&nbsp;?"
      message="Elle sera définitivement supprimée de Lumos."
      onconfirm={remove}
      onclose={close}
    />
  {/if}
{:else}
  <main class="gone">
    <Empty title="Cette photo n’existe plus">
      <p>Elle s’est effacée ou tu l’as supprimée.</p>
      <a class="button" href={listHref(list)}>Retour</a>
    </Empty>
  </main>
{/if}

<style>
  main {
    position: fixed;
    inset: 0;
    display: grid;
    grid-template: auto minmax(0, 1fr) auto / minmax(0, 1fr);
    background: var(--paper);
  }

  main.gone {
    position: static;
    min-height: 100dvh;
    grid-template: none;
    align-content: center;
  }

  .top {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 0.5rem;
    padding: calc(0.5rem + env(safe-area-inset-top)) 1rem 0.5rem;
  }

  .title {
    min-width: 0;
    font-size: 0.875rem;
    text-align: center;
  }

  .title button,
  .tools button {
    border: 0;
    background: none;
    cursor: pointer;
  }

  .title button {
    --icon-size: 1rem;
    display: inline-flex;
    align-items: center;
    gap: 0.4rem;
    position: relative;
    max-width: 100%;
    padding: 0 0.25rem;
    font-size: 1.0625rem;
    font-weight: 600;
    line-height: 1.2;
  }

  /* A comfortable target, that extends over the date. */
  .title button::after {
    content: "";
    position: absolute;
    inset: -0.5rem 0 -1.25rem;
  }

  .title button > :global(svg) {
    color: var(--muted);
  }

  .title .missing {
    color: var(--muted);
  }

  /* A longer note is read in full in its sheet. */
  .title button span {
    display: -webkit-box;
    overflow: hidden;
    -webkit-box-orient: vertical;
    -webkit-line-clamp: 2;
    line-clamp: 2;
  }

  [aria-pressed="true"] {
    background: var(--action);
    color: var(--on-action);
  }

  .image {
    position: relative;
    display: grid;
    overflow: hidden;
  }

  .image p {
    place-self: center;
  }

  .image :global(img) {
    grid-area: 1 / 1;
    width: 100%;
    height: 100%;
    min-height: 0;
    object-fit: contain;
  }

  .image .loading {
    opacity: 0;
  }

  .image.zoomed {
    overflow: auto;
  }

  .image.zoomed img {
    width: 300%;
    height: 300%;
  }

  .details {
    display: grid;
    gap: 0.75rem;
    width: min(100%, 40rem);
    max-height: 55dvh;
    margin: 0 auto;
    padding: 0.625rem 0 max(0.5rem, env(safe-area-inset-bottom));
    overflow: auto;
  }

  .details > :not(nav) {
    margin-inline: 1.25rem;
  }

  nav {
    position: relative;
    display: flex;
    gap: 4px;
    overflow-x: auto;
    scrollbar-width: none;
  }

  nav a {
    flex: none;
    width: 2.75rem;
    height: 3.25rem;
    overflow: hidden;
    border-radius: 0.75rem;
    opacity: 0.62;
  }

  nav a:first-child {
    margin-left: auto;
  }

  nav a:last-child {
    margin-right: auto;
  }

  nav a[aria-current] {
    width: 3.5rem;
    opacity: 1;
  }

  /* The outer margins centre a short strip. */
  nav a[aria-current]:not(:first-child) {
    margin-left: 0.375rem;
  }

  nav a[aria-current]:not(:last-child) {
    margin-right: 0.375rem;
  }

  nav a:focus-visible {
    outline-offset: -3px;
    opacity: 1;
  }

  .remaining {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 0.75rem;
    font-weight: 600;
  }

  .date {
    display: block;
    font-size: 0.9375rem;
    font-weight: 400;
  }

  .date::first-letter {
    text-transform: uppercase;
  }

  b {
    flex: none;
    font-family: var(--display);
    padding: 0.05em 0.35em 0.1em;
    border-radius: 0.4em;
    background: var(--fill);
    font-size: 2rem;
    letter-spacing: -0.035em;
    line-height: 1.15;
    white-space: nowrap;
  }

  b.soon {
    background: var(--soon);
    color: var(--on-soon);
  }

  .album {
    display: flex;
    align-items: center;
    gap: 0.75rem;
    min-width: 0;
  }

  .album strong {
    display: -webkit-box;
    overflow: hidden;
    -webkit-box-orient: vertical;
    -webkit-line-clamp: 2;
    line-clamp: 2;
  }

  .album .muted {
    font-size: 0.9375rem;
  }

  .duration {
    display: grid;
    grid-template-columns: auto minmax(0, 1fr);
    align-items: center;
    gap: 1rem;
    font-weight: 600;
  }

  .tools {
    display: grid;
    grid-template-columns: repeat(3, minmax(0, 1fr));
  }

  .tools button {
    display: grid;
    justify-items: center;
    align-content: center;
    gap: 0.2rem;
    min-height: 3.5rem;
    padding: 0;
    font-size: 0.8125rem;
    font-weight: 600;
  }

  .tools button:disabled {
    opacity: 0.45;
    cursor: default;
  }

  /* A phone on its side: the photo keeps the full height. */
  @media (orientation: landscape) and (max-height: 30rem) {
    main {
      grid-template: auto minmax(0, 1fr) / minmax(0, 1fr) min(22rem, 50%);
    }

    .image {
      grid-area: 1 / 1 / -1 / 2;
    }

    .top {
      grid-area: 1 / 2;
    }

    .details {
      max-height: none;
      align-content: start;
    }
  }
</style>
