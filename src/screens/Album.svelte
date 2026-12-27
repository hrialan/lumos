<script lang="ts">
  import AddButton from "../components/AddButton.svelte";
  import AlbumForm from "../components/AlbumForm.svelte";
  import BackLink from "../components/BackLink.svelte";
  import BottomBar from "../components/BottomBar.svelte";
  import BulkImport from "../components/BulkImport.svelte";
  import ConfirmDelete from "../components/ConfirmDelete.svelte";
  import Countdown from "../components/Countdown.svelte";
  import Cover from "../components/Cover.svelte";
  import Empty from "../components/Empty.svelte";
  import ExportSheet from "../components/ExportSheet.svelte";
  import Icon from "../components/Icon.svelte";
  import PhotoGrid from "../components/PhotoGrid.svelte";
  import SavedSheet from "../components/SavedSheet.svelte";
  import { formatDay, plural } from "../lib/format.ts";
  import { library } from "../lib/library.svelte.ts";
  import { router } from "../lib/router.svelte.ts";

  let { id }: { id: string } = $props();

  const album = $derived(library.album(id));
  const photos = $derived(library.list({ kind: "album", id }));
  let sheet = $state<"edit" | "export" | "delete" | null>(null);
  /** The photos taken in a row, until they are confirmed. */
  let series = $state<string[]>([]);
  const saved = $derived(
    photos
      .filter(({ id }) => series.includes(id))
      .sort((a, b) => a.addedAt - b.addedAt),
  );
  const close = () => (sheet = null);
  const [cover] = $derived(photos);
  const day = $derived(formatDay(album?.expiresAt ?? 0, library.now));

  async function remove() {
    close();
    if (await library.deleteAlbum(id)) router.replace("#/albums");
  }

  function confirm() {
    series = [];
    // The new photos are the last ones: show where they are.
    requestAnimationFrame(() => scrollTo(0, document.body.scrollHeight));
  }
</script>

{#if album}
  <main class="screen bleed with-bar">
    <header>
      <BackLink href="#/albums" label="Retour aux albums" />
      <button
        class="icon-button"
        aria-label="Modifier ou supprimer l’album"
        onclick={() => (sheet = "edit")}
      >
        <Icon name="more" />
      </button>
    </header>
    <div class={["cover", { empty: !cover }]}>
      {#if cover}<Cover photo={cover} />{/if}
      <Countdown expiresAt={album.expiresAt} inAlbum plain={!cover}>
        <h1>{album.name}</h1>
        {#if photos.length > 1}
          <p>Les {plural(photos.length, "photo")} s’effaceront le {day}</p>
        {:else if cover}
          <p>{plural(1, "photo")}, s’effacera le {day}</p>
        {/if}
      </Countdown>
    </div>
    {#if photos.length}
      <PhotoGrid {photos} list={{ kind: "album", id }} />
    {:else}
      <Empty title="Aucune photo dans cet album">
        <p>Toutes ses photos s’effaceront ensemble, le {day}.</p>
        <BulkImport albumId={id} />
      </Empty>
    {/if}
  </main>

  <BottomBar>
    <AddButton
      source="import"
      icon="plus"
      albumId={id}
      label="Importer des photos"
    />
    <AddButton
      source="camera"
      albumId={id}
      label="Prendre des photos"
      look="wide"
      onadded={(ids) => (series = ids)}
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

  {#if saved.length}
    <SavedSheet
      photos={saved}
      albumId={id}
      onadded={(ids) => series.push(...ids)}
      onclose={confirm}
    />
  {/if}
  {#if sheet === "edit"}
    <AlbumForm {album} onclose={close} ondelete={() => (sheet = "delete")} />
  {:else if sheet === "export"}
    <ExportSheet {album} onclose={close} />
  {:else if sheet === "delete"}
    <ConfirmDelete
      title="Supprimer l’album&nbsp;?"
      message={photos.length
        ? `«\u00a0${album.name}\u00a0» et ${plural(photos.length, "photo")} seront définitivement supprimés.`
        : `«\u00a0${album.name}\u00a0» sera définitivement supprimé.`}
      onconfirm={remove}
      onclose={close}
    />
  {/if}
{:else}
  <main class="screen">
    <Empty title="Cet album n’existe plus">
      <p>Il s’est effacé ou tu l’as supprimé.</p>
      <a class="button" href="#/albums">Voir les albums</a>
    </Empty>
  </main>
{/if}

<style>
  /* Stays in view above the photos. */
  header {
    position: fixed;
    z-index: 1;
    top: calc(1.125rem + env(safe-area-inset-top));
    left: 50%;
    display: flex;
    justify-content: space-between;
    width: min(100%, 64rem);
    padding: 0 1.125rem;
    translate: -50%;
    pointer-events: none;
  }

  header > :global(*) {
    background: var(--float);
    box-shadow: var(--float-shadow);
    backdrop-filter: blur(20px) saturate(1.8);
    pointer-events: auto;
  }

  .cover {
    position: relative;
    display: grid;
    align-items: end;
    min-height: min(100vw, 62dvh, 26rem);
    overflow: hidden;
    margin: var(--gap) var(--gap) 0;
    border-radius: var(--radius-card);
    background: var(--fill);
  }

  .cover.empty {
    min-height: 0;
  }

  h1 {
    margin-top: 0.3rem;
    font-size: 1.375rem;
    letter-spacing: -0.01em;
    line-height: 1.25;
  }

  .cover p {
    font-size: 0.9375rem;
    font-weight: 500;
  }

  .floating {
    flex: none;
  }
</style>
