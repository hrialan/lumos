<script lang="ts">
  import BackLink from "../components/BackLink.svelte";
  import ConfirmDelete from "../components/ConfirmDelete.svelte";
  import DurationPicker from "../components/DurationPicker.svelte";
  import Empty from "../components/Empty.svelte";
  import Icon from "../components/Icon.svelte";
  import Sheet from "../components/Sheet.svelte";
  import type { Photo } from "../lib/db.ts";
  import { photoFileName, send, toFile } from "../lib/export.ts";
  import { formatDateTime, formatRemaining } from "../lib/format.ts";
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
      <button
        class="icon-button"
        aria-label="Zoom"
        aria-pressed={zoomed}
        disabled={!url}
        onclick={() => (zoomed = !zoomed)}
      >
        <Icon name="zoom" />
      </button>
    </div>
    <!-- svelte-ignore a11y_no_static_element_interactions -->
    <!-- Touch shortcuts for the buttons that surround the image. -->
    <div
      class={["image", { zoomed }]}
      ondblclick={() => (zoomed = !zoomed)}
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
        <p>
          {formatDateTime(photo.takenAt)}<br />
          <span class="muted">
            Expire dans {formatRemaining(library.deadline(photo), library.now)}
            {#if album}· {album.name}{/if}
          </span>
        </p>
        <button
          class="icon-button"
          aria-label="Photo suivante"
          disabled={!next}
          onclick={() => go(next)}
        >
          <Icon name="next" />
        </button>
      </div>
      <button class="note" onclick={() => openNote(photo)}>
        <Icon name="edit" />
        <span>{photo.note || "Ajouter une note"}</span>
      </button>
      <div class="tools">
        <button disabled={!file} onclick={share}>
          <Icon name="share" /> Partager
        </button>
        <button onclick={() => (sheet = "move")}>
          <Icon name="album" /> Déplacer
        </button>
        <button disabled={!!photo.albumId} onclick={() => openDuration(photo)}>
          <Icon name="timer" /> Durée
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
    --ink: #f4f4f1;
    --muted: #b4b8b5;
    --accent-text: #ff8f66;
    position: fixed;
    inset: 0;
    display: grid;
    grid-template: minmax(0, 1fr) auto / minmax(0, 1fr);
    background: #0d0e0d;
    color: var(--ink);
  }

  main.gone {
    position: static;
    min-height: 100dvh;
    align-content: center;
  }

  .top {
    position: absolute;
    z-index: 1;
    top: calc(0.5rem + env(safe-area-inset-top));
    right: 0.5rem;
    left: 0.5rem;
    display: flex;
    justify-content: space-between;
    pointer-events: none;
  }

  .top :global(.icon-button) {
    background: rgb(20 22 21 / 70%);
    color: #fff;
    pointer-events: auto;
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
    gap: 0.5rem;
    width: min(100%, 40rem);
    max-height: 50dvh;
    margin: 0 auto;
    padding: 0.5rem 0.75rem calc(0.5rem + env(safe-area-inset-bottom));
    overflow: auto;
  }

  .neighbours {
    display: grid;
    grid-template-columns: auto 1fr auto;
    align-items: center;
    font-size: 0.95rem;
    text-align: center;
  }

  .note,
  .tools button {
    border: 0;
    background: none;
    color: inherit;
    cursor: pointer;
  }

  .note {
    display: flex;
    align-items: center;
    gap: 0.6rem;
    min-height: 44px;
    padding: 0.5rem 0.75rem;
    border-radius: 0.75rem;
    background: #262a28;
    text-align: left;
    white-space: pre-line;
  }

  .tools {
    display: grid;
    grid-template-columns: repeat(4, 1fr);
  }

  .tools button {
    display: grid;
    justify-items: center;
    align-content: center;
    gap: 0.2rem;
    min-height: 52px;
    padding: 0.25rem 0;
    font-size: 0.8rem;
  }

  .tools button:disabled {
    opacity: 0.45;
    cursor: default;
  }
</style>
