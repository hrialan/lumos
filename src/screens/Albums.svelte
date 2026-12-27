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
        <li>
          <a class="press" href={listHref({ kind: "album", id: album.id })}>
            <span class={["pictures", { several: photos.length > 2 }]}>
              {#each photos.length > 2 ? photos.slice(0, 3) : photos as photo (photo.id)}
                <span class="picture"><Thumbnail bytes={photo.thumb} /></span>
              {:else}
                <span class="picture none"><Icon name="albums" /></span>
              {/each}
            </span>
            <Countdown expiresAt={album.expiresAt} inAlbum plain>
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
    /* On the line of the actions. */
    padding: 1rem 1.25rem 0.875rem;
    font-size: min(2.125rem, 10vw);
    line-height: 46px;
  }

  ul {
    display: grid;
    grid-template-columns: repeat(auto-fill, minmax(min(20rem, 100%), 1fr));
    gap: 1rem;
    margin: 0;
    padding: 0 0.75rem;
    list-style: none;
  }

  li {
    display: flex;
    flex-direction: column;
    gap: var(--gap);
    min-width: 0;
  }

  /* The photos stay bright: the text is below them. */
  a {
    display: flex;
    flex: 1;
    flex-direction: column;
    padding: var(--gap);
    border-radius: var(--radius-card);
    background: var(--card);
    box-shadow: var(--card-shadow);
    text-decoration: none;
  }

  .pictures {
    display: grid;
    grid-auto-columns: minmax(0, 1fr);
    grid-auto-flow: column;
    gap: 4px;
    height: 12.5rem;
    overflow: hidden;
    border-radius: var(--radius);
  }

  .several {
    grid-template: repeat(2, minmax(0, 1fr)) / minmax(0, 2fr) minmax(0, 1fr);
  }

  .picture {
    display: block;
    min-width: 0;
    min-height: 0;
    overflow: hidden;
    border-radius: 0.375rem;
    background: var(--fill);
  }

  .several .picture:first-child {
    grid-row: span 2;
  }

  .none {
    --icon-size: 2.5rem;
    display: grid;
    place-items: center;
    background: linear-gradient(
      135deg,
      var(--fill),
      color-mix(in srgb, var(--action) 22%, var(--fill))
    );
    color: var(--action);
  }

  /* Name and count on the left, time on the right. */
  a > :global(.countdown) {
    --countdown-size: min(1.75rem, 8vw);
    grid-template-columns: minmax(0, 1fr) auto;
    align-items: baseline;
    column-gap: 0.75rem;
    padding: 0.75rem 0.625rem 0.5rem;
  }

  a :global(.label) {
    grid-area: 1 / 2;
    justify-self: end;
    color: var(--muted);
    font-size: min(0.8125rem, 3.6vw);
    font-weight: 500;
  }

  a :global(b) {
    grid-area: 2 / 2;
    justify-self: end;
  }

  .name {
    display: -webkit-box;
    overflow: hidden;
    font-family: var(--display);
    font-size: min(1.25rem, 7vw);
    font-weight: 700;
    letter-spacing: -0.01em;
    line-height: 1.2;
    -webkit-box-orient: vertical;
    -webkit-line-clamp: 2;
    line-clamp: 2;
  }

  .count {
    color: var(--muted);
    font-size: min(0.9375rem, 5vw);
    font-weight: 500;
  }

  .floating {
    --icon-size: 1.75rem;
    min-width: 4rem;
    min-height: 4rem;
  }
</style>
