<script lang="ts">
  // Looks like a field, but the search has its own screen.
  import { library } from "../lib/library.svelte.ts";
  import Icon from "./Icon.svelte";
</script>

{#if library.photos.length}
  <a href="#/search/"><Icon name="search" />Rechercher</a>
{/if}

<style>
  a {
    --icon-size: 1.2rem;
    --icon-stroke: 2;
    display: flex;
    align-items: center;
    gap: 0.5rem;
    min-height: 44px;
    padding: 0 0.75rem;
    border-radius: 0.8rem;
    background: var(--fill);
    color: var(--muted);
    text-decoration: none;
  }
</style>
