<script lang="ts">
  import type { Album } from "../lib/db.ts";
  import { library } from "../lib/library.svelte.ts";
  import { ALBUM_DURATIONS, DEFAULT_ALBUM_DURATION } from "../lib/retention.ts";
  import { listHref, router } from "../lib/router.svelte.ts";
  import DurationPicker from "./DurationPicker.svelte";
  import Icon from "./Icon.svelte";
  import Sheet from "./Sheet.svelte";

  let {
    album,
    onclose,
    oncreated = (id) => router.push(listHref({ kind: "album", id })),
    ondelete,
  }: {
    album?: Album;
    onclose: () => void;
    /** Opens the new album by default. */
    oncreated?: (id: string) => void;
    /** Adds a button that asks to delete the album. */
    ondelete?: () => void;
  } = $props();

  // The form edits a copy: later changes to the album must not reset it.
  // svelte-ignore state_referenced_locally
  const edited = album;
  const start = edited?.createdAt ?? Date.now();
  let name = $state(edited?.name ?? "");
  let duration = $state(
    edited ? edited.expiresAt - edited.createdAt : DEFAULT_ALBUM_DURATION,
  );

  async function save(event: SubmitEvent) {
    event.preventDefault();
    const trimmed = name.trim();
    if (!trimmed) return;
    if (edited) {
      if (await library.updateAlbum(edited, trimmed, duration)) onclose();
      return;
    }
    const id = await library.createAlbum(trimmed, duration);
    if (id) oncreated(id);
  }
</script>

<Sheet title={edited ? "Modifier l’album" : "Nouvel album"} {onclose}>
  <form class="stack" onsubmit={save}>
    <label>
      Nom
      <input
        class="field"
        bind:value={name}
        maxlength="100"
        autocomplete="off"
        placeholder="État des lieux, voiture de location…"
      />
    </label>
    <DurationPicker
      legend="L’album s’efface après"
      durations={ALBUM_DURATIONS}
      {start}
      now={library.now}
      bind:value={duration}
    />
    <p class="muted small">
      Besoin de ces photos plus longtemps&nbsp;? Exporte l’album avant la fin.
    </p>
    <button class="button primary" disabled={!name.trim()}>
      {edited ? "Enregistrer" : "Créer l’album"}
    </button>
    {#if ondelete}
      <button type="button" class="button danger" onclick={ondelete}>
        <Icon name="trash" /> Supprimer l’album
      </button>
    {/if}
  </form>
</Sheet>

<style>
  label {
    display: grid;
    gap: 0.4rem;
    font-weight: 600;
  }

  .field {
    font-weight: 400;
  }
</style>
