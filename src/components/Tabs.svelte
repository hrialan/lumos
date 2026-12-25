<script lang="ts">
  import Icon from "./Icon.svelte";

  let { current }: { current: "photos" | "albums" } = $props();
</script>

<header>
  <div class="brand">
    <img src="logo.svg" alt="" width="32" height="32" />
    <h1>Lumos</h1>
    <a class="icon-button" href="#/settings" aria-label="Réglages">
      <Icon name="settings" />
    </a>
  </div>
  <nav aria-label="Bibliothèque">
    <a href="#/" aria-current={current === "photos" ? "page" : undefined}>
      Photos
    </a>
    <a href="#/albums" aria-current={current === "albums" ? "page" : undefined}>
      Albums
    </a>
  </nav>
</header>

<style>
  header {
    display: grid;
    gap: 0.75rem;
  }

  .brand {
    display: flex;
    align-items: center;
    gap: 0.6rem;
  }

  .brand a {
    margin-left: auto;
  }

  nav {
    display: grid;
    grid-template-columns: 1fr 1fr;
    padding: 0.2rem;
    border-radius: 999px;
    background: var(--edge);
  }

  nav a {
    display: grid;
    place-items: center;
    min-height: 44px;
    border-radius: 999px;
    color: var(--ink);
    font-weight: 600;
    text-decoration: none;
  }

  nav a[aria-current] {
    background: var(--surface);
  }
</style>
