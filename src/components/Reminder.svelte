<script lang="ts">
  // An album that is about to be erased, with what the user can do about it.
  import type { Album } from "../lib/db.ts";
  import { formatMoment } from "../lib/format.ts";
  import { library } from "../lib/library.svelte.ts";
  import AlbumForm from "./AlbumForm.svelte";
  import ExportSheet from "./ExportSheet.svelte";
  import Icon from "./Icon.svelte";

  let {
    album,
    attached = false,
  }: {
    album: Album;
    /** Under the card of the album, which already shows its name and date. */
    attached?: boolean;
  } = $props();

  let sheet = $state<"export" | "duration" | null>(null);
  const close = () => (sheet = null);
</script>

<section class="reminder" aria-label="Album bientôt effacé">
  <div class="text">
    <span class="tile"><Icon name="timer" /></span>
    <p>
      {#if !attached}
        <strong>{album.name}</strong> s’efface
        {formatMoment(album.expiresAt, library.now)}.
      {/if}
      Exporte-le si tu en as encore besoin.
    </p>
  </div>
  <div class="actions">
    <button class="button" onclick={() => (sheet = "export")}>Exporter</button>
    <button class="button" onclick={() => (sheet = "duration")}>
      Changer la durée
    </button>
  </div>
</section>

{#if sheet === "export"}
  <ExportSheet {album} onclose={close} />
{:else if sheet === "duration"}
  <AlbumForm {album} onclose={close} />
{/if}

<style>
  section {
    display: grid;
    gap: 0.75rem;
    padding: 0.875rem 1rem;
    border-radius: var(--radius-group);
    background: var(--fill);
  }

  .text {
    display: flex;
    align-items: center;
    gap: 0.75rem;
  }

  .tile {
    --icon-size: 1.25rem;
    display: grid;
    flex: none;
    place-items: center;
    width: 2.25rem;
    height: 2.25rem;
    border-radius: 0.75rem;
    background: var(--soon);
    color: var(--on-soon);
  }

  .button {
    flex: 1 1 auto;
    background: var(--paper);
  }
</style>
