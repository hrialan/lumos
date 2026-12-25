<script lang="ts">
  import AlbumForm from "../components/AlbumForm.svelte";
  import BottomBar from "../components/BottomBar.svelte";
  import Empty from "../components/Empty.svelte";
  import Icon from "../components/Icon.svelte";
  import Reminders from "../components/Reminders.svelte";
  import ScreenHeader from "../components/ScreenHeader.svelte";
  import SearchEntry from "../components/SearchEntry.svelte";
  import Thumbnail from "../components/Thumbnail.svelte";
  import { formatDate, plural } from "../lib/format.ts";
  import { library } from "../lib/library.svelte.ts";
  import { listHref } from "../lib/router.svelte.ts";

  let creating = $state(false);
</script>

<main class="screen with-bar">
  <ScreenHeader title="Albums" />
  <SearchEntry />
  <Reminders />
  {#if library.albums.length}
    <ul>
      {#each library.albums as album (album.id)}
        {const photos = $derived(library.list({ kind: "album", id: album.id }))}
        <li>
          <a href={listHref({ kind: "album", id: album.id })}>
            <span class={["cover", { empty: !photos.length }]}>
              {#each photos.slice(0, 3) as photo (photo.id)}
                <Thumbnail bytes={photo.thumb} />
              {:else}
                <Icon name="albums" />
              {/each}
            </span>
            <span class="caption">
              <span>
                <strong>{album.name}</strong>
                <span class="muted small">
                  {plural(photos.length, "photo")} · jusqu’au
                  {formatDate(album.expiresAt)}
                </span>
              </span>
              <Icon name="next" />
            </span>
          </a>
        </li>
      {/each}
    </ul>
  {:else}
    <Empty illustration="empty-album" title="Aucun album">
      <p>
        Regroupe les photos d’un état des lieux ou d’une location. L’album
        entier s’efface à la date choisie.
      </p>
    </Empty>
  {/if}
</main>

<BottomBar current="albums">
  <button
    class="floating primary"
    aria-label="Nouvel album"
    onclick={() => (creating = true)}
  >
    <Icon name="plus" /> Album
  </button>
</BottomBar>

{#if creating}<AlbumForm onclose={() => (creating = false)} />{/if}

<style>
  ul {
    display: grid;
    grid-template-columns: repeat(auto-fill, minmax(min(20rem, 100%), 1fr));
    gap: 0.875rem;
    margin: 0;
    padding: 0;
    list-style: none;
  }

  a {
    display: block;
    height: 100%; /* same height along a row */
    overflow: hidden;
    border-radius: var(--radius-group);
    background: var(--surface);
    color: inherit;
    text-decoration: none;
  }

  /* An album of one or two photos leaves the other places empty. */
  .cover {
    display: grid;
    grid-template-columns: repeat(3, minmax(0, 1fr));
    grid-template-rows: 7.25rem;
    gap: 2px;
    background: var(--fill);
  }

  .cover.empty {
    --icon-size: 2.25rem;
    grid-template-columns: 1fr;
    place-items: center;
    color: var(--muted);
  }

  .caption {
    --icon-size: 1.1rem;
    --icon-stroke: 2.2;
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 0.75rem;
    padding: 0.875rem 1rem;
  }

  .caption > :global(svg) {
    color: var(--muted);
  }

  strong,
  .muted {
    display: block;
  }

  .floating {
    --icon-size: 1.4rem;
    --icon-stroke: 2.2;
    min-height: 4rem;
    padding: 0 1.25rem;
    white-space: nowrap;
  }
</style>
