<script lang="ts">
  // Files are prepared as soon as the sheet opens, because sharing must
  // directly follow a tap and reading the originals takes time.
  import type { Album } from "../lib/db.ts";
  import { albumFiles, albumZip, canShareImages, send } from "../lib/export.ts";
  import { plural } from "../lib/format.ts";
  import { library } from "../lib/library.svelte.ts";
  import Sheet from "./Sheet.svelte";

  let { album, onclose }: { album: Album; onclose: () => void } = $props();

  // The export covers the album as it was when the sheet opened.
  // svelte-ignore state_referenced_locally
  const { id, name } = album;
  const photos = library.list({ kind: "album", id });
  const sharing = canShareImages();

  let format = $state<"zip" | "images">("zip");
  let files = $state.raw<File[] | null>(null);
  let failed = $state(false);

  $effect(() => {
    let current = true;
    files = null;
    failed = false;
    const read = (photoId: string) => library.original(photoId);
    const prepared =
      format === "zip"
        ? albumZip(name, photos, read).then((zip) => [zip])
        : albumFiles(photos, read);
    prepared.then(
      (result) => {
        if (current) files = result;
      },
      () => {
        if (current) failed = true;
      },
    );
    return () => (current = false);
  });

  async function share() {
    if (!files) return;
    try {
      if (await send(files)) onclose();
    } catch {
      failed = true;
    }
  }
</script>

<Sheet title="Exporter l’album" {onclose}>
  <p>{name} · {plural(photos.length, "photo")}</p>
  {#if sharing}
    <fieldset>
      <legend class="visually-hidden">Format</legend>
      <label>
        <input type="radio" name="format" value="zip" bind:group={format} />
        Une archive ZIP, avec les notes
      </label>
      <label>
        <input type="radio" name="format" value="images" bind:group={format} />
        Des images séparées
      </label>
    </fieldset>
  {/if}
  {#if failed}
    <p role="alert">
      L’export a échoué. Aucun fichier n’a été envoyé et tes photos sont
      toujours dans Lumos.
    </p>
  {/if}
  <button class="button primary" disabled={!files || failed} onclick={share}>
    {#if !files && !failed}
      Préparation…
    {:else}
      {sharing ? "Partager" : "Télécharger"}
    {/if}
  </button>
</Sheet>

<style>
  fieldset {
    margin: 0;
    padding: 0.25rem 1rem;
    border: 0;
    border-radius: var(--radius);
    background: var(--surface);
  }

  label {
    display: flex;
    align-items: center;
    gap: 0.75rem;
    min-height: 44px;
  }

  input {
    width: 1.25rem;
    height: 1.25rem;
    margin: 0;
    accent-color: var(--accent);
  }
</style>
