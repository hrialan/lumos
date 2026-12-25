<script lang="ts">
  // Floats within reach of the thumb. The .with-bar class of a screen reserves
  // its height.
  import type { Snippet } from "svelte";
  import Icon from "./Icon.svelte";

  let {
    current,
    children,
  }: {
    /** Shows the navigation, with this section selected. */
    current?: "photos" | "albums";
    children: Snippet;
  } = $props();

  const sections = [
    { name: "photos", href: "#/", label: "Photos" },
    { name: "albums", href: "#/albums", label: "Albums" },
  ] as const;
</script>

<div class="bar">
  <div class="content">
    {#if current}
      <nav aria-label="Bibliothèque">
        {#each sections as { name, href, label } (name)}
          <a {href} aria-current={current === name ? "page" : undefined}>
            <Icon {name} />
            {label}
          </a>
        {/each}
      </nav>
      <div class="actions">{@render children()}</div>
    {:else}
      {@render children()}
    {/if}
  </div>
</div>

<style>
  .bar {
    position: fixed;
    z-index: 1;
    right: 0;
    bottom: var(--bar-bottom);
    left: 0;
    pointer-events: none; /* photos stay reachable between the buttons */
  }

  .content {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 0.5rem;
    width: min(100%, 64rem);
    min-height: var(--bar-height);
    margin: 0 auto;
    padding: 0 var(--gutter);
  }

  .bar :global(:is(nav, .floating)) {
    pointer-events: auto;
  }

  nav {
    display: flex;
    padding: 5px;
    border-radius: 2rem;
    background: var(--surface);
    box-shadow: 0 4px 22px rgb(0 0 0 / 16%);
  }

  nav a {
    --icon-size: 1.5rem;
    display: grid;
    place-content: center;
    justify-items: center;
    gap: 2px;
    width: clamp(3.4rem, 20.5vw, 5.125rem);
    height: 3.375rem;
    border-radius: 1.7rem;
    color: var(--ink);
    font-size: 0.75rem;
    font-weight: 600;
    text-decoration: none;
  }

  nav a[aria-current] {
    background: var(--fill);
    /* The plain accent text lacks contrast on this fill in the light theme. */
    color: color-mix(in srgb, var(--accent-text) 90%, var(--ink));
  }

  .actions {
    flex-wrap: nowrap;
    align-items: center;
    gap: 0.625rem;
  }
</style>
