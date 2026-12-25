<script lang="ts">
  import AlbumForm from "../components/AlbumForm.svelte";
  import Empty from "../components/Empty.svelte";
  import Icon from "../components/Icon.svelte";
  import Reminders from "../components/Reminders.svelte";
  import Tabs from "../components/Tabs.svelte";
  import Thumbnail from "../components/Thumbnail.svelte";
  import { formatDate, plural } from "../lib/format.ts";
  import { library } from "../lib/library.svelte.ts";
  import { listHref } from "../lib/router.svelte.ts";

  let creating = $state(false);
</script>

<main class="screen">
  <Tabs current="albums" />
  <Reminders />
  {#if library.albums.length}
    <ul>
      {#each library.albums as album (album.id)}
        {const photos = $derived(library.list({ kind: "album", id: album.id }))}
        <li>
          <a href={listHref({ kind: "album", id: album.id })}>
            <span class="cover">
              {#if photos[0]}
                <Thumbnail bytes={photos[0].thumb} />
              {:else}
                <Icon name="album" />
              {/if}
            </span>
            <span>
              <strong>{album.name}</strong>
              <span class="muted">
                {plural(photos.length, "photo")} · jusqu’au
                {formatDate(album.expiresAt)}
              </span>
            </span>
          </a>
        </li>
      {/each}
    </ul>
  {:else}
    <Empty image="empty-album.svg" title="Aucun album">
      <p>
        Regroupe les photos d’un état des lieux ou d’une location. L’album
        entier s’efface à la date choisie.
      </p>
    </Empty>
  {/if}
</main>

<div class="bar">
  <button class="button primary" onclick={() => (creating = true)}>
    <Icon name="plus" /> Nouvel album
  </button>
</div>

{#if creating}<AlbumForm onclose={() => (creating = false)} />{/if}

<style>
  ul {
    display: grid;
    gap: 0.75rem;
    margin: 0;
    padding: 0;
    list-style: none;
  }

  a {
    display: grid;
    grid-template-columns: 5rem 1fr;
    align-items: center;
    gap: 1rem;
    border-radius: 0.75rem;
    color: inherit;
    text-decoration: none;
  }

  .cover {
    display: grid;
    place-items: center;
    aspect-ratio: 1;
    overflow: hidden;
    border-radius: 0.75rem;
    background: var(--edge);
  }

  strong,
  .muted {
    display: block;
  }
</style>
