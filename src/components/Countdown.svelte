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
</script>

<div class={["countdown", { plain }]}>
  <span class="label">S’efface dans</span>
  <b class={{ soon: isSoon(expiresAt, library.now, inAlbum) }}>
    {formatCountdown(expiresAt, library.now)}
  </b>
  {@render children?.()}
</div>

<style>
  /* The parent is a grid that aligns it to its end. */
  .countdown {
    position: relative;
    display: grid;
    justify-items: start;
    padding: 4.5rem 1rem 0.875rem;
    background: linear-gradient(
      transparent,
      rgb(var(--shade) / 64%) 4.25rem,
      rgb(var(--shade) / 78%)
    );
    color: #fff;
    font-weight: 600;
  }

  b {
    margin-left: -0.04em;
    font-size: var(--countdown-size, min(5rem, 20.5vw));
    font-weight: 700;
    font-variant-numeric: tabular-nums;
    letter-spacing: -0.045em;
    line-height: 1;
    white-space: nowrap;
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
