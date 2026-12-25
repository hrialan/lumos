<script lang="ts">
  import { tick } from "svelte";
  import BackLink from "../components/BackLink.svelte";
  import ConfirmDelete from "../components/ConfirmDelete.svelte";
  import DurationPicker from "../components/DurationPicker.svelte";
  import Empty from "../components/Empty.svelte";
  import Icon from "../components/Icon.svelte";
  import Sheet from "../components/Sheet.svelte";
  import type { Photo } from "../lib/db.ts";
  import { photoFileName, send, toFile } from "../lib/export.ts";
  import {
    formatDateTime,
    formatMoment,
    formatRemainingInWords,
  } from "../lib/format.ts";
  import { library } from "../lib/library.svelte.ts";
  import { QUICK_DURATIONS } from "../lib/retention.ts";
  import {
    listHref,
    photoHref,
    router,
    type PhotoList,
  } from "../lib/router.svelte.ts";
  import { toast } from "../lib/toast.svelte.ts";

  let { id, list }: { id: string; list: PhotoList } = $props();

  const photo = $derived(library.photo(id));
  const album = $derived(library.album(photo?.albumId ?? null));
  const ids = $derived(library.list(list).map((item) => item.id));
  const index = $derived(ids.indexOf(id));
  const previous = $derived(index > 0 ? ids[index - 1] : undefined);
  const next = $derived(index >= 0 ? ids[index + 1] : undefined);

  let file = $state.raw<File | null>(null);
  let url = $state("");
  let unreadable = $state(false);
  let zoomed = $state(false);
  let frame = $state<HTMLElement>();
  let sheet = $state<"note" | "move" | "duration" | "delete" | null>(null);
  let note = $state("");
  let duration = $state(0);
  let touchStart: { x: number; y: number } | null = null;
  const close = () => (sheet = null);

  // Loads the original. Depends on the id only: editing the note must not
  // reload the image.
  $effect(() => {
    const wanted = id;
    let current = true;
    let created = "";
    file = null;
    url = "";
    unreadable = false;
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

  function go(target: string | undefined) {
    if (target) router.replace(photoHref(list, target));
  }

  function backToList() {
    router.replace(listHref(list));
  }

  function openNote(current: Photo) {
    note = current.note;
    sheet = "note";
  }

  function openDuration(current: Photo) {
    duration = (current.expiresAt ?? 0) - current.addedAt;
    sheet = "duration";
  }

  async function saveNote(event: SubmitEvent) {
    event.preventDefault();
    if (await library.setNote(id, note)) close();
  }

  async function saveDuration(event: SubmitEvent) {
    event.preventDefault();
    if (await library.setPhotoDuration(id, duration)) close();
  }

  async function move(albumId: string | null) {
    close();
    if (await library.movePhoto(id, albumId)) {
      const name = library.album(albumId)?.name ?? "Photos rapides";
      toast.show(`Photo déplacée dans « ${name} ».`);
      backToList();
    }
  }

  async function remove() {
    close();
    if (await library.deletePhoto(id)) backToList();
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
    if (sheet || zoomed) return;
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
  <main>
    <h1 class="visually-hidden">Photo du {formatDateTime(photo.takenAt)}</h1>
    <div class="top">
      <BackLink href={listHref(list)} label="Fermer la photo" />
      <p>
        <strong>{formatMoment(photo.takenAt, library.now)}</strong>
        <span class="muted">
          S’efface dans
          {formatRemainingInWords(library.deadline(photo), library.now)}
        </span>
        {#if album}<span class="muted album">{album.name}</span>{/if}
      </p>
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
    <!-- Touch shortcuts for the buttons that surround the image. -->
    <div
      class={["image", { zoomed }]}
      bind:this={frame}
      ondblclick={toggleZoom}
      {ontouchstart}
      {ontouchend}
    >
      {#if unreadable}
        <p role="alert">Impossible de lire cette photo.</p>
      {:else if url}
        <img
          src={url}
          alt={photo.note || "Photo sans note"}
          onerror={() => (unreadable = true)}
        />
      {/if}
    </div>
    <div class="details">
      <div class="neighbours">
        <button
          class="icon-button"
          aria-label="Photo précédente"
          disabled={!previous}
          onclick={() => go(previous)}
        >
          <Icon name="previous" />
        </button>
        <button class="note" onclick={() => openNote(photo)}>
          <Icon name="edit" />
          <span>{photo.note || "Ajouter une note"}</span>
        </button>
        <button
          class="icon-button"
          aria-label="Photo suivante"
          disabled={!next}
          onclick={() => go(next)}
        >
          <Icon name="next" />
        </button>
      </div>
      <div class="tools">
        <button disabled={!file} onclick={share}>
          <Icon name="share" /> Partager
        </button>
        <button onclick={() => (sheet = "move")}>
          <Icon name="folder" /> Déplacer
        </button>
        <button disabled={!!photo.albumId} onclick={() => openDuration(photo)}>
          <Icon name="timer" /> Durée
        </button>
        <button class="danger" onclick={() => (sheet = "delete")}>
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
      {:else}
        {#if !photo.albumId}
          <p>Crée d’abord un album dans l’onglet Albums.</p>
        {/if}
      {/each}
    </Sheet>
  {:else if sheet === "duration"}
    <Sheet title="Durée de conservation" onclose={close}>
      <form class="stack" onsubmit={saveDuration}>
        <DurationPicker
          legend="Depuis l’ajout de la photo"
          durations={QUICK_DURATIONS}
          start={photo.addedAt}
          now={library.now}
          bind:value={duration}
        />
        <button class="button primary">Enregistrer</button>
      </form>
    </Sheet>
  {:else if sheet === "delete"}
    <ConfirmDelete
      title="Supprimer la photo ?"
      message="Elle sera définitivement supprimée de Lumos."
      onconfirm={remove}
      onclose={close}
    />
  {/if}
{:else}
  <main class="gone">
    <Empty title="Cette photo n’existe plus">
      <p>Elle a expiré ou a été supprimée.</p>
      <a class="button" href={listHref(list)}>Retour</a>
    </Empty>
  </main>
{/if}

<style>
  main {
    /* Always dark, so that the photo stands out. */
    --surface: #1c1c1e;
    --ink: #f5f5f7;
    --muted: #a1a1a8;
    --fill: #48484a;
    --accent-text: #ff8f66;
    --danger: #ff8f86;
    position: fixed;
    inset: 0;
    display: grid;
    grid-template: auto minmax(0, 1fr) auto / minmax(0, 1fr);
    background: #000;
    color: var(--ink);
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
    padding: calc(0.5rem + env(safe-area-inset-top)) 1rem 0.75rem;
  }

  .top p {
    min-width: 0;
    font-size: 0.875rem;
    text-align: center;
  }

  .top strong,
  .top .muted {
    display: block;
  }

  .album {
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }

  .top strong {
    font-size: 1rem;
  }

  [aria-pressed="true"] {
    background: var(--fill);
  }

  .image {
    display: grid;
    overflow: hidden;
  }

  .image p {
    place-self: center;
  }

  .image img {
    width: 100%;
    height: 100%;
    min-height: 0;
    object-fit: contain;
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
    gap: 0.625rem;
    width: min(100%, 40rem);
    max-height: 50dvh;
    margin: 0 auto;
    padding: 0.75rem 1rem max(0.75rem, env(safe-area-inset-bottom));
    overflow: auto;
  }

  .neighbours {
    display: grid;
    grid-template-columns: auto minmax(0, 1fr) auto;
    align-items: center;
    gap: 0.5rem;
  }

  .note,
  .tools button {
    border: 0;
    background: none;
    color: inherit;
    cursor: pointer;
  }

  .note {
    --icon-size: 1.25rem;
    display: flex;
    align-items: safe center;
    gap: 0.6rem;
    min-height: 3rem;
    max-height: 30dvh; /* a long note scrolls, the tools stay in view */
    overflow: auto;
    padding: 0.6rem 1rem;
    border-radius: 0.875rem;
    background: var(--surface);
    text-align: left;
    white-space: pre-line;
  }

  .tools {
    display: grid;
    grid-template-columns: repeat(4, minmax(0, 1fr));
    gap: 0.25rem;
  }

  .tools button {
    --icon-size: 1.55rem;
    display: grid;
    justify-items: center;
    align-content: center;
    gap: 0.3rem;
    min-height: 3.75rem;
    padding: 0;
    font-size: 0.8125rem;
  }

  .tools .danger {
    color: var(--danger);
  }

  .tools button:disabled {
    opacity: 0.45;
    cursor: default;
  }
</style>
