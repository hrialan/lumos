<script lang="ts">
  import { formatRemaining } from "../lib/format.ts";
  import { library } from "../lib/library.svelte.ts";
  import { isSoon } from "../lib/retention.ts";
  import Icon from "./Icon.svelte";

  let { expiresAt, inAlbum = false }: { expiresAt: number; inAlbum?: boolean } =
    $props();
</script>

<!-- The icon tells "21 h" from a time of day. -->
<span class={["badge", { soon: isSoon(expiresAt, library.now, inAlbum) }]}>
  <Icon name="timer" />
  {formatRemaining(expiresAt, library.now)}
</span>

<style>
  .badge {
    --icon-size: 1em;
    --icon-stroke: 2.5;
    position: absolute;
    bottom: var(--badge-inset, 0.5rem);
    left: var(--badge-inset, 0.5rem);
    display: flex;
    align-items: center;
    gap: 0.25em;
    padding: 0.15em 0.6em 0.15em 0.4em;
    border-radius: 999px;
    background: rgb(16 17 22 / 74%);
    color: #fff;
    font-size: var(
      --badge-size,
      min(0.875rem, 6.5vw)
    ); /* enlarged text stays within a small photo */
    font-weight: 600;
    font-variant-numeric: tabular-nums;
    white-space: nowrap;
  }

  .soon {
    background: var(--soon);
    color: var(--on-soon);
  }
</style>
