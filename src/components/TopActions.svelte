<script lang="ts">
  // Stays in view above the photos of the main screens.
  import { library } from "../lib/library.svelte.ts";
  import Icon from "./Icon.svelte";
</script>

<header>
  {#if library.photos.length}
    <a href="#/search/" aria-label="Rechercher"><Icon name="search" /></a>
  {/if}
  <a href="#/help" aria-label="Aide"><Icon name="help" /></a>
  <a href="#/settings" aria-label="Réglages"><Icon name="settings" /></a>
</header>

<style>
  header {
    position: fixed;
    z-index: 1;
    top: calc(0.625rem + env(safe-area-inset-top));
    right: max(1rem, 50vw - 31rem);
    display: flex;
    padding: 1px 4px;
    border-radius: 999px;
    background: var(--float);
    box-shadow: var(--float-shadow);
  }

  a {
    --icon-size: min(1.5rem, 28px);
    display: grid;
    place-items: center;
    width: 44px;
    height: 44px;
    border-radius: 50%;
  }

  a:focus-visible {
    outline-offset: -3px;
  }
</style>
