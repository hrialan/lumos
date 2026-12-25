<script lang="ts">
  import AlbumForm from "../components/AlbumForm.svelte";
  import BottomBar from "../components/BottomBar.svelte";
  import Countdown from "../components/Countdown.svelte";
  import Empty from "../components/Empty.svelte";
  import Icon from "../components/Icon.svelte";
  import Reminder from "../components/Reminder.svelte";
  import Thumbnail from "../components/Thumbnail.svelte";
  import TopActions from "../components/TopActions.svelte";
  import { plural } from "../lib/format.ts";
  import { library } from "../lib/library.svelte.ts";
  import { listHref } from "../lib/router.svelte.ts";

  let creating = $state(false);
</script>

<main class="screen bleed with-bar">
  <TopActions />
  <h1>Albums</h1>
  {#if library.albums.length}
    <ul>
      {#each library.albums as album (album.id)}
        {const photos = $derived(library.list({ kind: "album", id: album.id }))}
        {const [cover] = $derived(photos)}
        <li>
          <a href={listHref({ kind: "album", id: album.id })}>
            {#if cover}
              <span class="cover"><Thumbnail bytes={cover.thumb} /></span>
            {:else}
              <span class="cover empty"><Icon name="albums" /></span>
            {/if}
            <Countdown expiresAt={album.expiresAt} inAlbum plain={!cover}>
              <span class="name">{album.name}</span>
              <span class="count">{plural(photos.length, "photo")}</span>
            </Countdown>
          </a>
          {#if library.reminders.includes(album)}
            <Reminder {album} attached />
          {/if}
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
    <Icon name="plus" />
  </button>
</BottomBar>

{#if creating}<AlbumForm onclose={() => (creating = false)} />{/if}

<style>
  h1 {
    padding: 4rem 1.25rem 0.875rem;
    font-size: 2.125rem;
  }

  ul {
    display: grid;
    grid-template-columns: repeat(auto-fill, minmax(min(20rem, 100%), 1fr));
    gap: 2px;
    margin: 0;
    padding: 0;
    list-style: none;
  }

  li {
    display: flex;
    flex-direction: column;
    min-width: 0;
  }

  a {
    --countdown-size: min(3.25rem, 14vw);
    position: relative;
    display: grid;
    flex: 1;
    align-items: end;
    min-height: 14.75rem;
    overflow: hidden;
    text-decoration: none;
  }

  a:focus-visible {
    outline-offset: -3px;
    box-shadow: inset 0 0 0 6px var(--paper);
  }

  .cover {
    position: absolute;
    inset: 0;
    background: var(--fill);
  }

  .empty {
    --icon-size: 2.25rem;
    display: grid;
    align-items: start;
    justify-items: end;
    padding: 1rem;
    color: var(--muted);
  }

  .name {
    display: -webkit-box;
    overflow: hidden;
    margin-top: 0.25rem;
    -webkit-box-orient: vertical;
    -webkit-line-clamp: 2;
    line-clamp: 2;
  }

  .count {
    font-size: 0.9375rem;
    font-weight: 500;
  }

  .floating {
    --icon-size: 1.75rem;
    min-width: 4rem;
    min-height: 4rem;
  }
</style>
