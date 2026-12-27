<script lang="ts">
  import { library } from "./lib/library.svelte.ts";
  import { router } from "./lib/router.svelte.ts";
  import { toast } from "./lib/toast.svelte.ts";
  import Album from "./screens/Album.svelte";
  import Albums from "./screens/Albums.svelte";
  import Help from "./screens/Help.svelte";
  import Intro from "./screens/Intro.svelte";
  import Photo from "./screens/Photo.svelte";
  import Photos from "./screens/Photos.svelte";
  import Search from "./screens/Search.svelte";
  import Settings from "./screens/Settings.svelte";

  const route = $derived(router.route);
  library.start();
</script>

{#if library.status === "unavailable" || library.status === "blocked"}
  <!-- The Photos screen explains the problem. -->
  <Photos />
{:else if library.status === "ready"}
  {#if route.screen === "intro" || library.needsIntro}
    <Intro step={route.screen === "intro" ? route.step : ""} />
  {:else if route.screen === "albums"}
    <Albums />
  {:else if route.screen === "album"}
    {#key route.id}<Album id={route.id} />{/key}
  {:else if route.screen === "photo"}
    <Photo id={route.id} list={route.list} />
  {:else if route.screen === "search"}
    <Search query={route.query} />
  {:else if route.screen === "settings"}
    <Settings />
  {:else if route.screen === "help"}
    <Help />
  {:else}
    <Photos />
  {/if}
{/if}

<div class={["toast", { photo: route.screen === "photo" }]} role="status">
  {#if toast.message}<p>{toast.message}</p>{/if}
</div>

<style>
  :global(.screen) {
    display: grid;
    align-content: start;
    gap: 0.875rem;
    width: min(100%, 64rem);
    min-height: 100dvh;
    margin: 0 auto;
    padding: calc(0.75rem + env(safe-area-inset-top)) var(--gutter)
      calc(1.5rem + env(safe-area-inset-bottom));
  }

  /* Photos go from edge to edge, below the status bar. */
  :global(.screen.bleed) {
    gap: 0;
    padding: var(--top) 0 0;
  }

  :global(.screen.with-bar:has(> .first)) {
    padding-bottom: calc(var(--bar-height) + var(--bar-bottom) + 0.5rem);
  }

  :global(.screen.with-bar) {
    padding-bottom: calc(var(--bar-height) + var(--bar-bottom) + 1.25rem);
  }

  /* An empty state fills the free height, to be centred in it. */
  :global(.screen:has(> :is(.empty, .first))) {
    display: flex;
    flex-direction: column;
  }

  /* The space kept above the bar would shift the centre. */
  :global(.screen.bleed > .empty) {
    padding-top: 3.25rem;
  }

  /* Settings and help: the title follows its narrow column. */
  :global(.screen:has(> .groups)) {
    width: min(100%, calc(40rem + 2 * var(--gutter)));
  }

  /* Opacity only: a transform would move the floating controls. */
  @media (prefers-reduced-motion: no-preference) {
    :global(main) {
      animation: appear 0.18s ease-out;
    }
  }

  @keyframes -global-appear {
    from {
      opacity: 0;
    }
  }

  .toast {
    position: fixed;
    z-index: 2;
    right: 1rem;
    bottom: calc(var(--bar-height) + var(--bar-bottom) + 1rem);
    left: 1rem;
    display: grid;
    justify-items: center;
    pointer-events: none;
  }

  .toast p {
    max-width: 32rem;
    padding: 0.75rem 1rem;
    border-radius: 1.25rem;
    background: var(--ink);
    color: var(--paper);
  }

  /* Over the header of the photo screen: nothing covers the photo. */
  .toast.photo {
    top: calc(0.5rem + env(safe-area-inset-top));
    bottom: auto;
  }
</style>
