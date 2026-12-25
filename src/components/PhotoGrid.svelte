<script lang="ts">
  import type { Photo } from "../lib/db.ts";
  import { formatDateTime, formatRemaining } from "../lib/format.ts";
  import { library } from "../lib/library.svelte.ts";
  import { DAY } from "../lib/retention.ts";
  import { photoHref, type PhotoList } from "../lib/router.svelte.ts";
  import Icon from "./Icon.svelte";
  import Thumbnail from "./Thumbnail.svelte";

  let { photos, list }: { photos: Photo[]; list: PhotoList } = $props();

  function describe(photo: Photo): string {
    return [
      `Photo du ${formatDateTime(photo.takenAt)}`,
      `expire dans ${formatRemaining(library.deadline(photo), library.now)}`,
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
        <p class="muted">
          {library.album(photo.albumId)?.name ?? "Photos rapides"}
        </p>
      {/if}
    </li>
  {/each}
</ul>

<style>
  ul {
    display: grid;
    grid-template-columns: repeat(auto-fill, minmax(min(9rem, 45%), 1fr));
    gap: 0.5rem;
    margin: 0;
    padding: 0;
    list-style: none;
  }

  a {
    position: relative;
    display: block;
    aspect-ratio: 1;
    overflow: hidden;
    border-radius: 0.75rem;
    background: var(--edge);
  }

  .badge {
    position: absolute;
    bottom: 0.4rem;
    left: 0.4rem;
    display: flex;
    align-items: center;
    gap: 0.25rem;
    padding: 0.15rem 0.5rem;
    border-radius: 999px;
    background: rgb(20 22 21 / 80%);
    color: #fff;
    font-size: 0.85rem;
    font-weight: 600;
  }

  .badge.soon {
    background: var(--accent);
  }

  .badge :global(svg) {
    width: 1rem;
    height: 1rem;
  }

  p {
    margin: 0.25rem 0.25rem 0;
    font-size: 0.9rem;
  }
</style>
