<script lang="ts">
  import type { Photo } from "../lib/db.ts";
  import {
    formatDateTime,
    formatRemaining,
    formatRemainingInWords,
  } from "../lib/format.ts";
  import { library } from "../lib/library.svelte.ts";
  import { DAY } from "../lib/retention.ts";
  import { photoHref, type PhotoList } from "../lib/router.svelte.ts";
  import Icon from "./Icon.svelte";
  import Thumbnail from "./Thumbnail.svelte";

  let { photos, list }: { photos: Photo[]; list: PhotoList } = $props();

  function describe(photo: Photo): string {
    return [
      `Photo du ${formatDateTime(photo.takenAt)}`,
      `s’efface dans ${formatRemainingInWords(library.deadline(photo), library.now)}`,
      photo.note,
    ]
      .filter(Boolean)
      .join(", ");
  }
</script>

<ul>
  {#each photos as photo (photo.id)}
    {const deadline = $derived(library.deadline(photo))}
    <li>
      <a href={photoHref(list, photo.id)} aria-label={describe(photo)}>
        <Thumbnail bytes={photo.thumb} />
        <!-- In an album, every photo shares the date shown in the header. -->
        {#if list.kind !== "album"}
          <span class={["badge", { soon: deadline - library.now < DAY }]}>
            <Icon name="timer" />
            {formatRemaining(deadline, library.now)}
          </span>
        {/if}
      </a>
      {#if list.kind === "search"}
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

  a {
    position: relative;
    display: block;
    aspect-ratio: 1;
    overflow: hidden;
    border-radius: var(--radius);
    background: var(--fill);
  }

  .badge {
    --icon-size: 0.85rem;
    --icon-stroke: 2.4;
    position: absolute;
    bottom: 0.5rem;
    left: 0.5rem;
    display: flex;
    align-items: center;
    gap: 0.25rem;
    padding: 0.2rem 0.5rem 0.2rem 0.4rem;
    border-radius: 999px;
    background: rgb(20 20 22 / 78%);
    color: #fff;
    font-size: 0.8125rem;
    font-weight: 600;
  }

  .badge.soon {
    background: var(--accent);
  }

  p {
    margin: 0.4rem 0 0.25rem;
    color: var(--muted);
    font-size: 0.875rem;
  }

  .note {
    display: -webkit-box;
    overflow: hidden;
    -webkit-box-orient: vertical;
    -webkit-line-clamp: 2;
    line-clamp: 2;
  }
</style>
