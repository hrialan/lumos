<script lang="ts">
  // Floats within reach of the thumb. The .with-bar class of a screen reserves
  // its height.
  import type { Snippet } from "svelte";
  import Icon from "./Icon.svelte";

  let {
    current,
    above,
    children,
  }: {
    /** Shows the navigation, with this section selected. */
    current?: "photos" | "albums";
    /** Floats above the navigation. */
    above?: Snippet;
    children: Snippet;
  } = $props();

  const sections = [
    { name: "photos", href: "#/", label: "Photos" },
    { name: "albums", href: "#/albums", label: "Albums" },
  ] as const;
</script>

<div class="bar">
  <div class={["content", { alone: !current }]}>
    {@render above?.()}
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
    position: relative;
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 0.5rem;
    width: min(100%, 64rem);
    min-height: var(--bar-height);
    margin: 0 auto;
    padding: 0 var(--gutter);
  }

  .alone {
    justify-content: center;
  }

  .bar :global(:is(nav, .floating)) {
    pointer-events: auto;
  }

  nav {
    display: flex;
    padding: 4px;
    border-radius: 2rem;
    background: var(--float);
    box-shadow: var(--float-shadow);
    backdrop-filter: blur(20px) saturate(1.8);
  }

  nav a {
    --icon-size: min(1.5rem, 7.5vw);
    display: grid;
    place-content: center;
    justify-items: center;
    gap: 2px;
    width: min(20.5vw, 5.125rem);
    height: 3.375rem;
    border-radius: 1.75rem;
    color: var(--ink);
    font-size: min(0.75rem, 3.75vw);
    font-weight: 600;
    text-decoration: none;
  }

  nav a[aria-current] {
    background: color-mix(in srgb, var(--action) 16%, transparent);
  }

  nav a:focus-visible {
    outline-offset: -3px;
  }

  .actions {
    flex-wrap: nowrap;
    align-items: center;
    gap: min(0.625rem, 3vw);
  }
</style>
