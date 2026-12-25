<script lang="ts">
  import AddButton from "../components/AddButton.svelte";
  import AlbumForm from "../components/AlbumForm.svelte";
  import BackLink from "../components/BackLink.svelte";
  import BottomBar from "../components/BottomBar.svelte";
  import ConfirmDelete from "../components/ConfirmDelete.svelte";
  import Empty from "../components/Empty.svelte";
  import ExportSheet from "../components/ExportSheet.svelte";
  import Icon from "../components/Icon.svelte";
  import PhotoGrid from "../components/PhotoGrid.svelte";
  import { formatDate, plural } from "../lib/format.ts";
  import { library } from "../lib/library.svelte.ts";
  import { router } from "../lib/router.svelte.ts";

  let { id }: { id: string } = $props();

  const album = $derived(library.album(id));
  const photos = $derived(library.list({ kind: "album", id }));
  let sheet = $state<"edit" | "export" | "delete" | null>(null);
  let justTaken = $state(false);
  const close = () => (sheet = null);

  async function remove() {
    close();
    if (await library.deleteAlbum(id)) router.replace("#/albums");
  }

  function showLast() {
    justTaken = true;
    // The new photo is the last one: keep it in view during an inventory.
    requestAnimationFrame(() => scrollTo(0, document.body.scrollHeight));
  }
</script>

{#if album}
  <main class="screen with-bar">
    <header>
      <BackLink href="#/albums" label="Retour aux albums" />
      <button
        class="icon-button"
        aria-label="Modifier ou supprimer l’album"
        onclick={() => (sheet = "edit")}
      >
        <Icon name="more" />
      </button>
      <h1>{album.name}</h1>
      <p class="muted small">
        {plural(photos.length, "photo")} · s’efface le
        {formatDate(album.expiresAt)}
      </p>
    </header>
    {#if photos.length}
      <PhotoGrid {photos} list={{ kind: "album", id }} />
    {:else}
      <Empty illustration="empty-album" title="Album vide">
        <p>Prends la première photo : elle s’effacera avec l’album.</p>
      </Empty>
    {/if}
  </main>

  <BottomBar>
    <AddButton source="import" albumId={id} label="Importer des photos" />
    <AddButton
      source="camera"
      albumId={id}
      label={justTaken ? "Photo suivante" : "Prendre une photo"}
      prominent
      onadded={showLast}
    />
    <button
      class="floating"
      aria-label="Exporter l’album"
      disabled={!photos.length}
      onclick={() => (sheet = "export")}
    >
      <Icon name="share" />
    </button>
  </BottomBar>

  {#if sheet === "edit"}
    <AlbumForm {album} onclose={close} ondelete={() => (sheet = "delete")} />
  {:else if sheet === "export"}
    <ExportSheet {album} onclose={close} />
  {:else if sheet === "delete"}
    <ConfirmDelete
      title="Supprimer l’album ?"
      message={photos.length
        ? `« ${album.name} » et ${plural(photos.length, "photo")} seront définitivement supprimés.`
        : `« ${album.name} » sera définitivement supprimé.`}
      onconfirm={remove}
      onclose={close}
    />
  {/if}
{:else}
  <main class="screen">
    <Empty title="Cet album n’existe plus">
      <p>Il a expiré ou a été supprimé.</p>
      <a class="button" href="#/albums">Voir les albums</a>
    </Empty>
  </main>
{/if}

<style>
  header {
    display: flex;
    flex-wrap: wrap;
    justify-content: space-between;
    gap: 0.25rem;
  }

  h1,
  header p {
    flex-basis: 100%;
  }

  h1 {
    margin-top: 0.5rem;
  }

  .floating {
    flex: none;
  }
</style>
