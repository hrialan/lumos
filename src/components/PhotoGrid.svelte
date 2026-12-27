<script lang="ts">
  import type { Photo } from "../lib/db.ts";
  import { describePhoto } from "../lib/format.ts";
  import { library } from "../lib/library.svelte.ts";
  import { photoHref, type PhotoList } from "../lib/router.svelte.ts";
  import Thumbnail from "./Thumbnail.svelte";
  import TimeBadge from "./TimeBadge.svelte";

  // The photos of an album or of a search. Wall.svelte shows the quick photos.
  let { photos, list }: { photos: Photo[]; list: PhotoList } = $props();
</script>

<ul class={list.kind}>
  {#each photos as photo, index (photo.id)}
    {const deadline = $derived(library.deadline(photo))}
    <li>
      <a
        class="press"
        href={photoHref(list, photo.id)}
        aria-label={describePhoto(photo, deadline, library.now)}
      >
        <Thumbnail bytes={photo.thumb} rank={index} />
        <!-- In an album, every photo shares the date shown in the header. -->
        {#if list.kind !== "album"}
          <TimeBadge expiresAt={deadline} inAlbum={photo.albumId !== null} />
        {/if}
      </a>
      {#if list.kind === "search"}
        {#if photo.note}
          <p class="note found" aria-hidden="true">{photo.note}</p>
        {/if}
        <p>
          {library.album(photo.albumId)?.name ?? "Photos rapides"}
        </p>
      {:else if list.kind === "album" && photo.note}
        <!-- Already read in full with the link. -->
        <p class="note" aria-hidden="true">{photo.note}</p>
      {/if}
    </li>
  {/each}
</ul>

<style>
  ul {
    display: grid;
    grid-template-columns: repeat(auto-fill, minmax(min(10rem, 45%), 1fr));
    gap: 0.625rem;
    margin: 0;
    padding: 0;
    list-style: none;
  }

  /* As close as on the wall. */
  .album {
    gap: var(--gap);
    padding: var(--gap);
  }

  .album p {
    padding: 0 0.625rem 0.25rem;
    color: var(--ink);
  }

  a {
    position: relative;
    display: block;
    aspect-ratio: 1;
    overflow: hidden;
    border-radius: var(--radius);
    background: var(--fill);
  }

  p {
    margin: 0.4rem 0 0.25rem;
    color: var(--muted);
    font-size: 0.875rem;
  }

  .found {
    margin-bottom: 0;
    color: var(--ink);
  }

  .found + p {
    margin-top: 0;
  }

  .note {
    display: -webkit-box;
    overflow: hidden;
    -webkit-box-orient: vertical;
    -webkit-line-clamp: 2;
    line-clamp: 2;
  }
</style>
