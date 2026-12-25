<script lang="ts">
  import { library } from "./lib/library.svelte.ts";
  import { router } from "./lib/router.svelte.ts";
  import { toast } from "./lib/toast.svelte.ts";
  import Album from "./screens/Album.svelte";
  import Albums from "./screens/Albums.svelte";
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
  {#if route.screen === "albums"}
    <Albums />
  {:else if route.screen === "album"}
    {#key route.id}<Album id={route.id} />{/key}
  {:else if route.screen === "photo"}
    <Photo id={route.id} list={route.list} />
  {:else if route.screen === "search"}
    <Search query={route.query} />
  {:else if route.screen === "settings"}
    <Settings />
  {:else}
    <Photos />
  {/if}
{/if}

<div class="toast" role="status">
  {#if toast.message}<p>{toast.message}</p>{/if}
</div>

<style>
  :global(.screen) {
    display: grid;
    align-content: start;
    gap: 1.25rem;
    width: min(100%, 64rem);
    min-height: 100dvh;
    margin: 0 auto;
    padding: calc(1rem + env(safe-area-inset-top)) 1rem
      calc(var(--bar-height) + 1.5rem + env(safe-area-inset-bottom));
  }

  /* Within reach of the thumb. */
  :global(.bar) {
    position: fixed;
    right: 0;
    bottom: 0;
    left: 0;
    display: flex;
    align-items: center;
    justify-content: space-evenly;
    min-height: var(--bar-height);
    padding: 0.5rem 1rem calc(0.5rem + env(safe-area-inset-bottom));
    border-top: 1px solid var(--edge);
    background: var(--paper);
  }

  .toast {
    position: fixed;
    z-index: 2;
    right: 1rem;
    bottom: calc(var(--bar-height) + 1rem + env(safe-area-inset-bottom));
    left: 1rem;
    display: grid;
    justify-items: center;
    pointer-events: none;
  }

  .toast p {
    max-width: 32rem;
    padding: 0.75rem 1rem;
    border-radius: 0.75rem;
    background: var(--ink);
    color: var(--paper);
  }
</style>
