<script lang="ts">
  // The quick photos, next to expire first and largest.
  import { tick, type Snippet } from "svelte";
  import { flip } from "svelte/animate";
  import { prefersReducedMotion } from "svelte/motion";
  import type { Photo } from "../lib/db.ts";
  import { erase } from "../lib/erase.ts";
  import { formatDateTime, formatRemainingInWords } from "../lib/format.ts";
  import { library } from "../lib/library.svelte.ts";
  import { isExpired } from "../lib/retention.ts";
  import { photoHref } from "../lib/router.svelte.ts";
  import { toast } from "../lib/toast.svelte.ts";
  import { tileSize } from "../lib/wall.ts";
  import Countdown from "./Countdown.svelte";
  import Cover from "./Cover.svelte";
  import Thumbnail from "./Thumbnail.svelte";
  import TimeBadge from "./TimeBadge.svelte";

  let {
    photos,
    onerased,
    children,
  }: {
    photos: Photo[];
    /** The erasure of a photo has ended. */
    onerased: () => void;
    /** A full-width row below the first photo. */
    children?: Snippet;
  } = $props();

  // Read at each change. A derived value would be stale: no effect follows it.
  const still = () => prefersReducedMotion.current;
  let list = $state<HTMLElement>();

  // A photo leaves by expiring, or deleted from the sheet that confirms it.
  let shown: Photo[] = [];
  $effect.pre(() => {
    const ids = photos.map(({ id }) => id);
    const before = shown.map(({ id }) => id);
    const gone = shown.filter(({ id }) => !ids.includes(id));
    shown = photos;
    if (!gone.length) return;
    if (!gone.some((photo) => isExpired(library.deadline(photo), library.now)))
      return;
    toast.show("Une photo s’est effacée.");
    // Read before the change reaches the page, which would lose the focus.
    const focused = document.activeElement?.closest<HTMLElement>("[data-id]");
    const id = focused?.dataset.id;
    if (!id || !list?.contains(focused) || ids.includes(id)) return;
    const next =
      before.slice(before.indexOf(id)).find((other) => ids.includes(other)) ??
      ids.at(-1);
    void tick().then(() =>
      list?.querySelector<HTMLElement>(`[data-id="${next}"] a`)?.focus(),
    );
  });

  function describe(photo: Photo): string {
    const parts = [
      `S’efface dans ${formatRemainingInWords(library.deadline(photo), library.now)}`,
      photo.note,
      `photo du ${formatDateTime(photo.takenAt)}`,
    ];
    return parts.filter(Boolean).join(", ");
  }
</script>

<div class="frame">
  <ul bind:this={list} class={{ three: photos.length === 3 }}>
    {#if children}<li class="row">{@render children()}</li>{/if}
    {#each photos as photo, index (photo.id)}
      {const size = $derived(tileSize(index, photos.length))}
      <li
        class={["tile", size, { lead: index > 0 && index < 3 }]}
        data-id={photo.id}
        animate:flip={{ duration: still() ? 0 : 600, delay: still() ? 0 : 300 }}
        out:erase={{ still: still() }}
        onoutroend={onerased}
      >
        <a
          class="press"
          href={photoHref({ kind: "quick" }, photo.id)}
          aria-label={describe(photo)}
        >
          {#if size === "hero"}
            <Cover {photo} />
            <Countdown expiresAt={library.deadline(photo)}>
              {#if photo.note}<span class="note">{photo.note}</span>{/if}
            </Countdown>
          {:else}
            <Thumbnail bytes={photo.thumb} rank={index} />
            <TimeBadge expiresAt={library.deadline(photo)} />
          {/if}
        </a>
      </li>
    {/each}
  </ul>
</div>

<style>
  .frame {
    container-type: inline-size;
  }

  ul {
    position: relative;
    isolation: isolate;
    display: grid;
    grid-template-columns: repeat(6, minmax(0, 1fr));
    gap: var(--gap);
    margin: 0;
    padding: 0;
    list-style: none;
  }

  li {
    position: relative;
    order: 2;
    grid-column: span 2;
    min-width: 0;
  }

  .tile {
    --badge-size: min(0.875rem, 5.2vw);
    aspect-ratio: 1;
  }

  .hero {
    order: 0;
    grid-column: 1 / -1;
  }

  /* Before the photos in the page, below the first one on the screen. */
  .row {
    order: 1;
    grid-column: 1 / -1;
  }

  .half {
    --badge-size: min(1.0625rem, 7vw);
    grid-column: span 3;
  }

  .wide {
    --badge-size: 1.0625rem;
    grid-column: 1 / -1;
    aspect-ratio: 2;
  }

  a {
    position: absolute;
    inset: 0;
    display: grid;
    grid-template: minmax(0, 1fr) / minmax(0, 1fr);
    overflow: hidden;
    border-radius: var(--radius);
    background: var(--fill);
    text-decoration: none;
  }

  /* Two tones, to be seen on any photo. Inside, because the tile clips it. */
  a:focus-visible {
    outline: none;
  }

  a:focus-visible::after {
    content: "";
    position: absolute;
    inset: 0;
    border: 3px solid #0c1a36;
    border-radius: inherit;
    box-shadow: inset 0 0 0 3px #fff;
  }

  .hero a {
    border-radius: var(--radius-card);
    grid-template-rows: auto;
    align-items: end;
  }

  .note {
    display: -webkit-box;
    overflow: hidden;
    margin-top: 0.3rem;
    -webkit-box-orient: vertical;
    -webkit-line-clamp: 2;
    line-clamp: 2;
  }

  /*
   * Wide windows: 24 half-columns. The first photo takes the left half, the
   * others fill the right one, then the rows below.
   */
  @media (min-width: 40rem) {
    ul {
      --unit: calc((100cqw - 23 * var(--gap)) / 24);
      grid-template-columns: repeat(24, minmax(0, 1fr));
      grid-auto-rows: var(--unit);
      grid-auto-flow: dense;
    }

    .tile {
      --badge-size: min(0.875rem, 2.1cqw);
      --badge-inset: 0.3rem;
      grid-column: span 3;
      grid-row: span 3;
      aspect-ratio: auto;
    }

    .hero {
      --hero-rows: 12;
      grid-column: 1 / span 12;
      grid-row: 1 / span var(--hero-rows);
    }

    /* There is room for the next two, whatever the number of photos. */
    .lead {
      --badge-size: 1.0625rem;
      grid-column: span 6;
      grid-row: span 6;
    }

    .wide {
      grid-column: span 12;
      grid-row: span 12;
    }

    .three .lead {
      grid-column: span 12;
    }

    .row {
      grid-row: auto;
    }

    ul:has(.row) {
      grid-auto-rows: minmax(var(--unit), auto);
    }
  }

  /* A phone on its side: the countdown stays above the bottom bar. */
  @media (min-width: 40rem) and (max-height: 30rem) {
    .hero {
      --hero-rows: 7;
      --countdown-size: 3.5rem;
    }

    .lead,
    .wide {
      grid-row: span 7;
    }

    .three .lead {
      grid-column: span 6;
    }
  }
</style>
