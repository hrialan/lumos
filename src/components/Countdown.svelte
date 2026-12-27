<script lang="ts">
  // The remaining time in giant type, written on a photo. The gradient is sized
  // with the text, so that it stays readable on a white photo.
  import type { Snippet } from "svelte";
  import { formatCountdown } from "../lib/format.ts";
  import { library } from "../lib/library.svelte.ts";
  import { isSoon } from "../lib/retention.ts";

  let {
    expiresAt,
    inAlbum = false,
    plain = false,
    children,
  }: {
    expiresAt: number;
    inAlbum?: boolean;
    /** Without a photo behind. */
    plain?: boolean;
    children?: Snippet;
  } = $props();

  const time = $derived(formatCountdown(expiresAt, library.now));
</script>

<div class={["countdown", { plain }]}>
  <span class="label">S’efface dans</span>
  <!-- "365 jours" has to fit in the width of a small phone. -->
  <b
    class={{
      soon: isSoon(expiresAt, library.now, inAlbum),
      long: time.length > 8,
    }}
  >
    {time}
  </b>
  {@render children?.()}
</div>

<style>
  /* The parent is a grid that aligns it to its end. */
  .countdown {
    position: relative;
    display: grid;
    justify-items: start;
    padding: 5rem min(1.25rem, 4.5vw) 1.125rem;
    background: linear-gradient(
      transparent,
      rgb(var(--shade) / 18%) 1.75rem,
      rgb(var(--shade) / 60%) 4.75rem,
      rgb(var(--shade) / 72%)
    );
    color: #fff;
    font-weight: 600;
  }

  b {
    font-family: var(--display);
    margin-left: -0.04em;
    font-size: var(--countdown-size, min(5rem, 18.5vw));
    font-weight: 700;
    font-variant-numeric: tabular-nums;
    letter-spacing: -0.045em;
    line-height: 1;
    white-space: nowrap;
  }

  .long {
    font-size: var(--countdown-size, min(5rem, 16.5vw));
  }

  .soon {
    color: var(--soon);
  }

  .plain {
    background: none;
    color: var(--ink);
  }

  /* The blue is unreadable on the paper: it goes behind the text. */
  .plain .soon {
    margin: 0.1em 0;
    padding: 0 0.15em;
    border-radius: 0.2em;
    background: var(--soon);
    color: var(--on-soon);
  }
</style>
