<script lang="ts">
  import type { Album } from "../lib/db.ts";
  import { formatDateTime } from "../lib/format.ts";
  import { library } from "../lib/library.svelte.ts";
  import { needsReminder } from "../lib/retention.ts";
  import AlbumForm from "./AlbumForm.svelte";
  import ExportSheet from "./ExportSheet.svelte";

  const filled = $derived(new Set(library.photos.map((p) => p.albumId)));
  const albums = $derived(
    library.albums.filter(
      ({ id, expiresAt }) =>
        filled.has(id) && needsReminder(expiresAt, library.now),
    ),
  );
  let open = $state<{ sheet: "export" | "duration"; album: Album } | null>(
    null,
  );
  const close = () => (open = null);
</script>

{#each albums as album (album.id)}
  <section class="card" aria-label="Album bientôt supprimé">
    <p>
      <strong>{album.name}</strong> sera supprimé le
      {formatDateTime(album.expiresAt)}.
    </p>
    <div class="actions">
      <button
        class="button"
        onclick={() => (open = { sheet: "export", album })}
      >
        Exporter
      </button>
      <button
        class="button"
        onclick={() => (open = { sheet: "duration", album })}
      >
        Changer la durée
      </button>
    </div>
  </section>
{/each}

{#if open?.sheet === "export"}
  <ExportSheet album={open.album} onclose={close} />
{:else if open}
  <AlbumForm album={open.album} onclose={close} />
{/if}

<style>
  section {
    border-color: var(--accent-text);
  }
</style>
